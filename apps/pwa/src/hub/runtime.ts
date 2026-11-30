import type { ServiceSession } from '@superapp/auth'
import type { ChatSource, ConnectionTicket, SupportLevel } from '@superapp/chat-contracts'
import {
  createMockHubTransport,
  createMockTicketAdapter,
  createSocketIoHubTransport,
  TicketAdapterError,
} from '@superapp/hub-client'
import type { HubTransport, TicketAdapter } from '@superapp/hub-client'

export type HubRuntimeMode = 'mock' | 'planet'

export interface HubRuntime {
  mode: HubRuntimeMode
  ticketAdapter: TicketAdapter
  transport: HubTransport
}

export interface HubRuntimeOptions {
  planetApiUrl?: string
  fetch?: typeof fetch
  now?: () => number
  isDevelopment?: boolean
}

export interface PlanetTicketAdapterOptions {
  baseUrl: string
  fetch?: typeof fetch
  now?: () => number
  isDevelopment?: boolean
}

const CONNECTION_TICKET_PATH = '/api/v1/chat/connection-ticket'
const TICKET_TIMEOUT_MS = 10000
const MAX_TICKET_LIFETIME_MS = 15 * 60 * 1000
const SUPPORT_LEVELS: ReadonlySet<string> = new Set(['level_1', 'level_2', 'level_3'])
const CHAT_SOURCES: ReadonlySet<string> = new Set([
  'bale',
  'chat',
  'rubika',
  'telegram',
  'whatsapp',
  'instagram',
  'eitaa',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function invalidTicket(message = 'Ticket اتصال معتبر نیست.'): TicketAdapterError {
  return new TicketAdapterError(message, 200)
}

function throwIfAborted(signal?: AbortSignal) {
  if (!signal?.aborted) return
  if (signal.reason !== undefined) throw signal.reason
  const error = new Error('The operation was aborted.')
  error.name = 'AbortError'
  throw error
}

function validatePlanetApiUrl(baseUrl: string, isDevelopment: boolean): string {
  let url: URL
  try {
    url = new URL(baseUrl)
  } catch {
    throw new Error('آدرس Planet API معتبر نیست.')
  }

  const isLocalDevelopment =
    isDevelopment && url.protocol === 'http:' && url.hostname.toLowerCase() === 'localhost'
  if (
    (url.protocol !== 'https:' && !isLocalDevelopment) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('آدرس Planet API باید HTTPS باشد؛ HTTP فقط در توسعه روی localhost مجاز است.')
  }

  return `${url.toString().replace(/\/+$/, '')}${CONNECTION_TICKET_PATH}`
}

function validateHubUrl(value: unknown, isDevelopment: boolean): string {
  if (typeof value !== 'string' || value.trim() === '') throw invalidTicket()

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw invalidTicket('آدرس Hub در Ticket معتبر نیست.')
  }

  const isLocalDevelopment =
    isDevelopment && url.protocol === 'ws:' && url.hostname.toLowerCase() === 'localhost'
  if ((url.protocol !== 'wss:' && !isLocalDevelopment) || url.username || url.password) {
    throw invalidTicket('آدرس Hub باید WSS باشد؛ WS فقط در توسعه روی localhost مجاز است.')
  }

  return value
}

function validateTicket(
  value: unknown,
  session: ServiceSession,
  now: number,
  isDevelopment: boolean,
): ConnectionTicket {
  if (!isRecord(value)) throw invalidTicket()
  if ('project_token' in value || 'projectToken' in value) {
    throw invalidTicket('Project Token Hub در Ticket مجاز نیست.')
  }

  const { hub_url, connection_token, expires_at, project_id, operator_id } = value
  if (
    typeof project_id !== 'string' ||
    project_id.trim() === '' ||
    project_id !== session.context.projectId ||
    typeof operator_id !== 'string' ||
    operator_id.trim() === '' ||
    operator_id !== session.context.operatorId
  ) {
    throw invalidTicket('Ticket اتصال به نشست فعلی تعلق ندارد.')
  }

  if (
    typeof connection_token !== 'string' ||
    connection_token.trim() === '' ||
    connection_token !== connection_token.trim()
  ) {
    throw invalidTicket('Token اتصال معتبر نیست.')
  }

  const expiresAt = typeof expires_at === 'string' ? Date.parse(expires_at) : Number.NaN
  if (!Number.isFinite(expiresAt) || expiresAt <= now) {
    throw invalidTicket('Ticket اتصال منقضی شده است.')
  }
  if (expiresAt - now > MAX_TICKET_LIFETIME_MS) {
    throw invalidTicket('Ticket اتصال باید کوتاه‌عمر باشد.')
  }

  if (
    typeof value.support_level !== 'string' ||
    !SUPPORT_LEVELS.has(value.support_level) ||
    value.support_level !== session.context.supportLevel
  ) {
    throw invalidTicket('سطح پشتیبانی Ticket با نشست فعلی مطابقت ندارد.')
  }
  if (
    !Array.isArray(value.allowed_sources) ||
    value.allowed_sources.length === 0 ||
    !value.allowed_sources.every(
      (source): source is ChatSource => typeof source === 'string' && CHAT_SOURCES.has(source),
    ) ||
    new Set(value.allowed_sources).size !== value.allowed_sources.length
  ) {
    throw invalidTicket('Sources مجاز Ticket معتبر نیستند.')
  }

  return {
    hub_url: validateHubUrl(hub_url, isDevelopment),
    connection_token,
    expires_at: expires_at as string,
    project_id,
    operator_id,
    support_level: value.support_level as SupportLevel,
    allowed_sources: [...value.allowed_sources],
  }
}

export function createPlanetTicketAdapter({
  baseUrl,
  fetch: fetchImpl = globalThis.fetch,
  now = Date.now,
  isDevelopment = import.meta.env.DEV,
}: PlanetTicketAdapterOptions): TicketAdapter {
  const ticketUrl = validatePlanetApiUrl(baseUrl.trim(), isDevelopment)

  return {
    async create(session: ServiceSession, signal?: AbortSignal): Promise<ConnectionTicket> {
      throwIfAborted(signal)
      if (session.service !== 'messaging' || session.accessToken.trim() === '') {
        throw new TicketAdapterError('نشست سرویس پیام‌رسان معتبر نیست.', 401)
      }
      if (!Number.isFinite(session.expiresAt) || session.expiresAt <= now()) {
        throw new TicketAdapterError('نشست سرویس پیام‌رسان منقضی شده است.', 401)
      }

      const controller = new AbortController()
      let timeout: number | null = null
      let rejectAbort!: (reason?: unknown) => void
      const onAbort = () => {
        controller.abort(signal?.reason)
        rejectAbort(controller.signal.reason)
      }
      const aborted = new Promise<never>((_resolve, reject) => {
        rejectAbort = reject
        if (signal?.aborted) onAbort()
        else signal?.addEventListener('abort', onAbort, { once: true })
      })
      const removeParentAbort = () => {
        signal?.removeEventListener('abort', onAbort)
      }
      const timedOut = new Promise<never>((_resolve, reject) => {
        timeout = window.setTimeout(() => {
          reject(new TicketAdapterError('دریافت Ticket از Planet زمان‌گیر شد.', 408))
          controller.abort()
        }, TICKET_TIMEOUT_MS)
      })
      const headers = new Headers({
        Accept: 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
      })
      const request = (async () => {
        const response = await fetchImpl(ticketUrl, {
          method: 'POST',
          headers,
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new TicketAdapterError('دریافت Ticket از Planet ناموفق بود.', response.status)
        }

        let payload: unknown
        try {
          payload = await response.json()
        } catch {
          if (controller.signal.aborted) throw controller.signal.reason
          throw invalidTicket('پاسخ Planet معتبر نیست.')
        }
        if (!isRecord(payload) || payload.status !== true || !('data' in payload)) {
          throw invalidTicket('پاسخ Planet معتبر نیست.')
        }

        return validateTicket(payload.data, session, now(), isDevelopment)
      })()

      try {
        return await Promise.race([request, aborted, timedOut])
      } finally {
        if (timeout !== null) window.clearTimeout(timeout)
        removeParentAbort()
      }
    },
  }
}

export function createHubRuntime({
  planetApiUrl = import.meta.env.VITE_PLANET_API_URL,
  fetch: fetchImpl,
  now,
  isDevelopment = import.meta.env.DEV,
}: HubRuntimeOptions = {}): HubRuntime {
  const configuredUrl = planetApiUrl?.trim()
  if (!configuredUrl) {
    return {
      mode: 'mock',
      ticketAdapter: createMockTicketAdapter(),
      transport: createMockHubTransport().transport,
    }
  }

  return {
    mode: 'planet',
    ticketAdapter: createPlanetTicketAdapter({
      baseUrl: configuredUrl,
      fetch: fetchImpl,
      now,
      isDevelopment,
    }),
    transport: createSocketIoHubTransport(),
  }
}
