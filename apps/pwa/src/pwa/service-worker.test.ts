import { describe, expect, it, vi } from 'vitest'
import serviceWorkerSource from '../../public/sw.js?raw'

const ORIGIN = 'https://app.example'
const CACHE_NAME = 'superapp-static-v1'
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
]

type WorkerEvent = {
  request?: Request
  waitUntil: (promise: Promise<unknown>) => void
  respondWith: (promise: Promise<Response>) => void
}

type WorkerListener = (event: WorkerEvent) => void

type RequestOptions = {
  method?: string
  mode?: RequestMode
  headers?: HeadersInit
  cache?: RequestCache
}

type BypassCase = {
  name: string
  url: string
  method?: string
  headers?: Record<string, string>
  cache?: RequestCache
  responseHeaders?: Record<string, string>
  responseStatus?: number
}

function requestKey(input: RequestInfo | URL): string {
  if (typeof input === 'string') return new URL(input, ORIGIN).href
  if (input instanceof URL) return input.href
  return input.url
}

function createRequest(path: string, options: RequestOptions = {}): Request {
  return {
    url: new URL(path, ORIGIN).href,
    method: options.method || 'GET',
    mode: options.mode || 'cors',
    cache: options.cache || 'default',
    headers: new Headers(options.headers),
  } as Request
}

class MockCache {
  readonly entries = new Map<string, Response>()

  async match(input: RequestInfo | URL): Promise<Response | undefined> {
    return this.entries.get(requestKey(input))?.clone()
  }

  async put(input: RequestInfo | URL, response: Response): Promise<void> {
    this.entries.set(requestKey(input), response.clone())
  }
}

function createHarness() {
  const listeners = new Map<string, WorkerListener>()
  const cacheStorage = new Map<string, MockCache>()
  const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const path = new URL(requestKey(input)).pathname
    return new Response(`network:${path}`, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  })
  const caches = {
    open: vi.fn(async (name: string) => {
      let cache = cacheStorage.get(name)
      if (!cache) {
        cache = new MockCache()
        cacheStorage.set(name, cache)
      }
      return cache
    }),
    keys: vi.fn(async () => [...cacheStorage.keys()]),
    delete: vi.fn(async (name: string) => cacheStorage.delete(name)),
    match: vi.fn(async (input: RequestInfo | URL) => {
      for (const cache of cacheStorage.values()) {
        const response = await cache.match(input)
        if (response) return response
      }
      return undefined
    }),
  }
  const worker = {
    location: { origin: ORIGIN },
    addEventListener: vi.fn((type: string, listener: WorkerListener) => {
      listeners.set(type, listener)
    }),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  }

  new Function('self', 'caches', 'fetch', serviceWorkerSource)(worker, caches, fetchMock)

  async function dispatch(type: string): Promise<void> {
    const listener = listeners.get(type)
    if (!listener) throw new Error(`No ${type} listener registered`)

    let pending: Promise<unknown> | undefined
    listener({
      waitUntil: (promise) => {
        pending = promise
      },
      respondWith: () => {
        throw new Error(`${type} does not accept respondWith`)
      },
    })
    await pending
  }

  async function handle(request: Request): Promise<Response> {
    const listener = listeners.get('fetch')
    if (!listener) throw new Error('No fetch listener registered')

    let pending: Promise<Response> | undefined
    listener({
      request,
      waitUntil: () => undefined,
      respondWith: (promise) => {
        pending = promise
      },
    })
    if (!pending) throw new Error('Fetch event was not handled')
    return pending
  }

  return {
    cacheStorage,
    caches,
    fetchMock,
    worker,
    install: () => dispatch('install'),
    activate: () => dispatch('activate'),
    handle,
  }
}

describe('PWA service worker', () => {
  it('precaches only the static shell, manifest and icon assets', async () => {
    const harness = createHarness()

    await harness.install()

    expect(harness.fetchMock.mock.calls.map(([input]) => requestKey(input))).toEqual(
      PRECACHE_URLS.map((path) => new URL(path, ORIGIN).href),
    )
    const cache = harness.cacheStorage.get(CACHE_NAME)
    expect([...cache!.entries.keys()]).toEqual(
      PRECACHE_URLS.map((path) => new URL(path, ORIGIN).href),
    )
    expect(harness.worker.skipWaiting).toHaveBeenCalledOnce()
  })

  it('removes a partial cache when precaching exceeds storage quota', async () => {
    const harness = createHarness()
    const cache = await harness.caches.open(CACHE_NAME)
    vi.spyOn(cache, 'put').mockRejectedValueOnce(new Error('storage quota exceeded'))

    await expect(harness.install()).rejects.toThrow('storage quota exceeded')
    expect(harness.cacheStorage.has(CACHE_NAME)).toBe(false)
    expect(harness.worker.skipWaiting).not.toHaveBeenCalled()
  })

  it('does not precache responses marked no-store', async () => {
    const harness = createHarness()
    harness.fetchMock.mockImplementation(async (input) => {
      const path = new URL(requestKey(input)).pathname
      return new Response(`network:${path}`, {
        headers: path === '/manifest.webmanifest' ? { 'Cache-Control': 'no-store' } : undefined,
      })
    })

    await harness.install()

    const entries = harness.cacheStorage.get(CACHE_NAME)!.entries
    expect(entries.has(`${ORIGIN}/manifest.webmanifest`)).toBe(false)
    expect(entries.has(`${ORIGIN}/index.html`)).toBe(true)
  })

  it('removes old app caches, preserves unrelated caches and claims clients', async () => {
    const harness = createHarness()
    await harness.caches.open('superapp-static-v0')
    await harness.caches.open('unrelated-app-cache')

    await harness.install()
    await harness.activate()

    expect(harness.caches.delete).toHaveBeenCalledWith('superapp-static-v0')
    expect([...harness.cacheStorage.keys()].sort()).toEqual(
      [CACHE_NAME, 'unrelated-app-cache'].sort(),
    )
    expect(harness.worker.clients.claim).toHaveBeenCalledOnce()
  })

  it('serves hashed assets cache-first after the first network load', async () => {
    const harness = createHarness()
    await harness.install()
    harness.fetchMock.mockClear()
    harness.fetchMock.mockResolvedValue(new Response('hashed asset'))
    const request = createRequest('/assets/index-abc123.js')

    const first = await harness.handle(request)
    const second = await harness.handle(request)

    expect(await first.text()).toBe('hashed asset')
    expect(await second.text()).toBe('hashed asset')
    expect(harness.fetchMock).toHaveBeenCalledOnce()
    expect(harness.cacheStorage.get(CACHE_NAME)!.entries.has(request.url)).toBe(true)
  })

  it('serves precached icons without a network request', async () => {
    const harness = createHarness()
    await harness.install()
    harness.fetchMock.mockClear()

    const response = await harness.handle(createRequest('/icons/icon-192.png'))

    expect(response.status).toBe(200)
    expect(harness.fetchMock).not.toHaveBeenCalled()
  })

  it('prefers the network for navigation and only refreshes shell documents', async () => {
    const harness = createHarness()
    await harness.install()
    harness.fetchMock.mockClear()
    harness.fetchMock.mockImplementation(async () => new Response('fresh network shell'))
    const route = createRequest('/inbox', { mode: 'navigate' })

    const routeResponse = await harness.handle(route)
    const shellResponse = await harness.handle(createRequest('/', { mode: 'navigate' }))

    expect(await routeResponse.text()).toBe('fresh network shell')
    expect(await shellResponse.text()).toBe('fresh network shell')
    expect(harness.cacheStorage.get(CACHE_NAME)!.entries.has(route.url)).toBe(false)
    expect(
      await harness.cacheStorage.get(CACHE_NAME)!.entries.get(`${ORIGIN}/index.html`)!.text(),
    ).toBe('fresh network shell')
  })

  it('falls back to the cached index for offline navigation', async () => {
    const harness = createHarness()
    await harness.install()
    harness.fetchMock.mockClear()
    harness.fetchMock.mockRejectedValue(new TypeError('offline'))
    const request = createRequest('/inbox', { mode: 'navigate' })

    const response = await harness.handle(request)

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('network:/index.html')
    expect(harness.fetchMock).toHaveBeenCalledWith(request)
    expect(harness.cacheStorage.get(CACHE_NAME)!.entries.has(request.url)).toBe(false)
  })

  it('does not replace the cached shell with a no-store navigation response', async () => {
    const harness = createHarness()
    await harness.install()
    harness.fetchMock.mockResolvedValue(
      new Response('private shell response', { headers: { 'Cache-Control': 'no-store' } }),
    )

    const response = await harness.handle(createRequest('/', { mode: 'navigate' }))

    expect(await response.text()).toBe('private shell response')
    expect(
      await harness.cacheStorage.get(CACHE_NAME)!.entries.get(`${ORIGIN}/index.html`)!.text(),
    ).toBe('network:/index.html')
  })

  const bypassCases: BypassCase[] = [
    { name: 'API', url: '/api/v1/chat/messages' },
    { name: 'chat data', url: '/chat/conversations' },
    { name: 'shop data', url: '/shop/orders' },
    { name: 'accounting data', url: '/accounting/documents' },
    { name: 'Hub', url: '/hub/connect' },
    { name: 'socket', url: '/socket.io/?EIO=4' },
    { name: 'authentication', url: '/auth/session' },
    { name: 'cross-origin', url: 'https://cdn.example/assets/index-abc123.js' },
    { name: 'non-GET', url: '/icons/icon-192.png', method: 'POST' },
    { name: 'Range', url: '/icons/icon-192.png', headers: { Range: 'bytes=0-10' } },
    {
      name: 'Authorization',
      url: '/icons/icon-192.png',
      headers: { Authorization: 'Bearer token' },
    },
    { name: 'no-store request', url: '/icons/icon-192.png', cache: 'no-store' },
    {
      name: 'no-store response',
      url: '/assets/no-store-response.js',
      responseHeaders: { 'Cache-Control': 'no-store' },
    },
    { name: 'partial response', url: '/assets/partial.js', responseStatus: 206 },
  ]

  it.each(bypassCases)(
    'bypasses caching for $name',
    async ({ url, method, headers, cache, responseHeaders, responseStatus }) => {
      const harness = createHarness()
      await harness.install()
      harness.fetchMock.mockClear()
      harness.fetchMock.mockResolvedValue(
        new Response('network only', { status: responseStatus || 200, headers: responseHeaders }),
      )
      const request = createRequest(url, { method, headers, cache })
      const cachedKeys = [...harness.cacheStorage.get(CACHE_NAME)!.entries.keys()]

      const response = await harness.handle(request)

      expect(await response.text()).toBe('network only')
      expect(harness.fetchMock).toHaveBeenCalledWith(request)
      expect([...harness.cacheStorage.get(CACHE_NAME)!.entries.keys()]).toEqual(cachedKeys)
    },
  )
})
