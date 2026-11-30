import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import type { StorageAdapter } from '@superapp/storage'

const KEYCHAIN_OPTIONS = {
  keychainService: 'superapp.auth',
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
} satisfies SecureStore.SecureStoreOptions

export const mobileAuthStorage: StorageAdapter = {
  async getItem(key) {
    const secureValue = await SecureStore.getItemAsync(key, KEYCHAIN_OPTIONS)
    if (secureValue !== null) return secureValue

    const legacyValue = await AsyncStorage.getItem(key)
    if (legacyValue === null) return null
    try {
      await SecureStore.setItemAsync(key, legacyValue, KEYCHAIN_OPTIONS)
      await AsyncStorage.removeItem(key)
      return legacyValue
    } catch (error) {
      await AsyncStorage.removeItem(key).catch(() => undefined)
      throw error
    }
  },

  async setItem(key, value) {
    await SecureStore.setItemAsync(key, value, KEYCHAIN_OPTIONS)
  },

  async removeItem(key) {
    const results = await Promise.allSettled([
      SecureStore.deleteItemAsync(key, KEYCHAIN_OPTIONS),
      AsyncStorage.removeItem(key),
    ])
    const failure = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )
    if (failure) throw failure.reason
  },
}
