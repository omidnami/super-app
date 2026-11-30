// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  Attachment,
  CanonicalMessage,
  Conversation,
  MessagePage,
  ShopDashboard,
  UploadAttachmentRequest,
} from '@superapp/chat-contracts'
import {
  PlanetApiError,
  createPlanetAccountingApi,
  createPlanetConversationApi,
  createPlanetMediaApi,
  createPlanetShopApi,
} from '@superapp/api-client'

const baseUrl = 'https://planet.example'
const timestamp = '2026-11-25T10:00:00.000Z'
const conversation: Conversation = {
  id: 'conv_1',
  project_id: 'prj_1',
  source: 'bale',
  robot_id: 'robot_1',
  chat_id: 'chat_1',
  customer: { id: 'user_1', display_name: 'Customer', initials: 'C' },
  support_level: 'level_1',
  status: 'open',
  assignee: null,
  last_message: 'Hello',
  last_message_at: timestamp,
  unread_count: 0,
  created_at: timestamp,
  updated_at: timestamp,
  deleted_at: null,
}
const attachment: Attachment = {
  id: 'att_1',
  provider: 'planet',
  type: 'photo',
  file_name: 'photo.png',
  mime_type: 'image/png',
  file_size: 128,
  duration: null,
  url: null,
  created_at: timestamp,
}
const message: CanonicalMessage = {
  id: 'msg_1',
  conversation_id: conversation.id,
  client_mutation_id: null,
  sender: 'client',
  sender_id: 'user_1',
  text: 'Hello',
  attachment: null,
  sent_at: timestamp,
  created_at: timestamp,
  updated_at: timestamp,
  deleted_at: null,
  delivery_status: 'sent',
}
const messagePage: MessagePage = {
  items: [message],
  next_cursor: null,
  has_more: false,
  conversation,
}
const dashboard: ShopDashboard = {
  today_sales: { amount: 1000, currency: 'IRR' },
  today_orders: 1,
  pending_orders: 0,
  low_stock_products: 0,
  updated_at: timestamp,
}
const uploadRequest: UploadAttachmentRequest = {
  kind: 'photo',
  file_name: 'photo.png',
  mime_type: 'image/png',
  file_size: 128,
}

function successResponse(data: unknown): Response {
  return new Response(JSON.stringify({ status: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('Planet URL policy', () => {
  const factories = [
    (url: string) => createPlanetConversationApi({ baseUrl: url }),
    (url: string) => createPlanetShopApi({ baseUrl: url }),
    (url: string) => createPlanetAccountingApi({ baseUrl: url }),
    (url: string) => createPlanetMediaApi({ baseUrl: url }),
  ]

  it.each([
    'http://planet.example',
    'ftp://planet.example',
    'https://user:password@planet.example',
    'https://@planet.example',
    'https://bad_host.example',
    'https://',
    'planet.example',
    'https://planet.example?token=secret',
  ])('rejects an insecure or invalid base URL: %s', (url) => {
    for (const createApi of factories) expect(() => createApi(url)).toThrow(TypeError)
  })

  it('allows loopback HTTP only through the explicit development option', () => {
    for (const url of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
      expect(() => createPlanetShopApi({ baseUrl: url })).toThrow(/HTTP/)
      expect(() => createPlanetShopApi({ baseUrl: url, allowLocalHttp: true })).not.toThrow()
    }
    expect(() =>
      createPlanetShopApi({ baseUrl: 'http://localhost.example', allowLocalHttp: true }),
    ).toThrow(/HTTP/)
  })

  it('validates transient media download URLs before exposing them', async () => {
    const media = createPlanetMediaApi({
      baseUrl,
      fetch: async () =>
        successResponse({ attachment, download_url: 'http://provider.example/file.png' }),
    })

    await expect(
      media.getAttachmentContent(attachment.id, { conversationId: conversation.id }),
    ).rejects.toBeInstanceOf(PlanetApiError)
  })
})

describe('Planet transport deadlines and retries', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  type TimeoutOperation = (fetchImpl: typeof fetch, timeoutMs: number) => Promise<unknown>
  const timeoutOperations: Array<[string, TimeoutOperation]> = [
    [
      'chat reads',
      (fetchImpl, timeoutMs) =>
        createPlanetConversationApi({
          baseUrl,
          fetch: fetchImpl,
          requestTimeoutMs: timeoutMs,
        }).list(),
    ],
    [
      'business reads',
      (fetchImpl, timeoutMs) =>
        createPlanetShopApi({ baseUrl, fetch: fetchImpl, requestTimeoutMs: timeoutMs }).dashboard(),
    ],
    [
      'accounting reads',
      (fetchImpl, timeoutMs) =>
        createPlanetAccountingApi({
          baseUrl,
          fetch: fetchImpl,
          requestTimeoutMs: timeoutMs,
        }).dashboard(),
    ],
    [
      'media reads',
      (fetchImpl, timeoutMs) =>
        createPlanetMediaApi({
          baseUrl,
          fetch: fetchImpl,
          requestTimeoutMs: timeoutMs,
        }).getAttachment(attachment.id, { conversationId: conversation.id }),
    ],
    [
      'uploads',
      (fetchImpl, timeoutMs) =>
        createPlanetMediaApi({
          baseUrl,
          fetch: fetchImpl,
          requestTimeoutMs: timeoutMs,
        }).uploadAttachment(uploadRequest, { conversationId: conversation.id }),
    ],
    [
      'downloads',
      (fetchImpl, timeoutMs) =>
        createPlanetMediaApi({
          baseUrl,
          fetch: fetchImpl,
          requestTimeoutMs: timeoutMs,
        }).getAttachmentContent(attachment.id, { conversationId: conversation.id }),
    ],
  ]

  it.each(timeoutOperations)('enforces the request deadline for %s', async (_name, operation) => {
    const signals: AbortSignal[] = []
    const fetchImpl = vi.fn<typeof fetch>((_input, init) => {
      signals.push(init!.signal!)
      return new Promise<Response>(() => undefined)
    })
    const pending = operation(fetchImpl, 1000)
    const rejection = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' })

    await vi.advanceTimersByTimeAsync(1000)

    await rejection
    expect(signals).toHaveLength(1)
    expect(signals[0]?.aborted).toBe(true)
  })

  it('keeps the deadline active while reading a response body', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      Object.defineProperty(new Response(null, { status: 200 }), 'json', {
        value: () => new Promise(() => undefined),
      }),
    )
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl, requestTimeoutMs: 500 })
    const pending = api.dashboard()
    const rejection = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' })

    await vi.advanceTimersByTimeAsync(500)

    await rejection
    expect(fetchImpl).toHaveBeenCalledOnce()
  })

  it('propagates caller abort even when the fetch implementation ignores its signal', async () => {
    const controller = new AbortController()
    let requestSignal: AbortSignal | undefined
    const fetchImpl = vi.fn<typeof fetch>((_input, init) => {
      requestSignal = init?.signal ?? undefined
      return new Promise<Response>(() => undefined)
    })
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl, requestTimeoutMs: 1000 })
    const pending = api.dashboard({ signal: controller.signal })
    const rejection = expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(0)

    controller.abort()

    await rejection
    expect(requestSignal).toBeInstanceOf(AbortSignal)
    expect(requestSignal).not.toBe(controller.signal)
    expect(requestSignal?.aborted).toBe(true)
  })

  it('retries GET 429 and 503 responses and honors Retry-After', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '2' } }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(successResponse(dashboard))
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl, requestTimeoutMs: 1000 })
    const pending = api.dashboard()
    await vi.advanceTimersByTimeAsync(0)

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1999)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(199)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(201)

    expect(fetchImpl).toHaveBeenCalledTimes(3)
    await expect(pending).resolves.toEqual(dashboard)
    for (const [, init] of fetchImpl.mock.calls) {
      expect(init?.method).toBe('GET')
      expect(init?.cache).toBe('no-store')
    }
  })

  it('uses bounded exponential backoff with jitter when Retry-After is absent', async () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(1)
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(successResponse(dashboard))
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl })
    const pending = api.dashboard()
    await vi.advanceTimersByTimeAsync(0)

    await vi.advanceTimersByTimeAsync(99)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(599)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)

    await expect(pending).resolves.toEqual(dashboard)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('stops after two retries and preserves the final HTTP error', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }))
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl })
    const pending = api.dashboard()
    const rejection = expect(pending).rejects.toMatchObject({
      name: 'PlanetApiError',
      status: 503,
    })

    await vi.advanceTimersByTimeAsync(1000)

    await rejection
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('never automatically retries conversation mutations or media uploads', async () => {
    const chatFetch = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }))
    const chat = createPlanetConversationApi({ baseUrl, fetch: chatFetch })
    await expect(chat.assign!(conversation.id, { operator_id: 'op_1' })).rejects.toMatchObject({
      status: 503,
    })
    expect(chatFetch).toHaveBeenCalledOnce()

    const mediaFetch = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }))
    const media = createPlanetMediaApi({ baseUrl, fetch: mediaFetch })
    await expect(
      media.uploadAttachment(uploadRequest, { conversationId: conversation.id }),
    ).rejects.toMatchObject({ status: 503 })
    expect(mediaFetch).toHaveBeenCalledOnce()
  })

  it('honors caller abort during retry backoff without another fetch', async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }))
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl })
    const pending = api.dashboard({ signal: controller.signal })
    const rejection = expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledOnce()

    controller.abort()
    await rejection
    await vi.advanceTimersByTimeAsync(30_000)

    expect(fetchImpl).toHaveBeenCalledOnce()
  })

  it('dispatches optional auth errors from options or context without retrying', async () => {
    const optionAuthError = vi.fn()
    const contextAuthError = vi.fn()
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
    const api = createPlanetShopApi({ baseUrl, fetch: fetchImpl, onAuthError: optionAuthError })

    await expect(api.dashboard()).rejects.toMatchObject({ status: 401 })
    await expect(api.dashboard({ onAuthError: contextAuthError })).rejects.toMatchObject({
      status: 403,
    })

    expect(optionAuthError).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }))
    expect(contextAuthError).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }))
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })
})

describe('Planet message page validation', () => {
  it('returns a valid message page with timestamps and attachments', async () => {
    const page: MessagePage = {
      ...messagePage,
      items: [{ ...message, attachment }],
    }
    const api = createPlanetConversationApi({
      baseUrl,
      fetch: async () => successResponse(page),
    })

    await expect(api.listMessages(conversation.id)).resolves.toEqual(page)
  })

  it.each([
    ['non-array items', { ...messagePage, items: {} }],
    ['missing message field', { ...messagePage, items: [{ ...message, text: undefined }] }],
    [
      'missing attachment field',
      { ...messagePage, items: [{ ...message, attachment: undefined }] },
    ],
    ['invalid sent timestamp', { ...messagePage, items: [{ ...message, sent_at: 'invalid' }] }],
    [
      'invalid created timestamp',
      { ...messagePage, items: [{ ...message, created_at: 'invalid' }] },
    ],
    [
      'invalid updated timestamp',
      { ...messagePage, items: [{ ...message, updated_at: 'invalid' }] },
    ],
    [
      'invalid deleted timestamp',
      { ...messagePage, items: [{ ...message, deleted_at: 'invalid' }] },
    ],
    [
      'invalid attachment timestamp',
      {
        ...messagePage,
        items: [{ ...message, attachment: { ...attachment, created_at: 'invalid' } }],
      },
    ],
    [
      'incomplete attachment',
      {
        ...messagePage,
        items: [{ ...message, attachment: { ...attachment, file_name: undefined } }],
      },
    ],
    ['missing conversation', { ...messagePage, conversation: undefined }],
    [
      'mismatched conversation',
      { ...messagePage, conversation: { ...conversation, id: 'conv_other' } },
    ],
    [
      'mismatched message scope',
      { ...messagePage, items: [{ ...message, conversation_id: 'conv_other' }] },
    ],
  ])('rejects a malformed message page with %s', async (_name, page) => {
    const api = createPlanetConversationApi({
      baseUrl,
      fetch: async () => successResponse(page),
    })

    await expect(api.listMessages(conversation.id)).rejects.toMatchObject({
      name: 'PlanetApiError',
      status: 200,
    })
  })
})
