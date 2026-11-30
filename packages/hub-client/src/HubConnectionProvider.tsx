import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { HubMessage } from '@superapp/chat-contracts'
import type {
  HubConnectionContextValue,
  HubConnectionProviderProps,
  HubConnectionState,
  HubSendContext,
} from './types'

const HubConnectionContext = createContext<HubConnectionContextValue | null>(null)
const MIN_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 10000
const TICKET_REFRESH_LEAD_MS = 5000

interface ConnectionAttempt {
  generation: number
  controller: AbortController
  expectedProjectId: string
  expectedRole: string
  failureHandled: boolean
  authenticated: boolean
}

interface FailureMetadata {
  status?: number
  retryable?: boolean
}

function isAbortError(error: unknown) {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  )
}

function isPermanentFailure(error: unknown, metadata?: FailureMetadata) {
  if (metadata?.retryable === false) return true
  if (metadata?.retryable === true) return false
  if (typeof error !== 'object' || error === null) return false

  const candidate = error as {
    status?: unknown
    statusCode?: unknown
    retryable?: unknown
    code?: unknown
    name?: unknown
  }
  if (candidate.retryable === false) return true
  if (candidate.retryable === true) return false
  const status = candidate.status ?? candidate.statusCode
  if (typeof status === 'number') {
    return status >= 400 && status < 500 && status !== 408 && status !== 429
  }
  if (
    candidate.code === 'UNAUTHENTICATED' ||
    candidate.code === 'FORBIDDEN' ||
    candidate.code === 'INVALID_TICKET' ||
    candidate.name === 'UnauthorizedError' ||
    candidate.name === 'ForbiddenError' ||
    candidate.name === 'AuthenticationError'
  ) {
    return true
  }
  const message = error instanceof Error ? error.message : ''
  return /unauthori[sz]ed|forbidden|invalid(?:\s+\w+){0,2}\s+ticket|authentication (?:error|failed)|token (?:expired|invalid)/i.test(
    message,
  )
}

function failureWithMetadata(message: string, status: number, retryable = false) {
  return Object.assign(new Error(message), { status, retryable })
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'ارتباط با Hub برقرار نشد.'
}

export function HubConnectionProvider({
  session,
  ticketAdapter,
  transport,
  children,
}: HubConnectionProviderProps) {
  const [state, setState] = useState<HubConnectionState>('disconnected')
  const [error, setError] = useState<string | null>(null)
  const [ticketExpiresAt, setTicketExpiresAt] = useState<string | null>(null)
  const [bufferedCount, setBufferedCount] = useState(0)

  const stateRef = useRef<HubConnectionState>('disconnected')
  const generationRef = useRef(0)
  const attemptRef = useRef(0)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ticketTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const intentionalRef = useRef(false)
  const refreshingTicketRef = useRef(false)
  const permanentFailureRef = useRef(false)
  const activeAttemptRef = useRef<ConnectionAttempt | null>(null)
  const connectPromiseRef = useRef<Promise<void> | null>(null)
  const bufferingRef = useRef(false)
  const bufferRef = useRef<HubMessage[]>([])
  const listenersRef = useRef(new Set<(message: HubMessage) => void>())
  const connectRef = useRef<() => Promise<void>>(async () => {})
  const scheduleReconnectRef = useRef<() => void>(() => {})

  const updateState = useCallback((nextState: HubConnectionState) => {
    stateRef.current = nextState
    setState(nextState)
  }, [])

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) globalThis.clearTimeout(reconnectTimerRef.current)
    if (ticketTimerRef.current !== null) globalThis.clearTimeout(ticketTimerRef.current)
    reconnectTimerRef.current = null
    ticketTimerRef.current = null
  }, [])

  const cancelActiveAttempt = useCallback(() => {
    const attempt = activeAttemptRef.current
    activeAttemptRef.current = null
    connectPromiseRef.current = null
    attempt?.controller.abort()
  }, [])

  const scheduleTicketExpiry = useCallback(
    (expiresAt: string, generation: number) => {
      if (ticketTimerRef.current !== null) globalThis.clearTimeout(ticketTimerRef.current)
      const delay = Math.max(50, Date.parse(expiresAt) - Date.now() - TICKET_REFRESH_LEAD_MS)
      ticketTimerRef.current = globalThis.setTimeout(() => {
        ticketTimerRef.current = null
        if (
          generationRef.current !== generation ||
          intentionalRef.current ||
          permanentFailureRef.current
        ) {
          return
        }
        refreshingTicketRef.current = true
        updateState('expired')
        cancelActiveAttempt()
        transport.disconnect()
        void connectRef.current()
      }, delay)
    },
    [cancelActiveAttempt, transport, updateState],
  )

  const handleFailure = useCallback(
    (connectError: unknown, metadata?: FailureMetadata) => {
      const attempt = activeAttemptRef.current
      if (!attempt || attempt.failureHandled || attempt.authenticated) return
      attempt.failureHandled = true
      refreshingTicketRef.current = false

      if (
        isAbortError(connectError) ||
        attempt.controller.signal.aborted ||
        attempt.generation !== generationRef.current ||
        intentionalRef.current
      ) {
        return
      }

      const message = errorMessage(connectError)
      setError(message)
      if (isPermanentFailure(connectError, metadata)) {
        permanentFailureRef.current = true
        if (reconnectTimerRef.current !== null) globalThis.clearTimeout(reconnectTimerRef.current)
        if (ticketTimerRef.current !== null) globalThis.clearTimeout(ticketTimerRef.current)
        reconnectTimerRef.current = null
        ticketTimerRef.current = null
        setTicketExpiresAt(null)
        updateState('error')
        return
      }
      scheduleReconnectRef.current()
    },
    [updateState],
  )

  const connect = useCallback((): Promise<void> => {
    if (!session || session.service !== 'messaging') return Promise.resolve()
    if (connectPromiseRef.current) return connectPromiseRef.current
    if (stateRef.current === 'connected') return Promise.resolve()

    const runConnection = async () => {
      const generation = generationRef.current
      const controller = new AbortController()
      const attempt: ConnectionAttempt = {
        generation,
        controller,
        expectedProjectId: session.context.projectId,
        expectedRole: 'operator',
        failureHandled: false,
        authenticated: false,
      }
      activeAttemptRef.current = attempt
      intentionalRef.current = false
      permanentFailureRef.current = false
      clearTimers()
      updateState('connecting')
      setError(null)
      setTicketExpiresAt(null)

      try {
        const ticket = await ticketAdapter.create(session, controller.signal)
        if (
          activeAttemptRef.current !== attempt ||
          attempt.generation !== generationRef.current ||
          controller.signal.aborted
        ) {
          return
        }
        if (
          ticket.project_id !== attempt.expectedProjectId ||
          ticket.operator_id !== session.context.operatorId ||
          (session.context.supportLevel !== undefined &&
            ticket.support_level !== session.context.supportLevel)
        ) {
          throw failureWithMetadata('Ticket اتصال به نشست فعلی تعلق ندارد.', 403)
        }
        const expiresAt = Date.parse(ticket.expires_at)
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
          throw failureWithMetadata('Ticket اتصال منقضی شده است.', 401)
        }

        setTicketExpiresAt(ticket.expires_at)
        scheduleTicketExpiry(ticket.expires_at, generation)
        await transport.connect({
          url: ticket.hub_url,
          connectionToken: ticket.connection_token,
          expectedProjectId: attempt.expectedProjectId,
          expectedRole: attempt.expectedRole,
          signal: controller.signal,
        })
      } catch (connectError) {
        if (activeAttemptRef.current === attempt) handleFailure(connectError)
      }
    }

    const pending = runConnection()
    connectPromiseRef.current = pending
    void pending.then(
      () => {
        if (connectPromiseRef.current === pending) connectPromiseRef.current = null
      },
      () => {
        if (connectPromiseRef.current === pending) connectPromiseRef.current = null
      },
    )
    return pending
  }, [
    clearTimers,
    handleFailure,
    scheduleTicketExpiry,
    session,
    ticketAdapter,
    transport,
    updateState,
  ])

  const scheduleReconnect = useCallback(() => {
    if (
      !session ||
      intentionalRef.current ||
      permanentFailureRef.current ||
      reconnectTimerRef.current !== null
    ) {
      return
    }

    updateState('reconnecting')
    const cappedAttempt = Math.min(attemptRef.current, 4)
    const baseDelay = Math.min(MIN_RECONNECT_DELAY_MS * 2 ** cappedAttempt, MAX_RECONNECT_DELAY_MS)
    const delay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      Math.round(baseDelay * (0.75 + Math.random() * 0.5)),
    )
    attemptRef.current += 1
    reconnectTimerRef.current = globalThis.setTimeout(() => {
      reconnectTimerRef.current = null
      if (!intentionalRef.current && !permanentFailureRef.current) void connectRef.current()
    }, delay)
  }, [session, updateState])

  useEffect(() => {
    connectRef.current = connect
    scheduleReconnectRef.current = scheduleReconnect
  }, [connect, scheduleReconnect])

  useEffect(() => {
    return transport.subscribe((event) => {
      if (intentionalRef.current) return
      const attempt = activeAttemptRef.current

      switch (event.type) {
        case 'connect':
          if (attempt && !attempt.authenticated && attempt.generation === generationRef.current) {
            updateState('connecting')
          }
          break
        case 'authenticated': {
          if (
            !attempt ||
            attempt.generation !== generationRef.current ||
            attempt.failureHandled ||
            attempt.controller.signal.aborted
          ) {
            return
          }
          if (
            !event.payload ||
            typeof event.payload.project_id !== 'string' ||
            typeof event.payload.role !== 'string' ||
            event.payload.project_id !== attempt.expectedProjectId ||
            event.payload.role !== attempt.expectedRole
          ) {
            handleFailure(failureWithMetadata('Hub نشست اپراتور فعلی را تأیید نکرد.', 403))
            cancelActiveAttempt()
            transport.disconnect()
            return
          }
          attempt.authenticated = true
          attemptRef.current = 0
          permanentFailureRef.current = false
          refreshingTicketRef.current = false
          if (reconnectTimerRef.current !== null) globalThis.clearTimeout(reconnectTimerRef.current)
          reconnectTimerRef.current = null
          updateState('connected')
          setError(null)
          break
        }
        case 'disconnect':
          if (refreshingTicketRef.current) return
          if (attempt && !attempt.authenticated) {
            handleFailure(new Error(`Hub پیش از احراز هویت قطع شد: ${event.reason || 'unknown'}`))
            cancelActiveAttempt()
            return
          }
          scheduleReconnectRef.current()
          break
        case 'connect_error':
          if (!attempt || attempt.failureHandled || attempt.authenticated) return
          handleFailure(new Error(event.error), event)
          cancelActiveAttempt()
          break
        case 'chat':
          if (bufferingRef.current) {
            bufferRef.current.push(event.message)
            setBufferedCount(bufferRef.current.length)
          } else {
            listenersRef.current.forEach((listener) => listener(event.message))
          }
          break
        case 'chat_error':
          setError(event.error.message || 'ارسال پیام توسط Hub رد شد.')
          break
      }
    })
  }, [cancelActiveAttempt, handleFailure, transport, updateState])

  useEffect(() => {
    const generation = generationRef.current + 1
    generationRef.current = generation
    intentionalRef.current = true
    cancelActiveAttempt()
    clearTimers()
    transport.disconnect()
    attemptRef.current = 0
    permanentFailureRef.current = false
    refreshingTicketRef.current = false
    bufferRef.current = []
    bufferingRef.current = false

    queueMicrotask(() => {
      if (generationRef.current !== generation) return
      setBufferedCount(0)
      if (!session || session.service !== 'messaging') {
        updateState('disconnected')
        setError(null)
        setTicketExpiresAt(null)
      }
    })

    if (session && session.service === 'messaging') {
      intentionalRef.current = false
      void connectRef.current()
    }

    return () => {
      intentionalRef.current = true
      generationRef.current += 1
      clearTimers()
      cancelActiveAttempt()
      transport.disconnect()
    }
  }, [cancelActiveAttempt, clearTimers, session, transport, updateState])

  useEffect(() => {
    const recover = () => {
      if (
        !session ||
        session.service !== 'messaging' ||
        intentionalRef.current ||
        permanentFailureRef.current ||
        stateRef.current === 'connected'
      ) {
        return
      }
      if (reconnectTimerRef.current !== null) globalThis.clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
      attemptRef.current = 0
      void connectRef.current()
    }
    const browserWindow =
      typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null
    const browserDocument =
      typeof document !== 'undefined' && typeof document.addEventListener === 'function'
        ? document
        : null
    const handleVisibility = () => {
      if (browserDocument?.visibilityState === 'visible') recover()
    }

    browserWindow?.addEventListener('online', recover)
    browserDocument?.addEventListener('visibilitychange', handleVisibility)
    return () => {
      browserWindow?.removeEventListener('online', recover)
      browserDocument?.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [session])

  const disconnect = useCallback(() => {
    intentionalRef.current = true
    generationRef.current += 1
    clearTimers()
    cancelActiveAttempt()
    transport.disconnect()
    updateState('disconnected')
    setError(null)
    setTicketExpiresAt(null)
  }, [cancelActiveAttempt, clearTimers, transport, updateState])

  const retry = useCallback(async () => {
    attemptRef.current = 0
    permanentFailureRef.current = false
    intentionalRef.current = false
    await connectRef.current()
  }, [])

  const sendMessage = useCallback(
    async (message: HubMessage, context?: HubSendContext) => {
      if (stateRef.current !== 'connected') {
        return { status: false, code: 'DISCONNECTED', message: 'Hub is disconnected' }
      }
      return transport.send(message, context)
    },
    [transport],
  )

  const subscribe = useCallback((listener: (message: HubMessage) => void) => {
    listenersRef.current.add(listener)
    return () => listenersRef.current.delete(listener)
  }, [])

  const startBuffering = useCallback(() => {
    bufferRef.current = []
    bufferingRef.current = true
    setBufferedCount(0)
  }, [])

  const stopBuffering = useCallback(() => {
    bufferingRef.current = false
    const buffered = [...bufferRef.current]
    bufferRef.current = []
    setBufferedCount(0)
    return buffered
  }, [])

  const value = useMemo<HubConnectionContextValue>(
    () => ({
      state,
      isConnected: state === 'connected',
      error,
      ticketExpiresAt,
      bufferedCount,
      connect,
      disconnect,
      retry,
      sendMessage,
      subscribe,
      startBuffering,
      stopBuffering,
    }),
    [
      bufferedCount,
      connect,
      disconnect,
      error,
      retry,
      sendMessage,
      state,
      subscribe,
      startBuffering,
      stopBuffering,
      ticketExpiresAt,
    ],
  )

  return <HubConnectionContext.Provider value={value}>{children}</HubConnectionContext.Provider>
}

export function useHubConnection() {
  const context = useContext(HubConnectionContext)
  if (!context) throw new Error('useHubConnection must be used inside HubConnectionProvider')
  return context
}
