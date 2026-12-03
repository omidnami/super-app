import { useCallback, useEffect, useRef, useState } from 'react'
import { PlanetApiError } from '@superapp/api-client'
import type { AdminNotification } from '@superapp/chat-contracts'
import type {
  AdminNotificationsStatus,
  UseAdminNotificationsOptions,
  UseAdminNotificationsResult,
} from './types'

const DEFAULT_ERROR = 'دریافت اعلان‌های مدیر ناموفق بود. دوباره تلاش کنید.'
const AUTH_ERROR = 'دسترسی به اعلان‌های مدیر مجاز نیست. دوباره وارد شوید.'
const READ_ERROR = 'ثبت وضعیت خواندن اعلان ناموفق بود.'

function isAbortError(error: unknown) {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  )
}

function errorMessage(error: unknown) {
  if (error instanceof PlanetApiError) {
    if (error.status === 401 || error.status === 403) return AUTH_ERROR
    return error.message
  }
  return DEFAULT_ERROR
}

export function useAdminNotifications({
  api,
  accessToken,
  enabled = true,
  pollIntervalMs = 60_000,
}: UseAdminNotificationsOptions): UseAdminNotificationsResult {
  const [items, setItems] = useState<AdminNotification[]>([])
  const [unseenCount, setUnseenCount] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const [status, setStatus] = useState<AdminNotificationsStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const controller = useRef<AbortController | null>(null)

  const load = useCallback(
    async (silent: boolean) => {
      if (!enabled) return
      controller.current?.abort()
      const nextController = new AbortController()
      controller.current = nextController
      if (silent) {
        setIsRefreshing(true)
      } else {
        setStatus('loading')
        setError(null)
      }

      try {
        const inbox = await api.recent({ accessToken, signal: nextController.signal })
        if (nextController.signal.aborted) return
        setItems(inbox.items.slice(0, 8))
        setUnseenCount(inbox.unseen_count)
        setUnreadCount(inbox.unread_count)
        setStatus('ready')
        setError(null)
      } catch (caught) {
        if (nextController.signal.aborted || isAbortError(caught)) return
        setError(errorMessage(caught))
        if (!silent) setStatus('error')
      } finally {
        if (!nextController.signal.aborted) setIsRefreshing(false)
      }
    },
    [accessToken, api, enabled],
  )

  useEffect(() => {
    if (!enabled) return
    // Initial fetch is intentional here: the hook owns remote notification state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false)
    if (pollIntervalMs <= 0) return

    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void load(true)
    }, pollIntervalMs)

    return () => {
      clearInterval(timer)
      controller.current?.abort()
    }
  }, [enabled, load, pollIntervalMs])

  useEffect(
    () => () => {
      controller.current?.abort()
    },
    [],
  )

  const refresh = useCallback(() => load(true), [load])

  const markRead = useCallback(
    async (id: string) => {
      if (markingId) return
      const target = items.find((item) => item.id === id)
      if (!target || target.read_at) return

      const previous = { items, unseenCount, unreadCount }
      const now = new Date().toISOString()
      setMarkingId(id)
      setError(null)
      setItems((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, seen_at: item.seen_at ?? now, read_at: item.read_at ?? now }
            : item,
        ),
      )
      setUnreadCount((current) => Math.max(0, current - 1))
      setUnseenCount((current) => (target.seen_at ? current : Math.max(0, current - 1)))

      try {
        const result = await api.markRead(id, { accessToken })
        setItems((current) => current.map((item) => (item.id === id ? result.item : item)))
        setUnseenCount(result.unseen_count)
        setUnreadCount(result.unread_count)
      } catch (caught) {
        setItems(previous.items)
        setUnseenCount(previous.unseenCount)
        setUnreadCount(previous.unreadCount)
        setError(caught instanceof PlanetApiError ? caught.message : READ_ERROR)
      } finally {
        setMarkingId(null)
      }
    },
    [accessToken, api, items, markingId, unreadCount, unseenCount],
  )

  return {
    items,
    unseenCount,
    unreadCount,
    status,
    error,
    isRefreshing,
    markingId,
    refresh,
    markRead,
  }
}
