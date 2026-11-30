const CACHE_VERSION = 'v1'
const CACHE_PREFIX = 'superapp-static-'
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`
const INDEX_URL = '/index.html'
const PRECACHE_URLS = [
  '/',
  INDEX_URL,
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  // __SUPERAPP_BUILD_ASSETS__
]

// API, authentication and real-time endpoints must always go to the network.
const SENSITIVE_PATH =
  /(?:^|\/)(?:api|auth|authentication|login|logout|hub|socket|socket\.io|ws)(?:\/|$)/i

function isCacheableRequest(request) {
  if (request.method !== 'GET' || request.cache === 'no-store') return false

  const url = new URL(request.url)
  if (url.origin !== self.location.origin || SENSITIVE_PATH.test(url.pathname)) return false
  if (request.headers.get('authorization') || request.headers.get('range')) return false

  return !/\bno-store\b/i.test(request.headers.get('cache-control') || '')
}

function isCacheableResponse(response) {
  if (!response.ok || response.status === 206 || response.type === 'opaque') return false
  if (response.headers.get('authorization') || response.headers.get('content-range')) return false

  return !/\bno-store\b/i.test(response.headers.get('cache-control') || '')
}

function isStaticAsset(url) {
  return url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)
  if (cached) return cached

  const response = await fetch(request)
  if (isCacheableResponse(response)) {
    try {
      await cache.put(request, response.clone())
    } catch {
      // Storage quota failures must not prevent the asset from loading.
    }
  }

  return response
}

async function deleteObsoleteCaches() {
  const cacheNames = await caches.keys()
  await Promise.all(
    cacheNames
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)),
  )
}

async function precacheStaticShell() {
  await deleteObsoleteCaches()
  const cache = await caches.open(CACHE_NAME)
  try {
    await Promise.all(
      PRECACHE_URLS.map(async (url) => {
        const response = await fetch(url)
        if (!response.ok) throw new Error(`Unable to precache ${url}`)
        if (isCacheableResponse(response)) await cache.put(url, response)
      }),
    )
  } catch (error) {
    await caches.delete(CACHE_NAME).catch(() => undefined)
    throw error
  }
}

async function cachedIndex() {
  try {
    const cache = await caches.open(CACHE_NAME)
    return (await cache.match(INDEX_URL)) || undefined
  } catch {
    return undefined
  }
}

async function networkFirstNavigation(request) {
  let response
  try {
    response = await fetch(request)
  } catch {
    const cached = await cachedIndex()
    return (
      cached ||
      new Response('نسخه آفلاین در دسترس نیست.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    )
  }

  const url = new URL(request.url)
  const isShellDocument = url.pathname === '/' || url.pathname === INDEX_URL
  if (isShellDocument && isCacheableResponse(response)) {
    try {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(INDEX_URL, response.clone())
    } catch {
      // The live response is still usable when updating the shell fails.
    }
  }

  return response
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheStaticShell().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await deleteObsoleteCaches()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event

  if (!isCacheableRequest(request)) {
    event.respondWith(fetch(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  if (isStaticAsset(new URL(request.url))) {
    event.respondWith(cacheFirst(request))
    return
  }

  // No other responses, including chat and business data, are persisted.
  event.respondWith(fetch(request))
})
