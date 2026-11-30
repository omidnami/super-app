import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ServiceSession } from '@superapp/auth'
import type { ConnectionTicket } from '@superapp/chat-contracts'
import { TicketAdapterError } from '@superapp/hub-client'
import { createHubRuntime, type HubRuntimeOptions } from './runtime'

const NOW = Date.parse('2026-11-28T12:00:00.000Z')
const session: ServiceSession = {
  accessToken: 'messaging_access_op_42',
  refreshToken: 'messaging_refresh_op_42',
  expiresAt: NOW + 900_000,
  service: 'messaging',
  context: {
    operatorId: 'op_42',
    projectId: 'prj_12',
    supportLevel: 'level_1',
    permissions: ['chat.read', 'chat.write'],
  },
}

function ticket(overrides: Partial<ConnectionTicket> = {}): ConnectionTicket {
  return {
    hub_url: 'wss://hub.planet.example',
    connection_token: 'short_lived_connection_ticket',
    expires_at: new Date(NOW + 5 * 60_000).toISOString(),
    project_id: 'prj_12',
    operator_id: 'op_42',
    support_level: 'level_1',
    allowed_sources: ['bale', 'chat'],
    ...overrides,
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function createRuntime(fetchMock: typeof fetch, options: Partial<HubRuntimeOptions> = {}) {
  return createHubRuntime({
    planetApiUrl: 'https://planet.example',
    fetch: fetchMock,
    now: () => NOW,
    isDevelopment: false,
    ...options,
  })
}

describe('PWA Hub runtime', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a Planet runtime and accepts a valid short-lived ticket without persistence', async () => {
    const localStorageSet = vi.spyOn(window.localStorage, 'setItem')
    const sessionStorageSet = vi.spyOn(window.sessionStorage, 'setItem')
    const expectedTicket = ticket()
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: expectedTicket }),
    )
    const runtime = createRuntime(fetchMock)

    expect(runtime.mode).toBe('planet')
    await expect(runtime.ticketAdapter.create(session)).resolves.toEqual(expectedTicket)
    expect(localStorageSet).not.toHaveBeenCalled()
    expect(sessionStorageSet).not.toHaveBeenCalled()
  })

  it('posts to the configured ticket endpoint with only bearer auth and no cookies or cache', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: ticket() }),
    )
    const runtime = createRuntime(fetchMock, {
      planetApiUrl: '  https://planet.example/root/  ',
    })

    await runtime.ticketAdapter.create(session)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [input, init] = fetchMock.mock.calls[0]!
    expect(String(input)).toBe('https://planet.example/root/api/v1/chat/connection-ticket')
    expect(init).toMatchObject({
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
    })
    expect(init?.body).toBeUndefined()
    const headers = new Headers(init?.headers)
    expect(headers.get('Authorization')).toBe(`Bearer ${session.accessToken}`)
    expect(headers.get('Accept')).toBe('application/json')
    expect(headers.has('Cookie')).toBe(false)
    expect([...headers.keys()].sort()).toEqual(['accept', 'authorization'])
  })

  it.each([
    ['null payload', null],
    ['array payload', []],
    ['failed envelope', { status: false, data: ticket() }],
    ['missing data', { status: true }],
    ['null ticket', { status: true, data: null }],
    ['array ticket', { status: true, data: [] }],
  ])('rejects a malformed envelope: %s', async (_label, payload) => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(payload))
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(TicketAdapterError)
  })

  it('rejects malformed JSON', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('{', { status: 200 }))
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/پاسخ Planet معتبر/)
  })

  it.each([
    ['missing token', { connection_token: undefined }],
    ['blank token', { connection_token: '   ' }],
    ['padded token', { connection_token: ' ticket ' }],
    ['invalid expiry', { expires_at: 'not-a-date' }],
    ['missing project', { project_id: undefined }],
    ['missing operator', { operator_id: undefined }],
    ['unknown support level', { support_level: 'level_4' }],
    ['empty sources', { allowed_sources: [] }],
    ['unknown source', { allowed_sources: ['bale', 'unknown'] }],
    ['duplicate sources', { allowed_sources: ['bale', 'bale'] }],
    ['non-array sources', { allowed_sources: 'bale' }],
    ['missing hub URL', { hub_url: undefined }],
  ])('rejects a malformed ticket: %s', async (_label, overrides) => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: { ...ticket(), ...overrides } }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(TicketAdapterError)
  })

  it('rejects a ticket that expires at or before the current time', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        status: true,
        data: ticket({ expires_at: new Date(NOW).toISOString() }),
      }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/منقضی/)
  })

  it('rejects a ticket with a long lifetime', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        status: true,
        data: ticket({ expires_at: new Date(NOW + 16 * 60_000).toISOString() }),
      }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/کوتاه‌عمر/)
  })

  it.each([
    ['project', { project_id: 'prj_other' }],
    ['operator', { operator_id: 'op_other' }],
  ])('rejects a ticket whose %s does not match the session', async (_label, overrides) => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: { ...ticket(), ...overrides } }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/نشست فعلی/)
  })

  it.each(['level_1', 'level_2', 'level_3'] as const)(
    'accepts the session-matching support level %s',
    async (supportLevel) => {
      const fetchMock = vi.fn<typeof fetch>(async () =>
        jsonResponse({ status: true, data: ticket({ support_level: supportLevel }) }),
      )
      const runtime = createRuntime(fetchMock)
      const scopedSession: ServiceSession = {
        ...session,
        context: { ...session.context, supportLevel },
      }

      await expect(runtime.ticketAdapter.create(scopedSession)).resolves.toMatchObject({
        support_level: supportLevel,
      })
    },
  )

  it('rejects a ticket that elevates the session support level', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: ticket({ support_level: 'level_3' }) }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/مطابقت ندارد/)
  })

  it('accepts all contract sources', async () => {
    const allowedSources: ConnectionTicket['allowed_sources'] = [
      'bale',
      'chat',
      'rubika',
      'telegram',
      'whatsapp',
      'instagram',
      'eitaa',
    ]
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: ticket({ allowed_sources: allowedSources }) }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).resolves.toMatchObject({
      allowed_sources: allowedSources,
    })
  })

  it.each([
    ['non-local HTTP in development', 'http://planet.example', true],
    ['local HTTP in production', 'http://localhost:3000', false],
    ['non-HTTPS protocol', 'ftp://planet.example', false],
    ['embedded credentials', 'https://user:password@planet.example', false],
    ['query string', 'https://planet.example?token=secret', false],
  ])('rejects an insecure Planet URL: %s', (_label, planetApiUrl, isDevelopment) => {
    expect(() =>
      createHubRuntime({ planetApiUrl, isDevelopment, fetch: vi.fn<typeof fetch>() }),
    ).toThrow(/HTTPS/)
  })

  it('rejects a malformed Planet URL', () => {
    expect(() => createHubRuntime({ planetApiUrl: 'not-a-url' })).toThrow(/معتبر/)
  })

  it.each([
    ['plain hub URL', 'https://hub.planet.example', false],
    ['non-local WS in development', 'ws://hub.planet.example', true],
    ['local WS in production', 'ws://localhost:3000', false],
    ['hub credentials', 'wss://user:password@hub.planet.example', false],
    ['non-HTTPS hub protocol', 'ftp://hub.planet.example', false],
  ])('rejects an insecure hub URL: %s', async (_label, hubUrl, isDevelopment) => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: ticket({ hub_url: hubUrl }) }),
    )
    const runtime = createRuntime(fetchMock, { isDevelopment })

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/WSS/)
  })

  it('allows HTTP Planet and WS Hub only on localhost during development', async () => {
    const expectedTicket = ticket({ hub_url: 'ws://localhost:3000' })
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ status: true, data: expectedTicket }),
    )
    const runtime = createRuntime(fetchMock, {
      planetApiUrl: 'http://localhost:4000',
      isDevelopment: true,
    })

    await expect(runtime.ticketAdapter.create(session)).resolves.toEqual(expectedTicket)
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'http://localhost:4000/api/v1/chat/connection-ticket',
    )
  })

  it('rejects Project Token Hub instead of accepting or retaining it', async () => {
    const localStorageSet = vi.spyOn(window.localStorage, 'setItem')
    const sessionStorageSet = vi.spyOn(window.sessionStorage, 'setItem')
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        status: true,
        data: { ...ticket(), project_token: 'hub_project_token_secret' },
      }),
    )
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toThrow(/Project Token Hub/)
    expect(localStorageSet).not.toHaveBeenCalled()
    expect(sessionStorageSet).not.toHaveBeenCalled()
  })

  it('surfaces an unsuccessful ticket response', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ status: false }, 503))
    const runtime = createRuntime(fetchMock)

    await expect(runtime.ticketAdapter.create(session)).rejects.toMatchObject({ status: 503 })
  })

  it.each([undefined, '', '   '])(
    'preserves the mock runtime when Planet URL is %j',
    async (planetApiUrl) => {
      const fetchMock = vi.fn<typeof fetch>()
      const runtime = createHubRuntime({ planetApiUrl, fetch: fetchMock })
      const mockSession = { ...session, accessToken: 'mock_messaging_access_op_42' }

      expect(runtime.mode).toBe('mock')
      const mockTicket = await runtime.ticketAdapter.create(mockSession)
      expect(mockTicket).toMatchObject({
        hub_url: 'wss://mock-hub.superapp.local',
        project_id: session.context.projectId,
        operator_id: session.context.operatorId,
      })
      expect(mockTicket.connection_token).toMatch(/^mock_ticket_/)
      await expect(
        runtime.transport.connect({
          url: mockTicket.hub_url,
          connectionToken: mockTicket.connection_token,
        }),
      ).resolves.toBeUndefined()
      runtime.transport.disconnect()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )
})
