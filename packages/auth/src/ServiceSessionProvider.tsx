import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {
  AuthError,
  ServiceId,
  ServiceSession,
  ServiceSessionContextValue,
  ServiceSessionProviderProps,
} from './types'

const ServiceSessionContext = createContext<ServiceSessionContextValue | null>(null)
const REFRESH_LEAD_MS = 60_000

type CleanupStatus = 'disconnected' | 'expired'
type CleanupStep = 'serverPending' | 'storagePending' | 'callbackPending'

interface CleanupTask {
  session: ServiceSession | null
  finalStatus: CleanupStatus
  serverPending: boolean
  storagePending: boolean
  callbackPending: boolean
  inFlight?: Promise<void>
}

interface CleanupOptions {
  session?: ServiceSession | null
  error?: AuthError | null
  skipServerLogout?: boolean
}

export function authStorageKey(service: ServiceId) {
  return `superapp.auth.${service}.v1`
}

function toAuthError(error: unknown): AuthError {
  if (error && typeof error === 'object') {
    const candidate = error as {
      code?: unknown
      message?: unknown
      status?: unknown
      retryable?: unknown
    }
    const status = typeof candidate.status === 'number' ? candidate.status : undefined
    const message = typeof candidate.message === 'string' ? candidate.message : undefined
    const unauthenticated =
      status === 401 ||
      candidate.code === 'UNAUTHENTICATED' ||
      (message ? /\b401\b|unauth|expired.*(?:token|session)/i.test(message) : false)
    const codes: AuthError['code'][] = ['UNAUTHENTICATED', 'FORBIDDEN', 'NETWORK_ERROR', 'UNKNOWN']
    const code: AuthError['code'] = unauthenticated
      ? 'UNAUTHENTICATED'
      : codes.includes(candidate.code as AuthError['code'])
        ? (candidate.code as AuthError['code'])
        : 'NETWORK_ERROR'

    return {
      code,
      message:
        message ||
        (code === 'UNAUTHENTICATED' ? 'نشست شما معتبر نیست.' : 'ارتباط با سرویس برقرار نشد.'),
      ...(status === undefined ? {} : { status }),
      ...(candidate.retryable === true ? { retryable: true } : {}),
    }
  }
  return { code: 'NETWORK_ERROR', message: 'ارتباط با سرویس برقرار نشد.' }
}

function isServiceSession(value: unknown, service: ServiceId): value is ServiceSession {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<ServiceSession>
  const context = candidate.context
  return (
    candidate.service === service &&
    typeof candidate.accessToken === 'string' &&
    typeof candidate.refreshToken === 'string' &&
    typeof candidate.expiresAt === 'number' &&
    Number.isFinite(candidate.expiresAt) &&
    Boolean(context) &&
    typeof context?.operatorId === 'string' &&
    typeof context?.projectId === 'string' &&
    Array.isArray(context?.permissions) &&
    context.permissions.every((permission) => typeof permission === 'string')
  )
}

function isExpired(session: ServiceSession, now = Date.now()) {
  return !Number.isFinite(session.expiresAt) || session.expiresAt <= now
}

function invalidSessionError(): AuthError {
  return { code: 'UNAUTHENTICATED', message: 'نشست سرویس منقضی شده است.', status: 401 }
}

export function ServiceSessionProvider({
  service,
  storage,
  adapter,
  onLogout,
  children,
}: ServiceSessionProviderProps) {
  const [session, setSession] = useState<ServiceSession | null>(null)
  const [status, setStatus] = useState<ServiceSessionContextValue['status']>('disconnected')
  const [error, setError] = useState<AuthError | null>(null)
  const [isHydrated, setIsHydrated] = useState(false)

  const sessionRef = useRef<ServiceSession | null>(null)
  const generationRef = useRef(0)
  const lifecycleRef = useRef({ active: false, epoch: 0 })
  const storageQueueRef = useRef<Promise<void>>(Promise.resolve())
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingCleanupRef = useRef<CleanupTask | null>(null)
  const onLogoutRef = useRef(onLogout)

  useEffect(() => {
    onLogoutRef.current = onLogout
  }, [onLogout])

  const isLifecycleCurrent = useCallback((epoch: number) => {
    return lifecycleRef.current.active && lifecycleRef.current.epoch === epoch
  }, [])

  const isOperationCurrent = useCallback(
    (epoch: number, generation: number) => {
      return isLifecycleCurrent(epoch) && generationRef.current === generation
    },
    [isLifecycleCurrent],
  )

  const clearTimers = useCallback(() => {
    if (refreshTimerRef.current !== null) clearTimeout(refreshTimerRef.current)
    if (expiryTimerRef.current !== null) clearTimeout(expiryTimerRef.current)
    refreshTimerRef.current = null
    expiryTimerRef.current = null
  }, [])

  const enqueueStorage = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const result = storageQueueRef.current.then(operation)
    storageQueueRef.current = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }, [])

  const runCleanup = useCallback(
    async (finalStatus: CleanupStatus, options: CleanupOptions = {}) => {
      const epoch = lifecycleRef.current.epoch
      if (!isLifecycleCurrent(epoch)) return

      const existing = pendingCleanupRef.current
      if (existing?.inFlight) {
        sessionRef.current = null
        setSession(null)
        setStatus(existing.finalStatus)
        setError(options.error ?? null)
        return existing.inFlight
      }

      const generation = ++generationRef.current
      clearTimers()
      const cleanupSession = existing
        ? existing.session
        : 'session' in options
          ? options.session
          : sessionRef.current
      const task: CleanupTask = existing ?? {
        session: cleanupSession ?? null,
        finalStatus,
        serverPending: Boolean(cleanupSession),
        storagePending: true,
        callbackPending: Boolean(cleanupSession && onLogoutRef.current),
      }
      if (options.skipServerLogout) task.serverPending = false
      pendingCleanupRef.current = task

      sessionRef.current = null
      setSession(null)
      setStatus(task.finalStatus)
      setError(options.error ?? null)
      const initialError = options.error ?? null
      const key = authStorageKey(service)
      const logoutCallback = onLogoutRef.current

      const execute = async () => {
        const taskSession = task.session
        let cleanupError: AuthError | null = null
        try {
          const attempt = async (step: CleanupStep, operation: () => Promise<void>) => {
            try {
              await operation()
              task[step] = false
              return null
            } catch (cleanupFailure) {
              task[step] = true
              return { ...toAuthError(cleanupFailure), retryable: true }
            }
          }

          const attempts: Promise<AuthError | null>[] = []
          if (taskSession && task.serverPending) {
            attempts.push(attempt('serverPending', () => adapter.logout(service, taskSession)))
          }
          if (task.storagePending) {
            attempts.push(
              attempt('storagePending', () => enqueueStorage(() => storage.removeItem(key))),
            )
          }
          if (taskSession && task.callbackPending && logoutCallback) {
            attempts.push(
              attempt('callbackPending', () => Promise.resolve(logoutCallback(taskSession))),
            )
          }

          const results = await Promise.all(attempts)
          cleanupError = results.find((result): result is AuthError => result !== null) ?? null
        } catch (unexpectedCleanupError) {
          cleanupError = { ...toAuthError(unexpectedCleanupError), retryable: true }
        } finally {
          if (isOperationCurrent(epoch, generation)) {
            sessionRef.current = null
            setSession(null)
            if (cleanupError) {
              setStatus('error')
              setError(cleanupError)
            } else {
              if (pendingCleanupRef.current === task) pendingCleanupRef.current = null
              setStatus(task.finalStatus)
              setError(initialError)
            }
          }
        }
      }

      const inFlight = execute()
      task.inFlight = inFlight
      try {
        await inFlight
      } finally {
        if (task.inFlight === inFlight) task.inFlight = undefined
      }
    },
    [
      adapter,
      clearTimers,
      enqueueStorage,
      isLifecycleCurrent,
      isOperationCurrent,
      service,
      storage,
    ],
  )

  const connect = useCallback(
    async (credentials: Record<string, string>) => {
      const epoch = lifecycleRef.current.epoch
      if (!isLifecycleCurrent(epoch)) return

      if (!credentials || typeof credentials !== 'object') {
        const credentialsError = toAuthError({
          code: 'UNAUTHENTICATED',
          message: 'برای اتصال، اطلاعات ورود را صریحاً مشخص کنید.',
          status: 401,
        })
        setError(credentialsError)
        if (!sessionRef.current) setStatus('error')
        return
      }

      const pendingCleanup = pendingCleanupRef.current
      const currentSession = sessionRef.current
      if (pendingCleanup || currentSession) {
        await runCleanup(pendingCleanup?.finalStatus ?? 'disconnected', {
          session: currentSession,
        })
        if (!isLifecycleCurrent(epoch) || pendingCleanupRef.current) return
      }

      const generation = ++generationRef.current
      clearTimers()
      sessionRef.current = null
      setSession(null)
      setStatus('connecting')
      setError(null)
      setIsHydrated(true)

      try {
        const nextSession = await adapter.connect(service, credentials)
        if (!isOperationCurrent(epoch, generation)) return
        if (!isServiceSession(nextSession, service)) {
          await runCleanup('expired', { session: null, error: invalidSessionError() })
          return
        }
        if (isExpired(nextSession)) {
          await runCleanup('expired', {
            session: nextSession,
            error: invalidSessionError(),
            skipServerLogout: true,
          })
          return
        }

        await enqueueStorage(() =>
          storage.setItem(authStorageKey(service), JSON.stringify(nextSession)),
        )
        if (!isOperationCurrent(epoch, generation)) return
        if (isExpired(nextSession)) {
          await runCleanup('expired', { session: nextSession, error: invalidSessionError() })
          return
        }

        sessionRef.current = nextSession
        setSession(nextSession)
        setStatus('connected')
        setError(null)
      } catch (connectError) {
        if (!isOperationCurrent(epoch, generation)) return
        setError(toAuthError(connectError))
        setStatus('error')
      }
    },
    [
      adapter,
      clearTimers,
      enqueueStorage,
      isLifecycleCurrent,
      isOperationCurrent,
      runCleanup,
      service,
      storage,
    ],
  )

  const refresh = useCallback(async () => {
    const epoch = lifecycleRef.current.epoch
    const previousSession = sessionRef.current
    if (!previousSession || !isLifecycleCurrent(epoch)) return
    if (isExpired(previousSession)) {
      await runCleanup('expired', { session: previousSession })
      return
    }

    const generation = ++generationRef.current
    setError(null)

    try {
      const nextSession = await adapter.refresh(service, previousSession)
      if (!isOperationCurrent(epoch, generation)) return
      if (!isServiceSession(nextSession, service) || isExpired(nextSession)) {
        await runCleanup('expired', { session: previousSession, error: invalidSessionError() })
        return
      }

      await enqueueStorage(() =>
        storage.setItem(authStorageKey(service), JSON.stringify(nextSession)),
      )
      if (!isOperationCurrent(epoch, generation)) return
      if (isExpired(nextSession)) {
        await runCleanup('expired', { session: previousSession, error: invalidSessionError() })
        return
      }

      sessionRef.current = nextSession
      setSession(nextSession)
      setStatus('connected')
      setError(null)
    } catch (refreshError) {
      if (!isOperationCurrent(epoch, generation)) return
      await runCleanup('expired', { session: previousSession, error: toAuthError(refreshError) })
    }
  }, [
    adapter,
    enqueueStorage,
    isLifecycleCurrent,
    isOperationCurrent,
    runCleanup,
    service,
    storage,
  ])

  const disconnect = useCallback(async () => {
    await runCleanup('disconnected')
  }, [runCleanup])

  const expire = useCallback(async () => {
    const currentSession = sessionRef.current
    if (currentSession) {
      await runCleanup('expired', { session: currentSession })
      return
    }
    const pendingCleanup = pendingCleanupRef.current
    if (pendingCleanup) await runCleanup(pendingCleanup.finalStatus)
  }, [runCleanup])

  useEffect(() => {
    const epoch = lifecycleRef.current.epoch + 1
    lifecycleRef.current = { active: true, epoch }
    generationRef.current += 1
    pendingCleanupRef.current = null
    clearTimers()
    sessionRef.current = null
    // Reset synchronously so a previous service session can never flash under a new service key.
    /* eslint-disable react-hooks/set-state-in-effect */
    setSession(null)
    setStatus('disconnected')
    setError(null)
    setIsHydrated(false)
    /* eslint-enable react-hooks/set-state-in-effect */

    let hydratedSession: ServiceSession | null = null
    const hydrate = async () => {
      try {
        const stored = await enqueueStorage(() => storage.getItem(authStorageKey(service)))
        if (!isLifecycleCurrent(epoch)) return
        if (!stored) return

        let parsed: unknown
        try {
          parsed = JSON.parse(stored)
        } catch {
          void runCleanup('expired', { session: null, skipServerLogout: true })
          return
        }

        if (!isServiceSession(parsed, service)) {
          void runCleanup('expired', { session: null, skipServerLogout: true })
          return
        }
        hydratedSession = parsed
        if (isExpired(parsed)) {
          void runCleanup('expired', { session: parsed, skipServerLogout: true })
          return
        }

        const valid = await adapter.validate(service, parsed)
        if (!isLifecycleCurrent(epoch)) return
        if (!valid || isExpired(parsed)) {
          void runCleanup('expired', { session: parsed, skipServerLogout: true })
          return
        }

        sessionRef.current = parsed
        setSession(parsed)
        setStatus('connected')
        setError(null)
      } catch (hydrateError) {
        if (!isLifecycleCurrent(epoch)) return
        const hydrateAuthError = toAuthError(hydrateError)
        if (hydrateAuthError.code === 'UNAUTHENTICATED') {
          void runCleanup('expired', {
            session: hydratedSession,
            error: hydrateAuthError,
            skipServerLogout: true,
          })
          return
        }
        setError(hydrateAuthError)
        setStatus('error')
      } finally {
        if (isLifecycleCurrent(epoch)) setIsHydrated(true)
      }
    }

    void hydrate()
    return () => {
      if (lifecycleRef.current.epoch === epoch) lifecycleRef.current.active = false
      generationRef.current += 1
      clearTimers()
    }
  }, [adapter, clearTimers, enqueueStorage, isLifecycleCurrent, runCleanup, service, storage])

  useEffect(() => {
    clearTimers()
    if (!session || status !== 'connected') return

    const epoch = lifecycleRef.current.epoch
    const scheduledSession = session
    const expiresIn = scheduledSession.expiresAt - Date.now()
    if (expiresIn <= 0) {
      void runCleanup('expired', { session: scheduledSession })
      return
    }

    refreshTimerRef.current = setTimeout(
      () => {
        if (!isLifecycleCurrent(epoch) || sessionRef.current !== scheduledSession) return
        void refresh()
      },
      Math.max(0, expiresIn - REFRESH_LEAD_MS),
    )
    expiryTimerRef.current = setTimeout(() => {
      if (!isLifecycleCurrent(epoch) || sessionRef.current !== scheduledSession) return
      void runCleanup('expired', { session: scheduledSession })
    }, expiresIn)

    return clearTimers
  }, [clearTimers, isLifecycleCurrent, refresh, runCleanup, session, status])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<ServiceSessionContextValue>(
    () => ({
      service,
      status,
      session,
      error,
      isConnected: status === 'connected',
      isHydrated,
      connect,
      disconnect,
      refresh,
      expire,
      clearError,
    }),
    [clearError, connect, disconnect, error, expire, isHydrated, refresh, service, session, status],
  )

  return <ServiceSessionContext.Provider value={value}>{children}</ServiceSessionContext.Provider>
}

export function useServiceSession() {
  const context = useContext(ServiceSessionContext)
  if (!context) throw new Error('useServiceSession must be used inside ServiceSessionProvider')
  return context
}

export function ServiceAuthBoundary({
  children,
  fallback,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  const { isConnected, isHydrated } = useServiceSession()
  if (!isHydrated) return fallback ?? null
  return isConnected ? children : (fallback ?? null)
}
