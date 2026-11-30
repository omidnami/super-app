export class PlanetApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'PlanetApiError'
  }
}

export interface PlanetRequestContext {
  accessToken?: string
  signal?: AbortSignal
  onAuthError?: (error: PlanetApiError) => void
}

export interface PlanetUrlOptions {
  /** Allow HTTP only for loopback hosts in an explicitly local development setup. */
  allowLocalHttp?: boolean
}

export interface PlanetTransportOptions extends PlanetUrlOptions {
  requestTimeoutMs?: number
  onAuthError?: (error: PlanetApiError) => void
}

const DEFAULT_REQUEST_TIMEOUT_MS = 30_000
const MAX_RETRIES = 2
const BASE_RETRY_DELAY_MS = 200
const MAX_BACKOFF_MS = 2_000
const MAX_RETRY_DELAY_MS = 30_000
const RETRYABLE_STATUSES = new Set([429, 503])

function invalidUrl(message = 'نشانی Planet معتبر نیست.') {
  return new TypeError(message)
}

function isLoopbackHost(hostname: string) {
  const normalized = hostname.toLowerCase().replace(/\.$/, '')
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '[::1]'
}

function isValidHostname(hostname: string) {
  if (!hostname) return false
  if (hostname.startsWith('[')) return hostname.endsWith(']')
  const normalized = hostname.replace(/\.$/, '')
  if (!normalized || normalized.length > 253) return false
  return normalized
    .split('.')
    .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}

function hasControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code <= 0x20 || code === 0x7f
  })
}

/** Parse and validate every Planet base or media URL through the same policy. */
export function parsePlanetUrl(value: string, options: PlanetUrlOptions = {}): URL {
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed) || trimmed.includes('\\') || hasControlCharacter(trimmed)) {
    throw invalidUrl('نشانی Planet باید با HTTPS و میزبان معتبر مشخص شود.')
  }

  const suppliedAuthority = trimmed.match(/^https?:\/\/([^/?#]*)/i)?.[1] || ''
  if (suppliedAuthority.includes('@')) {
    throw invalidUrl('نشانی Planet نباید شامل اطلاعات کاربر باشد.')
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw invalidUrl()
  }

  const authority = url.href.slice(url.protocol.length + 2).split(/[/?#]/, 1)[0] || ''
  if (authority.includes('@') || url.username || url.password) {
    throw invalidUrl('نشانی Planet نباید شامل اطلاعات کاربر باشد.')
  }
  if (!isValidHostname(url.hostname)) throw invalidUrl('میزبان نشانی Planet معتبر نیست.')

  if (url.protocol === 'http:') {
    if (!options.allowLocalHttp || !isLoopbackHost(url.hostname)) {
      throw invalidUrl('HTTP فقط برای توسعهٔ محلی و با گزینهٔ صریح مجاز است.')
    }
  } else if (url.protocol !== 'https:') {
    throw invalidUrl('فقط پروتکل HTTPS برای نشانی Planet مجاز است.')
  }

  return url
}

export function normalizePlanetBaseUrl(value: string, options: PlanetUrlOptions = {}): string {
  const url = parsePlanetUrl(value, options)
  if (url.search || url.hash) {
    throw invalidUrl('نشانی پایهٔ Planet نباید شامل Query یا Fragment باشد.')
  }
  return url.href.replace(/\/+$/, '')
}

export function validatePlanetMediaUrl(value: string, options: PlanetUrlOptions = {}): string {
  return parsePlanetUrl(value, options).href
}

export function normalizeRequestTimeout(value: number | undefined): number {
  const timeout = value ?? DEFAULT_REQUEST_TIMEOUT_MS
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2_147_483_647) {
    throw new TypeError('مهلت درخواست Planet باید عددی مثبت و معتبر باشد.')
  }
  return timeout
}

export function createAbortError(): Error {
  if (typeof DOMException !== 'undefined')
    return new DOMException('The operation was aborted.', 'AbortError')
  const error = new Error('The operation was aborted.')
  error.name = 'AbortError'
  return error
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return
  if (signal.reason !== undefined) throw signal.reason
  throw createAbortError()
}

function createTimeoutError(): Error {
  if (typeof DOMException !== 'undefined')
    return new DOMException('Planet request timed out.', 'TimeoutError')
  const error = new Error('Planet request timed out.')
  error.name = 'TimeoutError'
  return error
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason !== undefined ? signal.reason : createAbortError()
}

async function withRequestDeadline<T>(
  signal: AbortSignal | undefined,
  timeoutMs: number,
  operation: (requestSignal: AbortSignal) => Promise<T>,
): Promise<T> {
  throwIfAborted(signal)
  const controller = new AbortController()
  let rejectForAbort!: (reason: unknown) => void
  const aborted = new Promise<never>((_resolve, reject) => {
    rejectForAbort = reject
  })
  const abort = (reason: unknown) => {
    if (!controller.signal.aborted) controller.abort(reason)
    rejectForAbort(reason)
  }
  const onCallerAbort = () => abort(abortReason(signal!))
  signal?.addEventListener('abort', onCallerAbort, { once: true })
  const timeout = setTimeout(() => abort(createTimeoutError()), timeoutMs)

  try {
    return await Promise.race([operation(controller.signal), aborted])
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', onCallerAbort)
  }
}

function retryAfterMilliseconds(response: Response): number | null {
  const header = response.headers.get('Retry-After')?.trim()
  if (!header) return null
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
  if (!Number.isFinite(delay) || delay < 0) return null
  return Math.min(delay, MAX_RETRY_DELAY_MS)
}

function retryDelay(response: Response | null, retryIndex: number): number {
  const retryAfter = response ? retryAfterMilliseconds(response) : null
  if (retryAfter !== null) return retryAfter
  const exponential = Math.min(BASE_RETRY_DELAY_MS * 2 ** retryIndex, MAX_BACKOFF_MS)
  return Math.min(Math.round(exponential * (0.5 + Math.random())), MAX_RETRY_DELAY_MS)
}

function waitForRetry(delayMs: number, signal?: AbortSignal): Promise<void> {
  throwIfAborted(signal)
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', onAbort)
      reject(abortReason(signal!))
    }
    const timeout = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, delayMs)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function isRetryableNetworkError(error: unknown): boolean {
  return error instanceof TypeError
}

type AttemptResult<T> = { kind: 'value'; value: T } | { kind: 'retry'; delayMs: number }

interface PlanetFetchOptions<T> {
  fetchImpl: typeof fetch
  context?: PlanetRequestContext
  timeoutMs: number
  onAuthError?: (error: PlanetApiError) => void
  errorMessage: string
  consumeResponse: (response: Response, signal: AbortSignal) => Promise<T>
}

/** Execute one logical request, including its response body, with a bounded deadline. */
export async function fetchWithPlanetTransport<T>(
  url: URL,
  init: RequestInit,
  options: PlanetFetchOptions<T>,
): Promise<T> {
  const { fetchImpl, context, timeoutMs, errorMessage, consumeResponse } = options
  const signal = context?.signal
  const method = (init.method || 'GET').toUpperCase()
  const retryable = method === 'GET'
  throwIfAborted(signal)

  for (let attempt = 0; ; attempt += 1) {
    const result = await withRequestDeadline(
      signal,
      timeoutMs,
      async (requestSignal): Promise<AttemptResult<T>> => {
        let response: Response
        try {
          response = await fetchImpl(url, { ...init, signal: requestSignal, cache: 'no-store' })
        } catch (error) {
          throwIfAborted(signal)
          if (requestSignal.aborted) throw requestSignal.reason ?? createTimeoutError()
          if (error instanceof Error && error.name === 'AbortError') throw error
          if (retryable && isRetryableNetworkError(error) && attempt < MAX_RETRIES) {
            return { kind: 'retry', delayMs: retryDelay(null, attempt) }
          }
          throw error
        }

        throwIfAborted(signal)
        if (!response.ok) {
          const error = new PlanetApiError(errorMessage, response.status)
          if (response.status === 401 || response.status === 403) {
            const onAuthError = context?.onAuthError || options.onAuthError
            onAuthError?.(error)
          }
          if (retryable && RETRYABLE_STATUSES.has(response.status) && attempt < MAX_RETRIES) {
            void Promise.resolve()
              .then(() => response.body?.cancel())
              .catch(() => undefined)
            return { kind: 'retry', delayMs: retryDelay(response, attempt) }
          }
          throw error
        }

        return { kind: 'value', value: await consumeResponse(response, requestSignal) }
      },
    )

    if (result.kind === 'value') return result.value
    await waitForRetry(result.delayMs, signal)
  }
}
