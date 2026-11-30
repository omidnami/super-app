import type { StorageAdapter } from '@superapp/storage'

// Service credentials live only for the lifetime of this page runtime.
const authValues = new Map<string, string>()

export const pwaAuthStorage: StorageAdapter = {
  async getItem(key) {
    return authValues.get(key) ?? null
  },
  async setItem(key, value) {
    authValues.set(key, value)
  },
  async removeItem(key) {
    authValues.delete(key)
  },
}

export function clearPwaAuthStorageForTests(): void {
  authValues.clear()
}
