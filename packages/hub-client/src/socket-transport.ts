import { io } from 'socket.io-client'
import type { HubMessage } from '@superapp/chat-contracts'
import type { HubAck, HubConnectOptions, HubEvent, HubTransport } from './types'

const AUTHENTICATION_TIMEOUT_MS = 12000

type Socket = ReturnType<typeof io>

interface SocketFailure extends Error {
  status?: number
  retryable?: boolean
}

function abortError(signal?: AbortSignal) {
  if (signal?.reason !== undefined) return signal.reason
  const error = new Error('The operation was aborted.')
  error.name = 'AbortError'
  return error
}

function socketFailure(error: unknown): SocketFailure {
  const candidate =
    typeof error === 'object' && error !== null
      ? (error as {
          message?: unknown
          status?: unknown
          retryable?: unknown
          code?: unknown
          data?: { status?: unknown; code?: unknown }
        })
      : null
  const message =
    typeof candidate?.message === 'string' ? candidate.message : 'Hub connection failed'
  const failure = new Error(message) as SocketFailure
  const status = candidate?.status ?? candidate?.data?.status
  if (typeof status === 'number') failure.status = status
  if (typeof candidate?.retryable === 'boolean') failure.retryable = candidate.retryable
  const code = candidate?.code ?? candidate?.data?.code
  if (
    typeof status !== 'number' &&
    (code === 'UNAUTHENTICATED' ||
      code === 'FORBIDDEN' ||
      code === 'INVALID_TICKET' ||
      /unauthori[sz]ed|forbidden|invalid(?:\s+\w+){0,2}\s+ticket|authentication (?:error|failed)|token (?:expired|invalid)/i.test(
        message,
      ))
  ) {
    failure.status = code === 'FORBIDDEN' || /forbidden/i.test(message) ? 403 : 401
    failure.retryable = false
  }
  return failure
}

export function createSocketIoHubTransport(): HubTransport {
  let socket: Socket | null = null
  let pendingConnect: Promise<void> | null = null
  let cancelPendingConnect: (() => void) | null = null
  let removeSocketListeners: (() => void) | null = null
  const listeners = new Set<(event: HubEvent) => void>()
  const emit = (event: HubEvent) => listeners.forEach((listener) => listener(event))

  return {
    connect(options: HubConnectOptions) {
      if (pendingConnect) return pendingConnect
      if (socket) return Promise.resolve()
      if (options.signal?.aborted) return Promise.reject(abortError(options.signal))

      const currentSocket = io(options.url, {
        transports: ['websocket'],
        auth: { connection_token: options.connectionToken },
        autoConnect: false,
        reconnection: false,
      })
      socket = currentSocket

      let settled = false
      let authenticated = false
      let timeout: ReturnType<typeof setTimeout> | null = null
      const onConnect = () => emit({ type: 'connect' })
      const onChat = (message: HubMessage) => emit({ type: 'chat', message })
      const onChatError = (error: HubAck) => emit({ type: 'chat_error', error })
      const onDisconnect = (reason: string) => {
        if (authenticated) {
          authenticated = false
          cleanupAll()
          closeCurrentSocket()
          emit({ type: 'disconnect', reason })
          return
        }
        if (settled) return
        const failure = new Error(`Hub disconnected before authentication: ${reason}`)
        fail(failure, { type: 'connect_error', error: failure.message })
      }
      const onAuthenticated = (payload: { project_id?: unknown; role?: unknown } | undefined) => {
        if (settled) return
        if (
          !payload ||
          typeof payload.project_id !== 'string' ||
          payload.project_id.trim() === '' ||
          typeof payload.role !== 'string' ||
          payload.role.trim() === ''
        ) {
          fail(
            Object.assign(new Error('Hub authentication claims are missing.'), {
              status: 403,
              retryable: false,
            }),
          )
          return
        }
        if (
          (options.expectedProjectId !== undefined &&
            payload.project_id !== options.expectedProjectId) ||
          (options.expectedRole !== undefined && payload.role !== options.expectedRole)
        ) {
          fail(
            Object.assign(new Error('Hub authentication claims do not match this session.'), {
              status: 403,
              retryable: false,
            }),
          )
          return
        }

        settled = true
        authenticated = true
        cleanupHandshake()
        emit({
          type: 'authenticated',
          payload: { project_id: payload.project_id, role: payload.role },
        })
        resolve()
      }
      const onConnectError = (error: unknown) => {
        fail(socketFailure(error))
      }

      const cleanupHandshake = () => {
        if (timeout !== null) globalThis.clearTimeout(timeout)
        timeout = null
        options.signal?.removeEventListener('abort', onAbort)
        currentSocket.off('connect', onConnect)
        currentSocket.off('authenticated', onAuthenticated)
        currentSocket.off('connect_error', onConnectError)
      }
      const cleanupAll = () => {
        cleanupHandshake()
        currentSocket.off('disconnect', onDisconnect)
        currentSocket.off('chat', onChat)
        currentSocket.off('chat_error', onChatError)
      }
      const closeCurrentSocket = () => {
        if (removeSocketListeners === cleanupAll) removeSocketListeners = null
        if (socket === currentSocket) socket = null
        currentSocket.close()
      }
      const fail = (error: unknown, event?: HubEvent) => {
        if (settled) return
        settled = true
        cleanupAll()
        closeCurrentSocket()
        if (cancelPendingConnect === cancelFailure) cancelPendingConnect = null
        if (event) emit(event)
        else {
          const failure = socketFailure(error)
          emit({
            type: 'connect_error',
            error: failure.message,
            status: failure.status,
            retryable: failure.retryable,
          })
        }
        reject(error)
      }
      const cancelFailure = () => {
        if (settled) return
        settled = true
        cleanupAll()
        closeCurrentSocket()
        if (cancelPendingConnect === cancelFailure) cancelPendingConnect = null
        reject(abortError(options.signal))
      }
      const onAbort = () => cancelFailure()

      let resolve!: () => void
      let reject!: (reason: unknown) => void
      const promise = new Promise<void>((resolvePromise, rejectPromise) => {
        resolve = resolvePromise
        reject = rejectPromise
      })
      pendingConnect = promise
      cancelPendingConnect = cancelFailure
      removeSocketListeners = cleanupAll

      currentSocket.on('connect', onConnect)
      currentSocket.on('authenticated', onAuthenticated)
      currentSocket.on('connect_error', onConnectError)
      currentSocket.on('disconnect', onDisconnect)
      currentSocket.on('chat', onChat)
      currentSocket.on('chat_error', onChatError)
      options.signal?.addEventListener('abort', onAbort, { once: true })
      if (options.signal?.aborted) onAbort()
      if (settled) return promise
      timeout = globalThis.setTimeout(() => {
        fail(new Error('Hub authentication timeout'))
      }, AUTHENTICATION_TIMEOUT_MS)

      void promise.then(
        () => {
          if (pendingConnect === promise) pendingConnect = null
          if (cancelPendingConnect === cancelFailure) cancelPendingConnect = null
        },
        () => {
          if (pendingConnect === promise) pendingConnect = null
          if (cancelPendingConnect === cancelFailure) cancelPendingConnect = null
        },
      )

      currentSocket.connect()
      return promise
    },

    disconnect() {
      cancelPendingConnect?.()
      cancelPendingConnect = null
      pendingConnect = null
      removeSocketListeners?.()
      removeSocketListeners = null
      const currentSocket = socket
      socket = null
      currentSocket?.close()
    },

    send(message: HubMessage) {
      return new Promise<HubAck>((resolve) => {
        const currentSocket = socket
        if (!currentSocket?.connected) {
          resolve({ status: false, code: 'DISCONNECTED', message: 'Hub is disconnected' })
          return
        }
        const timeout = globalThis.setTimeout(() => {
          resolve({ status: false, code: 'TIMEOUT', message: 'Hub acknowledgement timeout' })
        }, 10000)
        currentSocket.emit('chat', message, (ack: HubAck) => {
          globalThis.clearTimeout(timeout)
          resolve(ack)
        })
      })
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
