import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSocketIoHubTransport } from '@superapp/hub-client'
import type { HubEvent } from '@superapp/hub-client'

const socketIo = vi.hoisted(() => ({ io: vi.fn() }))
vi.mock('socket.io-client', () => ({ io: socketIo.io }))

type FakeListener = (...args: unknown[]) => void

function createSocket() {
  const listeners = new Map<string, Set<FakeListener>>()
  return {
    connected: false,
    on: vi.fn((event: string, listener: FakeListener) => {
      const eventListeners = listeners.get(event) ?? new Set<FakeListener>()
      eventListeners.add(listener)
      listeners.set(event, eventListeners)
    }),
    off: vi.fn((event: string, listener: FakeListener) => {
      listeners.get(event)?.delete(listener)
    }),
    connect: vi.fn(),
    close: vi.fn(),
    disconnect: vi.fn(),
    emit: vi.fn(),
    fire(event: string, ...args: unknown[]) {
      listeners.get(event)?.forEach((listener) => listener(...args))
    },
    listenerCount() {
      return [...listeners.values()].reduce(
        (count, eventListeners) => count + eventListeners.size,
        0,
      )
    },
  }
}

const options = {
  url: 'wss://hub.example',
  connectionToken: 'short_lived_ticket',
  expectedProjectId: 'prj_12',
  expectedRole: 'operator',
}

describe('Socket.IO Hub transport', () => {
  let sockets: ReturnType<typeof createSocket>[]

  beforeEach(() => {
    vi.useFakeTimers()
    sockets = []
    socketIo.io.mockReset()
    socketIo.io.mockImplementation(() => {
      const socket = createSocket()
      sockets.push(socket)
      return socket
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('deduplicates overlapping connects and removes every listener on disconnect', async () => {
    const transport = createSocketIoHubTransport()
    const first = transport.connect(options)
    const second = transport.connect(options)

    expect(second).toBe(first)
    expect(socketIo.io).toHaveBeenCalledTimes(1)
    expect(sockets[0]?.connect).toHaveBeenCalledTimes(1)

    sockets[0]?.fire('authenticated', { project_id: 'prj_12', role: 'operator' })
    await expect(first).resolves.toBeUndefined()
    expect(sockets[0]?.listenerCount()).toBeGreaterThan(0)

    transport.disconnect()

    expect(sockets[0]?.listenerCount()).toBe(0)
    expect(sockets[0]?.close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('forwards a disconnect after authentication and allows a fresh connection', async () => {
    const transport = createSocketIoHubTransport()
    const events: HubEvent[] = []
    transport.subscribe((event) => events.push(event))
    const first = transport.connect(options)
    sockets[0]?.fire('authenticated', { project_id: 'prj_12', role: 'operator' })
    await first

    sockets[0]?.fire('disconnect', 'io server disconnect')

    expect(events).toContainEqual({ type: 'disconnect', reason: 'io server disconnect' })
    expect(sockets[0]?.listenerCount()).toBe(0)
    const second = transport.connect(options)
    expect(socketIo.io).toHaveBeenCalledTimes(2)
    sockets[1]?.fire('authenticated', { project_id: 'prj_12', role: 'operator' })
    await expect(second).resolves.toBeUndefined()
    transport.disconnect()
  })

  it('keeps timeout and listener cleanup local to each socket', async () => {
    const transport = createSocketIoHubTransport()
    const events: HubEvent[] = []
    transport.subscribe((event) => events.push(event))
    const first = transport.connect(options)
    const firstRejection = expect(first).rejects.toThrow('Hub authentication timeout')

    await vi.advanceTimersByTimeAsync(12000)
    await firstRejection
    expect(sockets[0]?.listenerCount()).toBe(0)
    expect(sockets[0]?.close).toHaveBeenCalledTimes(1)

    const second = transport.connect(options)
    sockets[0]?.fire('authenticated', { project_id: 'prj_12', role: 'operator' })
    expect(events.filter((event) => event.type === 'authenticated')).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(5000)
    sockets[1]?.fire('authenticated', { project_id: 'prj_12', role: 'operator' })
    await expect(second).resolves.toBeUndefined()

    expect(sockets[1]?.close).not.toHaveBeenCalled()
    expect(sockets[1]?.listenerCount()).toBeGreaterThan(0)
    transport.disconnect()
    expect(sockets[1]?.listenerCount()).toBe(0)
  })

  it.each([
    ['missing project', { role: 'operator' }],
    ['missing role', { project_id: 'prj_12' }],
    ['wrong project', { project_id: 'prj_other', role: 'operator' }],
    ['wrong role', { project_id: 'prj_12', role: 'admin' }],
  ])('rejects authenticated claims with a %s', async (_label, payload) => {
    const transport = createSocketIoHubTransport()
    const events: HubEvent[] = []
    transport.subscribe((event) => events.push(event))
    const connection = transport.connect(options)
    const rejection = expect(connection).rejects.toThrow('claims')

    sockets[0]?.fire('authenticated', payload)
    await rejection

    const failures = events.filter((event) => event.type === 'connect_error')
    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatchObject({ status: 403, retryable: false })
    expect(sockets[0]?.listenerCount()).toBe(0)
    expect(sockets[0]?.close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('emits one connect_error when the socket reports the error twice', async () => {
    const transport = createSocketIoHubTransport()
    const events: HubEvent[] = []
    transport.subscribe((event) => events.push(event))
    const connection = transport.connect(options)
    const rejection = expect(connection).rejects.toThrow('unauthorized')
    const error = Object.assign(new Error('unauthorized'), { status: 401 })

    sockets[0]?.fire('connect_error', error)
    sockets[0]?.fire('connect_error', error)
    await rejection

    expect(events.filter((event) => event.type === 'connect_error')).toEqual([
      { type: 'connect_error', error: 'unauthorized', status: 401, retryable: undefined },
    ])
    expect(sockets[0]?.listenerCount()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('marks socket authentication errors as permanent', async () => {
    const transport = createSocketIoHubTransport()
    const events: HubEvent[] = []
    transport.subscribe((event) => events.push(event))
    const connection = transport.connect(options)
    const rejection = expect(connection).rejects.toThrow('Authentication error')

    sockets[0]?.fire('connect_error', new Error('Authentication error'))
    await rejection

    expect(events.filter((event) => event.type === 'connect_error')).toEqual([
      {
        type: 'connect_error',
        error: 'Authentication error',
        status: 401,
        retryable: false,
      },
    ])
  })

  it('aborts a pending connection and cleans up its socket', async () => {
    const transport = createSocketIoHubTransport()
    const controller = new AbortController()
    const connection = transport.connect({ ...options, signal: controller.signal })
    const rejection = expect(connection).rejects.toMatchObject({ name: 'AbortError' })

    controller.abort()
    await rejection

    expect(sockets[0]?.listenerCount()).toBe(0)
    expect(sockets[0]?.close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})
