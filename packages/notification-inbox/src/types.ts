import type { AdminNotificationApi } from '@superapp/api-client'
import type { AdminNotification } from '@superapp/chat-contracts'

export type AdminNotificationsStatus = 'loading' | 'ready' | 'error'

export interface UseAdminNotificationsOptions {
  api: AdminNotificationApi
  accessToken?: string
  enabled?: boolean
  /** Refresh while the surface is visible. Zero disables polling. */
  pollIntervalMs?: number
}

export interface UseAdminNotificationsResult {
  items: AdminNotification[]
  unseenCount: number
  unreadCount: number
  status: AdminNotificationsStatus
  error: string | null
  isRefreshing: boolean
  markingId: string | null
  refresh: () => Promise<void>
  markRead: (id: string) => Promise<void>
}
