import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const appUrl = process.argv[2] || 'http://127.0.0.1:4173/'
const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const profile = await mkdtemp(join(tmpdir(), 'superapp-pwa-verify-'))
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore', detached: true },
)

let socket
let nextId = 0
const pending = new Map()
const eventWaiters = new Map()

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function waitForDevTools() {
  const portFile = join(profile, 'DevToolsActivePort')
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const contents = await readFile(portFile, 'utf8')
      return Number(contents.split('\n')[0])
    } catch {
      await delay(100)
    }
  }
  throw new Error('Chrome DevTools did not start.')
}

function send(method, params = {}) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`DevTools timeout: ${method}`))
    }, 15000)
    pending.set(id, { resolve, reject, timeout })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

function waitForEvent(method) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      eventWaiters.delete(method)
      reject(new Error(`DevTools event timeout: ${method}`))
    }, 15000)
    eventWaiters.set(method, { resolve, reject, timeout })
  })
}

async function evaluate(expression) {
  const response = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  if (response.exceptionDetails)
    throw new Error(
      response.exceptionDetails.exception?.description || response.exceptionDetails.text,
    )
  return response.result.value
}

async function navigateAndWait(method, params) {
  const loaded = waitForEvent('Page.loadEventFired')
  await send(method, params)
  await loaded
  await waitForDocument()
}

async function waitForDocument() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if ((await evaluate('document.readyState')) === 'complete') return
    await delay(100)
  }
  throw new Error('PWA document did not finish loading.')
}

async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 900,
  })
  await delay(100)
}

try {
  const port = await waitForDevTools()
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) =>
    response.json(),
  )
  const page = targets.find((target) => target.type === 'page')
  if (!page?.webSocketDebuggerUrl) throw new Error('No Chrome page target is available.')

  socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.method) {
      const waiter = eventWaiters.get(message.method)
      if (waiter) {
        eventWaiters.delete(message.method)
        clearTimeout(waiter.timeout)
        waiter.resolve(message.params)
      }
    }
    const request = pending.get(message.id)
    if (!request) return
    pending.delete(message.id)
    clearTimeout(request.timeout)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  await setViewport(1440, 1000)
  await navigateAndWait('Page.navigate', { url: appUrl })

  const worker = await evaluate(`new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Service worker ready timeout')), 15000)
    navigator.serviceWorker.ready.then((registration) => {
      clearTimeout(timeout)
      resolve({ scope: registration.scope, active: Boolean(registration.active) })
    })
  })`)
  await navigateAndWait('Page.reload')

  const install = await evaluate(`(async () => {
    const manifest = await (await fetch('/manifest.webmanifest')).json()
    const icons = await Promise.all(manifest.icons.map((icon) => new Promise((resolve) => {
      const image = new Image()
      image.onload = () => resolve({ src: icon.src, width: image.naturalWidth, height: image.naturalHeight })
      image.onerror = () => resolve({ src: icon.src, width: 0, height: 0 })
      image.src = icon.src
    })))
    return {
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      display: manifest.display,
      startUrl: manifest.start_url,
      controller: Boolean(navigator.serviceWorker.controller),
      icons,
    }
  })()`)

  const cache = await evaluate(`(async () => {
    const names = await caches.keys()
    const name = names.find((item) => item.startsWith('superapp-static-'))
    if (!name) return { names, urls: [] }
    const requests = await (await caches.open(name)).keys()
    return { names, urls: requests.map((request) => request.url) }
  })()`)

  const viewports = []
  for (const [name, width, height] of [
    ['desktop', 1440, 1000],
    ['tablet', 820, 1180],
    ['mobile', 390, 844],
  ]) {
    await setViewport(width, height)
    viewports.push(
      await evaluate(`(() => {
        const sidebar = getComputedStyle(document.querySelector('.ui-sidebar')).display
        const mobileNavigation = getComputedStyle(document.querySelector('.ui-mobile-nav')).display
        return {
          name: '${name}',
          width: innerWidth,
          sidebar,
          mobileNavigation,
          noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        }
      })()`),
    )
  }

  const storage = await evaluate(`(() => ({
    localStorageKeys: Object.keys(localStorage),
    sessionStorageLength: sessionStorage.length,
  }))()`)

  await send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  })
  await navigateAndWait('Page.reload')
  const offline = await evaluate(`(() => ({
    heading: document.body.innerText.includes('سلام، کاربر مهمان'),
    controller: Boolean(navigator.serviceWorker.controller),
    scriptAssets: [...document.scripts].some((script) => script.src.includes('/assets/')),
  }))()`)
  await send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  })

  const cachedAssetUrls = cache.urls.filter((url) => url.includes('/assets/'))
  const sensitiveCachedUrls = cache.urls.filter((url) =>
    /\/(?:api|auth|hub|socket\.io)(?:\/|$)/i.test(new URL(url).pathname),
  )
  const checks = {
    standaloneManifest: install.display === 'standalone' && install.startUrl === '/',
    persianRtl: install.lang === 'fa' && install.dir === 'rtl',
    workerControlled: worker.active && install.controller && offline.controller,
    iconsLoaded: install.icons.every((icon) => icon.width > 0 && icon.height > 0),
    entryAssetsPrecached:
      cachedAssetUrls.some((url) => url.endsWith('.js')) &&
      cachedAssetUrls.some((url) => url.endsWith('.css')),
    noSensitiveCache: sensitiveCachedUrls.length === 0,
    noPersistentAuth:
      storage.localStorageKeys.every((key) => !key.startsWith('superapp.auth.')) &&
      storage.sessionStorageLength === 0,
    responsive:
      viewports[0].sidebar !== 'none' &&
      viewports[0].mobileNavigation === 'none' &&
      viewports[1].sidebar === 'none' &&
      viewports[1].mobileNavigation !== 'none' &&
      viewports[2].sidebar === 'none' &&
      viewports[2].mobileNavigation !== 'none',
    noHorizontalOverflow: viewports.every((viewport) => viewport.noHorizontalOverflow),
    offlineShell: offline.heading && offline.scriptAssets,
  }

  console.log(
    JSON.stringify({ checks, worker, install, cache, viewports, storage, offline }, null, 2),
  )
  if (Object.values(checks).some((value) => !value)) process.exitCode = 1
} finally {
  socket?.close()
  if (chrome.pid) {
    try {
      process.kill(-chrome.pid, 'SIGTERM')
    } catch {
      // Chrome may already have exited.
    }
  }
  await delay(200)
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(
    () => undefined,
  )
}
