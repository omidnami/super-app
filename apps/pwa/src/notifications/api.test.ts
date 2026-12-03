// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { AdminNotification, AdminNotificationInbox } from '@superapp/chat-contracts'
import {
  createConfiguredAdminNotificationApi,
  createMockAdminNotificationApi,
  createPlanetAdminNotificationApi,
  PlanetApiError,
} from '@superapp/api-client'

const timestamp = '2026-12-01T09:00:00.000Z'
const notification: AdminNotification = {
  id: '01JADMIN00000000000000001',
  code: 'order.created',
  title: 'سفارش جدید ثبت شد',
  body: 'سفارش #TK-1008 برای «علی محمدی» ثبت شد.',
  priority: 'important',
  action_url: null,
  created_at: timestamp,
  seen_at: null,
  read_at: null,
}
const inbox: AdminNotificationInbox = {
  items: [notification],
  unseen_count: 1,
  unread_count: 1,
}

function responseWithPayload(payload: unknown, status = 200): Response {
  const response = new Response(null, { status })
  Object.defineProperty(response, 'json', { value: async () => payload })
  return response
}

function successResponse(data: unknown): Response {
  return responseWithPayload({ status: true, data })
}

describe('admin notification API adapters', () => {
  it('uses authenticated requests for recent, seen and read', async () => {
    const calls: Array<{ url: URL; init?: RequestInit }> = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      calls.push({ url: new URL(String(input)), init })
      const path = calls.at(-1)!.url.pathname
      if (path.endsWith('/read')) {
        return successResponse({
          item: { ...notification, seen_at: timestamp, read_at: timestamp },
          unseen_count: 0,
          unread_count: 0,
        })
      }
      if (path.endsWith('/seen')) {
        return successResponse({ marked_count: 1, unseen_count: 0 })
      }
      return successResponse(inbox)
    })
    const api = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example/',
      getAccessToken: () => 'provider-token',
      fetch: fetchMock,
    })
    const controller = new AbortController()
    const context = { accessToken: 'context-token', signal: controller.signal }

    await expect(api.recent(context)).resolves.toEqual(inbox)
    await expect(api.markSeen([notification.id], context)).resolves.toEqual({
      marked_count: 1,
      unseen_count: 0,
    })
    await expect(api.markRead(notification.id, context)).resolves.toEqual({
      item: { ...notification, seen_at: timestamp, read_at: timestamp },
      unseen_count: 0,
      unread_count: 0,
    })

    expect(calls.map(({ url }) => url.pathname)).toEqual([
      '/api/v1/account/notifications/recent',
      '/api/v1/account/notifications/seen',
      `/api/v1/account/notifications/${notification.id}/read`,
    ])
    expect(calls.map(({ init }) => init?.method)).toEqual(['GET', 'PATCH', 'PATCH'])
    expect(JSON.parse(String(calls[1]!.init?.body))).toEqual({ ids: [notification.id] })
    expect(calls[2]!.init?.body).toBeUndefined()
    for (const { init } of calls) {
      expect(new Headers(init?.headers).get('Accept')).toBe('application/json')
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer context-token')
      expect(init?.signal).toBeInstanceOf(AbortSignal)
      expect(init?.signal).not.toBe(controller.signal)
      expect(init?.cache).toBe('no-store')
    }
  })

  it('falls back to the token provider, encodes ids and accepts raw payloads', async () => {
    const getAccessToken = vi.fn(() => 'provider-token')
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const path = new URL(String(input)).pathname
      return path.endsWith('/read')
        ? responseWithPayload({
            item: { ...notification, seen_at: timestamp, read_at: timestamp },
            unseen_count: 0,
            unread_count: 0,
          })
        : responseWithPayload(inbox)
    })
    const api = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      getAccessToken,
      fetch: fetchMock,
    })

    await expect(api.recent()).resolves.toEqual(inbox)
    await expect(api.markRead('n/1')).resolves.toMatchObject({ unread_count: 0 })
    expect(getAccessToken).toHaveBeenCalledTimes(2)
    expect(new URL(String(fetchMock.mock.calls[1]?.[0])).pathname).toBe(
      '/api/v1/account/notifications/n%2F1/read',
    )
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer provider-token',
    )
  })

  it('sorts, paginates and mutates the mock notification inbox', async () => {
    let now = Date.parse('2026-12-01T12:00:00.000Z')
    const api = createMockAdminNotificationApi({ now: () => now })

    const first = await api.recent()
    expect(first.items).toHaveLength(8)
    expect(first.items.map((item) => item.id)).toEqual([
      '01JADMIN00000000000000001',
      '01JADMIN00000000000000002',
      '01JADMIN00000000000000003',
      '01JADMIN00000000000000004',
      '01JADMIN00000000000000005',
      '01JADMIN00000000000000006',
      '01JADMIN00000000000000007',
      '01JADMIN00000000000000008',
    ])
    expect(first.unseen_count).toBe(4)
    expect(first.unread_count).toBe(4)

    const seen = await api.markSeen(['01JADMIN00000000000000001'])
    expect(seen).toEqual({ marked_count: 1, unseen_count: 3 })
    expect((await api.markSeen(['01JADMIN00000000000000001'])).marked_count).toBe(0)

    now += 60_000
    const read = await api.markRead('01JADMIN00000000000000002')
    expect(read.item.read_at).toBe('2026-12-01T12:01:00.000Z')
    expect(read.item.seen_at).toBe('2026-12-01T12:01:00.000Z')
    expect(read.unread_count).toBe(3)
    expect(read.unseen_count).toBe(2)

    const alreadyRead = await api.markRead('01JADMIN00000000000000002')
    expect(alreadyRead.item.read_at).toBe('2026-12-01T12:01:00.000Z')
    expect(alreadyRead.unread_count).toBe(3)
    await expect(api.markRead('missing')).rejects.toMatchObject({
      name: 'PlanetApiError',
      status: 404,
    })

    const fresh = await createMockAdminNotificationApi({ now: () => now }).recent()
    expect(fresh.unread_count).toBe(4)
  })

  it('falls back to the mock adapter when no Planet URL is configured', async () => {
    const configured = createConfiguredAdminNotificationApi()
    await expect(configured.recent()).resolves.toMatchObject({
      items: expect.arrayContaining([expect.objectContaining({ id: '01JADMIN00000000000000001' })]),
      unseen_count: 4,
      unread_count: 4,
    })

    const fetchMock = vi.fn<typeof fetch>(async () => successResponse(inbox))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const remote = createConfiguredAdminNotificationApi('  https://planet.example/  ')
      await expect(remote.recent()).resolves.toEqual(inbox)
      expect(new URL(String(fetchMock.mock.calls[0]?.[0])).pathname).toBe(
        '/api/v1/account/notifications/recent',
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects malformed envelopes and invalid notification payloads', async () => {
    const invalidPayloads: unknown[] = [
      null,
      [],
      { status: true },
      { items: {}, unseen_count: 0, unread_count: 0 },
      { items: [{ ...notification, priority: 'critical' }], unseen_count: 0, unread_count: 0 },
      { items: [{ ...notification, created_at: 'not-a-date' }], unseen_count: 1, unread_count: 1 },
      { items: [{ ...notification, seen_at: 'not-a-date' }], unseen_count: 1, unread_count: 1 },
      { items: [], unseen_count: -1, unread_count: 0 },
      { items: [], unseen_count: 0, unread_count: 1.5 },
    ]
    for (const payload of invalidPayloads) {
      const api = createPlanetAdminNotificationApi({
        baseUrl: 'https://planet.example',
        fetch: async () => responseWithPayload(payload),
      })
      await expect(api.recent()).rejects.toBeInstanceOf(PlanetApiError)
    }

    const invalidSeen = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: async () => successResponse({ marked_count: 1 }),
    })
    await expect(invalidSeen.markSeen([notification.id])).rejects.toBeInstanceOf(PlanetApiError)

    const invalidRead = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: async () =>
        successResponse({
          item: { ...notification, priority: 'critical' },
          unseen_count: 0,
          unread_count: 0,
        }),
    })
    await expect(invalidRead.markRead(notification.id)).rejects.toBeInstanceOf(PlanetApiError)

    const invalidJson = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: async () => new Response('{', { status: 200 }),
    })
    await expect(invalidJson.recent()).rejects.toMatchObject({
      name: 'PlanetApiError',
      status: 200,
    })
  })

  it('preserves HTTP failures as PlanetApiError', async () => {
    const api = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: async () => new Response('{}', { status: 403 }),
    })

    await expect(api.recent()).rejects.toBeInstanceOf(PlanetApiError)
    await expect(api.recent()).rejects.toMatchObject({ status: 403 })
  })

  it('honors pre-aborted signals in every mock and Planet method without fetching', async () => {
    const controller = new AbortController()
    controller.abort()
    const context = { signal: controller.signal }
    const fetchMock = vi.fn<typeof fetch>()
    const mock = createMockAdminNotificationApi()
    const planet = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: fetchMock,
    })

    for (const api of [mock, planet]) {
      await expect(api.recent(context)).rejects.toMatchObject({ name: 'AbortError' })
      await expect(api.markSeen([notification.id], context)).rejects.toMatchObject({
        name: 'AbortError',
      })
      await expect(api.markRead(notification.id, context)).rejects.toMatchObject({
        name: 'AbortError',
      })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('honors a signal aborted while a Planet request is in flight', async () => {
    const controller = new AbortController()
    let requestSignal: AbortSignal | null | undefined
    let markFetchStarted = () => {}
    const fetchStarted = new Promise<void>((resolve) => {
      markFetchStarted = resolve
    })
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      requestSignal = init?.signal
      markFetchStarted()
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
      })
    })
    const api = createPlanetAdminNotificationApi({
      baseUrl: 'https://planet.example',
      fetch: fetchMock,
    })

    const pending = api.recent({ signal: controller.signal })
    await fetchStarted
    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(requestSignal).toBeInstanceOf(AbortSignal)
    expect(requestSignal).not.toBe(controller.signal)
    expect(requestSignal?.aborted).toBe(true)
  })
})
