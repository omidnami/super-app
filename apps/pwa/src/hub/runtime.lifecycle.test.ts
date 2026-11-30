import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ServiceSession } from '@superapp/auth'
import { createHubRuntime } from './runtime'

const NOW = Date.parse('2026-11-28T12:00:00.000Z')
const session: ServiceSession = {
  accessToken: 'messaging_access_op_42',
  refreshToken: 'messaging_refresh_op_42',
  expiresAt: NOW + 900000,
  service: 'messaging',
  context: {
    operatorId: 'op_42',
    projectId: 'prj_12',
    supportLevel: 'level_1',
    permissions: ['chat.read', 'chat.write'],
  },
}

function runtime(fetchMock: typeof fetch) {
  return createHubRuntime({
    planetApiUrl: 'https://planet.example',
    fetch: fetchMock,
    now: () => NOW,
    isDevelopment: false,
  })
}

describe('Planet ticket request lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it.each([NOW, NOW - 1])(
    'rejects an expired session before fetching a ticket',
    async (expiresAt) => {
      const fetchMock = vi.fn<typeof fetch>()
      const hub = runtime(fetchMock)

      await expect(hub.ticketAdapter.create({ ...session, expiresAt })).rejects.toMatchObject({
        name: 'TicketAdapterError',
        status: 401,
        message: expect.stringContaining('منقضی'),
      })
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('times out a hung ticket fetch and aborts its request signal', async () => {
    vi.useFakeTimers()
    let requestSignal: AbortSignal | undefined
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      requestSignal = init?.signal ?? undefined
      return new Promise<Response>(() => {})
    })
    const hub = runtime(fetchMock)
    const connection = hub.ticketAdapter.create(session)
    const rejection = expect(connection).rejects.toMatchObject({ status: 408 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(requestSignal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(9999)
    expect(requestSignal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await rejection

    expect(requestSignal?.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('composes a parent abort with the ticket request timeout', async () => {
    vi.useFakeTimers()
    let requestSignal: AbortSignal | undefined
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      requestSignal = init?.signal ?? undefined
      return new Promise<Response>(() => {})
    })
    const hub = runtime(fetchMock)
    const controller = new AbortController()
    const connection = hub.ticketAdapter.create(session, controller.signal)
    const rejection = expect(connection).rejects.toMatchObject({ name: 'AbortError' })

    expect(requestSignal).not.toBe(controller.signal)
    controller.abort()
    await rejection

    expect(requestSignal?.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not issue a fetch when the supplied signal is already aborted', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    const hub = runtime(fetchMock)
    const controller = new AbortController()
    controller.abort()

    await expect(hub.ticketAdapter.create(session, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
