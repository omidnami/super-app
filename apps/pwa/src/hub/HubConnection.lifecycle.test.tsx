import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceSession } from '@superapp/auth'
import type { ConnectionTicket } from '@superapp/chat-contracts'
import { HubConnectionProvider, TicketAdapterError, useHubConnection } from '@superapp/hub-client'
import type { HubEvent, HubTransport, TicketAdapter } from '@superapp/hub-client'

const session: ServiceSession = {
  accessToken: 'mock_messaging_access_op_42',
  refreshToken: 'mock_messaging_refresh_op_42',
  expiresAt: Date.now() + 900000,
  service: 'messaging',
  context: {
    operatorId: 'op_42',
    projectId: 'prj_12',
    supportLevel: 'level_1',
    permissions: ['chat.read', 'chat.write'],
  },
}

function ticket(overrides: Partial<ConnectionTicket> = {}): ConnectionTicket {
  return {
    hub_url: 'wss://mock-hub.superapp.local',
    connection_token: 'mock_ticket_0001',
    expires_at: new Date(Date.now() + 300000).toISOString(),
    project_id: session.context.projectId,
    operator_id: session.context.operatorId,
    support_level: 'level_1',
    allowed_sources: ['bale', 'chat'],
    ...overrides,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createTransport() {
  const listeners = new Set<(event: HubEvent) => void>()
  const emit = (event: HubEvent) => listeners.forEach((listener) => listener(event))
  const transport: HubTransport = {
    connect: vi.fn(async (options) => {
      if (options.signal?.aborted) throw options.signal.reason
      emit({
        type: 'authenticated',
        payload: {
          project_id: options.expectedProjectId ?? session.context.projectId,
          role: options.expectedRole ?? 'operator',
        },
      })
    }),
    disconnect: vi.fn(),
    send: vi.fn(async () => ({ status: true })),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return { transport, emit }
}

function immediateAdapter(): TicketAdapter {
  return { create: vi.fn(async () => ticket()) }
}

function wrapper(
  adapter: TicketAdapter,
  transport: HubTransport,
  currentSession: ServiceSession | null = session,
) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <HubConnectionProvider session={currentSession} ticketAdapter={adapter} transport={transport}>
        {children}
      </HubConnectionProvider>
    )
  }
}

async function flush() {
  await act(async () => {
    await Promise.resolve()
  })
}

async function advance(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

function StateProbe() {
  const { state } = useHubConnection()
  return <span data-testid="state">{state}</span>
}

describe('Hub connection lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('aborts a hung ticket when the provider unmounts', async () => {
    const pending = deferred<ConnectionTicket>()
    let signal: AbortSignal | undefined
    const adapter: TicketAdapter = {
      create: vi.fn((_session, requestSignal) => {
        signal = requestSignal
        return pending.promise
      }),
    }
    const { transport } = createTransport()
    const { unmount } = render(
      <HubConnectionProvider session={session} ticketAdapter={adapter} transport={transport}>
        <StateProbe />
      </HubConnectionProvider>,
    )

    expect(adapter.create).toHaveBeenCalledTimes(1)
    expect(transport.connect).not.toHaveBeenCalled()
    expect(signal?.aborted).toBe(false)

    unmount()

    expect(signal?.aborted).toBe(true)
    expect(transport.disconnect).toHaveBeenCalled()
  })

  it('aborts in-flight transport work when the provider unmounts', async () => {
    const pending = deferred<void>()
    const adapter = immediateAdapter()
    const { transport } = createTransport()
    let signal: AbortSignal | undefined
    vi.mocked(transport.connect).mockImplementationOnce((options) => {
      signal = options.signal
      return pending.promise
    })
    const { unmount } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()

    expect(transport.connect).toHaveBeenCalledTimes(1)
    expect(signal?.aborted).toBe(false)
    unmount()

    expect(signal?.aborted).toBe(true)
    pending.resolve()
    await flush()
  })

  it('deduplicates overlapping connect calls while a ticket is pending', async () => {
    const pending = deferred<ConnectionTicket>()
    const adapter: TicketAdapter = { create: vi.fn(() => pending.promise) }
    const { transport } = createTransport()
    const { result, unmount } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })

    const first = result.current.connect()
    const second = result.current.connect()

    expect(first).toBe(second)
    expect(adapter.create).toHaveBeenCalledTimes(1)
    expect(transport.connect).not.toHaveBeenCalled()
    unmount()
  })

  it('cancels stale ticket work and ignores its response after a session switch', async () => {
    const firstTicket = deferred<ConnectionTicket>()
    const signals: AbortSignal[] = []
    const nextSession: ServiceSession = {
      ...session,
      accessToken: 'mock_messaging_access_op_99',
      context: { ...session.context, operatorId: 'op_99', projectId: 'prj_99' },
    }
    const adapter: TicketAdapter = {
      create: vi.fn((currentSession, signal) => {
        signals.push(signal!)
        return currentSession.context.operatorId === 'op_42'
          ? firstTicket.promise
          : Promise.resolve(
              ticket({
                project_id: nextSession.context.projectId,
                operator_id: nextSession.context.operatorId,
              }),
            )
      }),
    }
    const { transport } = createTransport()
    const view = render(
      <HubConnectionProvider session={session} ticketAdapter={adapter} transport={transport}>
        <StateProbe />
      </HubConnectionProvider>,
    )

    expect(signals[0]?.aborted).toBe(false)
    view.rerender(
      <HubConnectionProvider session={nextSession} ticketAdapter={adapter} transport={transport}>
        <StateProbe />
      </HubConnectionProvider>,
    )

    expect(signals[0]?.aborted).toBe(true)
    expect(adapter.create).toHaveBeenCalledTimes(2)
    await act(async () => {
      firstTicket.resolve(ticket())
    })
    await flush()

    expect(transport.connect).toHaveBeenCalledTimes(1)
    expect(transport.connect).toHaveBeenCalledWith(
      expect.objectContaining({ expectedProjectId: 'prj_99', expectedRole: 'operator' }),
    )
    expect(screen.getByTestId('state')).toHaveTextContent('connected')
  })

  it('schedules only one retry for duplicate connect_error events', async () => {
    const adapter = immediateAdapter()
    const { transport, emit } = createTransport()
    vi.mocked(transport.connect).mockImplementationOnce(async () => {
      emit({ type: 'connect_error', error: 'temporary failure' })
      emit({ type: 'connect_error', error: 'temporary failure' })
      throw new Error('temporary failure')
    })
    const { result } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()

    expect(result.current.state).toBe('reconnecting')
    expect(result.current.error).toBe('temporary failure')
    expect(adapter.create).toHaveBeenCalledTimes(1)

    await advance(749)
    expect(adapter.create).toHaveBeenCalledTimes(1)
    await advance(1)

    expect(adapter.create).toHaveBeenCalledTimes(2)
    expect(result.current.state).toBe('connected')
  })

  it('recovers after six transient failures instead of stopping at five', async () => {
    const adapter = immediateAdapter()
    const { transport, emit } = createTransport()
    let attempts = 0
    vi.mocked(transport.connect).mockImplementation(async (options) => {
      attempts += 1
      if (attempts <= 6) throw new Error(`transient failure ${attempts}`)
      emit({
        type: 'authenticated',
        payload: {
          project_id: options.expectedProjectId ?? session.context.projectId,
          role: options.expectedRole ?? 'operator',
        },
      })
    })
    const { result } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()

    expect(result.current.state).toBe('reconnecting')
    for (const delay of [750, 1500, 3000, 6000, 10000]) {
      await advance(delay)
      expect(result.current.state).toBe('reconnecting')
    }
    expect(attempts).toBe(6)

    await advance(10000)

    expect(attempts).toBe(7)
    expect(result.current.state).toBe('connected')
  })

  it.each(['online', 'visibility'] as const)(
    're-arms a pending reconnect on browser %s recovery',
    async (recovery) => {
      const adapter = immediateAdapter()
      const { transport } = createTransport()
      vi.mocked(transport.connect).mockRejectedValueOnce(new Error('network unavailable'))
      const { result } = renderHook(() => useHubConnection(), {
        wrapper: wrapper(adapter, transport),
      })
      await flush()
      expect(result.current.state).toBe('reconnecting')

      if (recovery === 'online') {
        fireEvent(window, new Event('online'))
      } else {
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
        fireEvent(document, new Event('visibilitychange'))
      }
      await flush()

      expect(transport.connect).toHaveBeenCalledTimes(2)
      expect(result.current.state).toBe('connected')
    },
  )

  it('cancels ticket refresh after a permanent transport authentication failure', async () => {
    const adapter: TicketAdapter = {
      create: vi.fn(async () => ticket({ expires_at: new Date(Date.now() + 100).toISOString() })),
    }
    const { transport, emit } = createTransport()
    vi.mocked(transport.connect).mockImplementationOnce(async () => {
      emit({ type: 'connect_error', error: 'forbidden', status: 403, retryable: false })
      throw Object.assign(new Error('forbidden'), { status: 403 })
    })
    const { result } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()

    expect(result.current.state).toBe('error')
    await advance(1000)

    expect(adapter.create).toHaveBeenCalledTimes(1)
    expect(result.current.ticketExpiresAt).toBeNull()
    expect(result.current.state).toBe('error')
  })

  it('treats an authentication error without status metadata as permanent', async () => {
    const adapter = immediateAdapter()
    const { transport, emit } = createTransport()
    vi.mocked(transport.connect).mockImplementationOnce(async () => {
      emit({ type: 'connect_error', error: 'Unauthorized' })
      throw new Error('Unauthorized')
    })
    const { result } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()
    await vi.runAllTimersAsync()

    expect(result.current.state).toBe('error')
    expect(adapter.create).toHaveBeenCalledTimes(1)
  })

  it('does not retry a permanent authentication failure', async () => {
    const adapter: TicketAdapter = {
      create: vi.fn(async () => {
        throw new TicketAdapterError('unauthorized', 401)
      }),
    }
    const { transport } = createTransport()
    const { result } = renderHook(() => useHubConnection(), {
      wrapper: wrapper(adapter, transport),
    })
    await flush()

    expect(result.current.state).toBe('error')
    expect(result.current.error).toBe('unauthorized')
    await vi.runAllTimersAsync()
    fireEvent(window, new Event('online'))
    await flush()

    expect(adapter.create).toHaveBeenCalledTimes(1)
    expect(transport.connect).not.toHaveBeenCalled()
  })
})
