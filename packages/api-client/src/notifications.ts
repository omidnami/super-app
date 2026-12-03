import type {
  AdminNotification,
  AdminNotificationInbox,
  AdminNotificationPriority,
  AdminNotificationReadResult,
  AdminNotificationSeenResult,
} from '@superapp/chat-contracts'
import notificationSeeds from '../mocks/fixtures/admin-notifications.json'
import { PlanetApiError } from './media'
import {
  fetchWithPlanetTransport,
  normalizePlanetBaseUrl,
  normalizeRequestTimeout,
  throwIfAborted,
  type PlanetRequestContext,
  type PlanetTransportOptions,
} from './transport'

export type AdminNotificationRequestContext = PlanetRequestContext

export interface AdminNotificationApi {
  recent(context?: AdminNotificationRequestContext): Promise<AdminNotificationInbox>
  markSeen(
    ids: string[],
    context?: AdminNotificationRequestContext,
  ): Promise<AdminNotificationSeenResult>
  markRead(
    id: string,
    context?: AdminNotificationRequestContext,
  ): Promise<AdminNotificationReadResult>
}

export interface PlanetAdminNotificationApiOptions extends PlanetTransportOptions {
  baseUrl: string
  getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>
  fetch?: typeof fetch
}

interface NotificationSeed {
  id: string
  code: string
  title: string
  body: string
  priority: AdminNotificationPriority
  action_url: string | null
  minutes_ago: number
  seen: boolean
  read: boolean
}

const seeds = notificationSeeds as NotificationSeed[]
const PRIORITIES: AdminNotificationPriority[] = ['normal', 'important', 'urgent']

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0
  )
}

function isDateTime(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isNullableDateTime(value: unknown): value is string | null {
  return value === null || isDateTime(value)
}

function isNotification(value: unknown): value is AdminNotification {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.code === 'string' &&
    typeof value.title === 'string' &&
    typeof value.body === 'string' &&
    PRIORITIES.includes(value.priority as AdminNotificationPriority) &&
    (value.action_url === null || typeof value.action_url === 'string') &&
    isDateTime(value.created_at) &&
    isNullableDateTime(value.seen_at) &&
    isNullableDateTime(value.read_at)
  )
}

function isInbox(value: unknown): value is AdminNotificationInbox {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isNotification) &&
    isCount(value.unseen_count) &&
    isCount(value.unread_count)
  )
}

function isSeenResult(value: unknown): value is AdminNotificationSeenResult {
  return isRecord(value) && isCount(value.marked_count) && isCount(value.unseen_count)
}

function isReadResult(value: unknown): value is AdminNotificationReadResult {
  return (
    isRecord(value) &&
    isNotification(value.item) &&
    isCount(value.unseen_count) &&
    isCount(value.unread_count)
  )
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function toNotification(seed: NotificationSeed, now: number): AdminNotification {
  const createdAt = new Date(now - seed.minutes_ago * 60_000).toISOString()
  return {
    id: seed.id,
    code: seed.code,
    title: seed.title,
    body: seed.body,
    priority: seed.priority,
    action_url: seed.action_url,
    created_at: createdAt,
    seen_at: seed.seen ? createdAt : null,
    read_at: seed.read ? createdAt : null,
  }
}

function counts(items: AdminNotification[]) {
  return {
    unseen_count: items.filter((item) => item.seen_at === null).length,
    unread_count: items.filter((item) => item.read_at === null).length,
  }
}

function isAbortError(error: unknown) {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  )
}

function invalidPayload(status: number): PlanetApiError {
  return new PlanetApiError('پاسخ Planet معتبر نیست.', status)
}

function invalidData(status: number): PlanetApiError {
  return new PlanetApiError('داده اعلان‌های مدیر معتبر نیست.', status)
}

function unwrapEnvelope(payload: unknown): unknown {
  if (isRecord(payload) && payload.status === true && 'data' in payload) return payload.data
  return payload
}

export function createMockAdminNotificationApi(
  options: { now?: () => number } = {},
): AdminNotificationApi {
  const now = options.now ?? Date.now
  const generatedAt = now()
  let items = clone(seeds)
    .map((seed) => toNotification(seed, generatedAt))
    .sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at))

  return {
    async recent(context) {
      throwIfAborted(context?.signal)
      const currentCounts = counts(items)
      return {
        items: clone(items.slice(0, 8)),
        ...currentCounts,
      }
    },
    async markSeen(ids, context) {
      throwIfAborted(context?.signal)
      const selected = new Set(ids)
      const seenAt = new Date(now()).toISOString()
      let markedCount = 0
      items = items.map((item) => {
        if (!selected.has(item.id) || item.seen_at !== null) return item
        markedCount += 1
        return { ...item, seen_at: seenAt }
      })
      return { marked_count: markedCount, unseen_count: counts(items).unseen_count }
    },
    async markRead(id, context) {
      throwIfAborted(context?.signal)
      const readAt = new Date(now()).toISOString()
      let updated: AdminNotification | null = null
      items = items.map((item) => {
        if (item.id !== id) return item
        updated = {
          ...item,
          seen_at: item.seen_at ?? readAt,
          read_at: item.read_at ?? readAt,
        }
        return updated
      })
      if (!updated) throw new PlanetApiError('اعلان موردنظر پیدا نشد.', 404)
      return {
        item: clone(updated),
        ...counts(items),
      }
    },
  }
}

export function createPlanetAdminNotificationApi({
  baseUrl,
  getAccessToken,
  fetch: fetchImpl = globalThis.fetch,
  requestTimeoutMs,
  allowLocalHttp,
  onAuthError,
}: PlanetAdminNotificationApiOptions): AdminNotificationApi {
  const root = normalizePlanetBaseUrl(baseUrl, { allowLocalHttp })
  const timeoutMs = normalizeRequestTimeout(requestTimeoutMs)

  async function request<T>(
    path: string,
    method: 'GET' | 'PATCH',
    body: object | undefined,
    context: AdminNotificationRequestContext,
    validate: (value: unknown) => value is T,
    errorMessage: string,
  ): Promise<T> {
    throwIfAborted(context.signal)
    const url = new URL(`${root}${path}`)
    const accessToken = context.accessToken || (await getAccessToken?.())
    throwIfAborted(context.signal)
    const headers = new Headers({
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    })
    if (body) headers.set('Content-Type', 'application/json')
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    return fetchWithPlanetTransport(
      url,
      {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      },
      {
        fetchImpl,
        context,
        timeoutMs,
        onAuthError,
        errorMessage,
        consumeResponse: async (response, signal) => {
          let payload: unknown
          try {
            payload = await response.json()
          } catch (error) {
            throwIfAborted(signal)
            if (isAbortError(error)) throw error
            throw invalidPayload(response.status)
          }
          throwIfAborted(signal)
          const data = unwrapEnvelope(payload)
          if (!validate(data)) throw invalidData(response.status)
          return data
        },
      },
    )
  }

  return {
    recent(context = {}) {
      return request(
        '/api/v1/account/notifications/recent',
        'GET',
        undefined,
        context,
        isInbox,
        'دریافت اعلان‌های مدیر ناموفق بود.',
      )
    },
    markSeen(ids, context = {}) {
      return request(
        '/api/v1/account/notifications/seen',
        'PATCH',
        { ids },
        context,
        isSeenResult,
        'ثبت وضعیت مشاهده اعلان‌ها ناموفق بود.',
      )
    },
    markRead(id, context = {}) {
      return request(
        `/api/v1/account/notifications/${encodeURIComponent(id)}/read`,
        'PATCH',
        undefined,
        context,
        isReadResult,
        'ثبت وضعیت خواندن اعلان ناموفق بود.',
      )
    },
  }
}

export function createConfiguredAdminNotificationApi(
  baseUrl?: string,
  options: PlanetTransportOptions = {},
): AdminNotificationApi {
  const normalizedBaseUrl = baseUrl?.trim()
  return normalizedBaseUrl
    ? createPlanetAdminNotificationApi({ baseUrl: normalizedBaseUrl, ...options })
    : createMockAdminNotificationApi()
}
