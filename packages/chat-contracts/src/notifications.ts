import type { ISODateTime } from './common'

export type AdminNotificationPriority = 'normal' | 'important' | 'urgent'

/**
 * One admin notification as exposed by Planet's personal inbox.
 *
 * `seen_at` means the notification was displayed to the admin; `read_at`
 * means the admin explicitly opened/acknowledged it. The dashboard card
 * treats `read_at === null` as unread.
 */
export interface AdminNotification {
  id: string
  code: string
  title: string
  body: string
  priority: AdminNotificationPriority
  action_url: string | null
  created_at: ISODateTime
  seen_at: ISODateTime | null
  read_at: ISODateTime | null
}

export interface AdminNotificationInbox {
  items: AdminNotification[]
  unseen_count: number
  unread_count: number
}

export interface AdminNotificationSeenResult {
  marked_count: number
  unseen_count: number
}

export interface AdminNotificationReadResult {
  item: AdminNotification
  unseen_count: number
  unread_count: number
}
