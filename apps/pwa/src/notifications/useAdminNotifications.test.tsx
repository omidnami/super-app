import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AdminNotificationApi } from '@superapp/api-client'
import type { AdminNotification } from '@superapp/chat-contracts'
import { PlanetApiError } from '@superapp/api-client'
import { useAdminNotifications } from '@superapp/notification-inbox'

const timestamp = '2026-12-01T09:00:00.000Z'
const notification: AdminNotification = {
  id: 'n1',
  code: 'order.created',
  title: 'سفارش جدید ثبت شد',
  body: 'سفارش #TK-1008 ثبت شد.',
  priority: 'important',
  action_url: null,
  created_at: timestamp,
  seen_at: null,
  read_at: null,
}
const readNotification: AdminNotification = {
  ...notification,
  seen_at: '2026-12-01T09:05:00.000Z',
  read_at: '2026-12-01T09:05:00.000Z',
}

function createApi(overrides: Partial<AdminNotificationApi> = {}): AdminNotificationApi {
  return {
    recent: vi.fn(async () => ({
      items: [notification],
      unseen_count: 1,
      unread_count: 1,
    })),
    markSeen: vi.fn(async () => ({ marked_count: 1, unseen_count: 0 })),
    markRead: vi.fn(async () => ({
      item: readNotification,
      unseen_count: 0,
      unread_count: 0,
    })),
    ...overrides,
  }
}

describe('useAdminNotifications', () => {
  it('loads the inbox and exposes unread counts', async () => {
    const api = createApi()
    const { result } = renderHook(() =>
      useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 0 }),
    )

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(api.recent).toHaveBeenCalledWith({
      accessToken: 'token-1',
      signal: expect.any(AbortSignal),
    })
    expect(result.current.items).toEqual([notification])
    expect(result.current.unseenCount).toBe(1)
    expect(result.current.unreadCount).toBe(1)
    expect(result.current.error).toBeNull()
  })

  it('refreshes without clearing the current list', async () => {
    const api = createApi()
    const { result } = renderHook(() =>
      useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 0 }),
    )
    await waitFor(() => expect(result.current.status).toBe('ready'))

    let resolveRecent!: (value: Awaited<ReturnType<AdminNotificationApi['recent']>>) => void
    vi.mocked(api.recent).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRecent = resolve
        }),
    )
    act(() => {
      void result.current.refresh()
    })
    expect(result.current.isRefreshing).toBe(true)
    expect(result.current.status).toBe('ready')
    expect(result.current.items).toEqual([notification])

    await act(async () => {
      resolveRecent({
        items: [readNotification],
        unseen_count: 0,
        unread_count: 0,
      })
    })
    expect(result.current.isRefreshing).toBe(false)
    expect(result.current.items).toEqual([readNotification])
    expect(result.current.unreadCount).toBe(0)
  })

  it('marks a notification read optimistically and applies server counts', async () => {
    const api = createApi()
    const { result } = renderHook(() =>
      useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 0 }),
    )
    await waitFor(() => expect(result.current.status).toBe('ready'))

    await act(async () => {
      await result.current.markRead('n1')
    })

    expect(api.markRead).toHaveBeenCalledWith('n1', { accessToken: 'token-1' })
    expect(result.current.items).toEqual([readNotification])
    expect(result.current.unreadCount).toBe(0)
    expect(result.current.unseenCount).toBe(0)
    expect(result.current.markingId).toBeNull()
  })

  it('rolls back an optimistic read when the server rejects it', async () => {
    const api = createApi({
      markRead: vi.fn(async () => {
        throw new PlanetApiError('اعلان موردنظر پیدا نشد.', 404)
      }),
    })
    const { result } = renderHook(() =>
      useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 0 }),
    )
    await waitFor(() => expect(result.current.status).toBe('ready'))

    await act(async () => {
      await result.current.markRead('n1')
    })

    expect(result.current.items).toEqual([notification])
    expect(result.current.unreadCount).toBe(1)
    expect(result.current.unseenCount).toBe(1)
    expect(result.current.error).toBe('اعلان موردنظر پیدا نشد.')
  })

  it('reports auth failures and leaves the list empty', async () => {
    const api = createApi({
      recent: vi.fn(async () => {
        throw new PlanetApiError('Unauthorized', 401)
      }),
    })
    const { result } = renderHook(() =>
      useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 0 }),
    )

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.items).toEqual([])
    expect(result.current.error).toBe('دسترسی به اعلان‌های مدیر مجاز نیست. دوباره وارد شوید.')
  })

  it('does not fetch while disabled', async () => {
    const api = createApi()
    renderHook(() => useAdminNotifications({ api, accessToken: 'token-1', enabled: false }))

    await act(async () => {
      await Promise.resolve()
    })
    expect(api.recent).not.toHaveBeenCalled()
  })

  it('refreshes on the configured poll interval', async () => {
    vi.useFakeTimers()
    try {
      const api = createApi()
      const { result } = renderHook(() =>
        useAdminNotifications({ api, accessToken: 'token-1', pollIntervalMs: 60_000 }),
      )
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0)
      })
      expect(result.current.status).toBe('ready')
      expect(api.recent).toHaveBeenCalledTimes(1)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000)
      })
      expect(api.recent).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
