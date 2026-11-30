import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearPwaAuthStorageForTests, pwaAuthStorage } from './storage'

const messagingKey = 'superapp.auth.messaging.v1'
const accountKey = 'superapp.auth.account.v1'
const messagingSession = JSON.stringify({
  accessToken: 'mock-messaging-access-token',
  refreshToken: 'mock-messaging-refresh-token',
})
const accountSession = JSON.stringify({
  accessToken: 'mock-account-access-token',
  refreshToken: 'mock-account-refresh-token',
})

describe('pwaAuthStorage', () => {
  beforeEach(() => {
    clearPwaAuthStorageForTests()
  })

  afterEach(() => {
    clearPwaAuthStorageForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps service sessions under separate keys', async () => {
    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    await pwaAuthStorage.setItem(accountKey, accountSession)

    expect(await pwaAuthStorage.getItem(messagingKey)).toBe(messagingSession)
    expect(await pwaAuthStorage.getItem(accountKey)).toBe(accountSession)

    const refreshedMessagingSession = JSON.stringify({
      accessToken: 'refreshed-messaging-access-token',
      refreshToken: 'refreshed-messaging-refresh-token',
    })
    await pwaAuthStorage.setItem(messagingKey, refreshedMessagingSession)

    expect(await pwaAuthStorage.getItem(messagingKey)).toBe(refreshedMessagingSession)
    expect(await pwaAuthStorage.getItem(accountKey)).toBe(accountSession)
  })

  it('preserves sessions within the page runtime across mini-app imports', async () => {
    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    await pwaAuthStorage.setItem(accountKey, accountSession)

    const otherRuntimeConsumer = await import('./storage')

    expect(otherRuntimeConsumer.pwaAuthStorage).toBe(pwaAuthStorage)
    expect(await otherRuntimeConsumer.pwaAuthStorage.getItem(messagingKey)).toBe(messagingSession)
    expect(await otherRuntimeConsumer.pwaAuthStorage.getItem(accountKey)).toBe(accountSession)
  })

  it('removes only the requested service session', async () => {
    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    await pwaAuthStorage.setItem(accountKey, accountSession)

    await pwaAuthStorage.removeItem(messagingKey)

    expect(await pwaAuthStorage.getItem(messagingKey)).toBeNull()
    expect(await pwaAuthStorage.getItem(accountKey)).toBe(accountSession)

    await expect(pwaAuthStorage.removeItem('missing-service-key')).resolves.toBeUndefined()
    expect(await pwaAuthStorage.getItem('missing-service-key')).toBeNull()
  })

  it('clears all runtime sessions for test isolation', async () => {
    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    await pwaAuthStorage.setItem(accountKey, accountSession)

    clearPwaAuthStorageForTests()

    expect(await pwaAuthStorage.getItem(messagingKey)).toBeNull()
    expect(await pwaAuthStorage.getItem(accountKey)).toBeNull()

    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    expect(await pwaAuthStorage.getItem(messagingKey)).toBe(messagingSession)
  })

  it('does not access browser storage', async () => {
    const localStorageAccess = vi.spyOn(window, 'localStorage', 'get')
    const sessionStorageAccess = vi.spyOn(window, 'sessionStorage', 'get')
    const indexedDBSpies =
      typeof window.indexedDB === 'undefined'
        ? []
        : [vi.spyOn(window.indexedDB, 'open'), vi.spyOn(window.indexedDB, 'deleteDatabase')]
    const cacheStorageSpies = {
      open: vi.fn(),
      delete: vi.fn(),
      match: vi.fn(),
      keys: vi.fn(),
    }
    vi.stubGlobal('caches', cacheStorageSpies)

    await pwaAuthStorage.setItem(messagingKey, messagingSession)
    await pwaAuthStorage.setItem(accountKey, accountSession)
    expect(await pwaAuthStorage.getItem(messagingKey)).toBe(messagingSession)
    expect(await pwaAuthStorage.getItem(accountKey)).toBe(accountSession)
    await pwaAuthStorage.removeItem(messagingKey)
    clearPwaAuthStorageForTests()

    expect(localStorageAccess).not.toHaveBeenCalled()
    expect(sessionStorageAccess).not.toHaveBeenCalled()
    for (const spy of [...indexedDBSpies, ...Object.values(cacheStorageSpies)]) {
      expect(spy).not.toHaveBeenCalled()
    }
  })
})
