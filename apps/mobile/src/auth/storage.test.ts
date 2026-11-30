import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { mobileAuthStorage } from './storage'

const mockSecureGet = jest.fn<(...args: unknown[]) => Promise<string | null>>()
const mockSecureSet = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockSecureDelete = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockLegacyGet = jest.fn<(...args: unknown[]) => Promise<string | null>>()
const mockLegacySet = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockLegacyRemove = jest.fn<(...args: unknown[]) => Promise<void>>()

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: (...args: unknown[]) => mockSecureGet(...args),
  setItemAsync: (...args: unknown[]) => mockSecureSet(...args),
  deleteItemAsync: (...args: unknown[]) => mockSecureDelete(...args),
}))

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (...args: unknown[]) => mockLegacyGet(...args),
    setItem: (...args: unknown[]) => mockLegacySet(...args),
    removeItem: (...args: unknown[]) => mockLegacyRemove(...args),
  },
}))

const options = {
  keychainService: 'superapp.auth',
  keychainAccessible: 'afterFirstUnlockThisDeviceOnly',
}

describe('mobile auth secure storage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSecureGet.mockResolvedValue(null)
    mockSecureSet.mockResolvedValue(undefined)
    mockSecureDelete.mockResolvedValue(undefined)
    mockLegacyGet.mockResolvedValue(null)
    mockLegacyRemove.mockResolvedValue(undefined)
  })

  it('reads SecureStore first without touching legacy storage', async () => {
    mockSecureGet.mockResolvedValue('secure-session')
    await expect(mobileAuthStorage.getItem('session')).resolves.toBe('secure-session')
    expect(mockSecureGet).toHaveBeenCalledWith('session', options)
    expect(mockLegacyGet).not.toHaveBeenCalled()
  })

  it('migrates a legacy session to SecureStore and removes plaintext', async () => {
    mockLegacyGet.mockResolvedValue('legacy-session')
    await expect(mobileAuthStorage.getItem('session')).resolves.toBe('legacy-session')
    expect(mockSecureSet).toHaveBeenCalledWith('session', 'legacy-session', options)
    expect(mockLegacyRemove).toHaveBeenCalledWith('session')
  })

  it('fails closed when SecureStore cannot be read', async () => {
    mockSecureGet.mockRejectedValue(new Error('keychain locked'))
    mockLegacyGet.mockResolvedValue('legacy-session')
    await expect(mobileAuthStorage.getItem('session')).rejects.toThrow('keychain locked')
    expect(mockLegacyGet).not.toHaveBeenCalled()
  })

  it('writes new sessions only to SecureStore', async () => {
    await mobileAuthStorage.setItem('session', 'new-session')
    expect(mockSecureSet).toHaveBeenCalledWith('session', 'new-session', options)
    expect(mockLegacySet).not.toHaveBeenCalled()
  })

  it('clears both stores and reports cleanup failure', async () => {
    mockSecureDelete.mockRejectedValue(new Error('delete failed'))
    await expect(mobileAuthStorage.removeItem('session')).rejects.toThrow('delete failed')
    expect(mockSecureDelete).toHaveBeenCalledWith('session', options)
    expect(mockLegacyRemove).toHaveBeenCalledWith('session')
  })
})
