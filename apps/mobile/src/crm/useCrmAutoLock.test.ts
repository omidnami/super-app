import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { useCrmAutoLock } from './useCrmAutoLock'

let mockListener: ((state: string) => void) | null = null
const mockRemove = jest.fn()

afterEach(() => {
  jest.restoreAllMocks()
  mockListener = null
  mockRemove.mockClear()
})

describe('CRM automatic lock', () => {
  it('locks when the app leaves the foreground and removes its listener', async () => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      mockListener = listener as (state: string) => void
      return { remove: mockRemove } as ReturnType<typeof AppState.addEventListener>
    })
    const lock = jest.fn()
    const view = await renderHook(() => useCrmAutoLock({ lock }))
    expect(mockListener).toBeTruthy()

    await act(async () => {
      mockListener?.('background')
      mockListener?.('inactive')
    })
    expect(lock).toHaveBeenCalledTimes(2)

    await act(async () => {
      mockListener?.('active')
    })
    expect(lock).toHaveBeenCalledTimes(2)
    await view.unmount()
    expect(mockRemove).toHaveBeenCalledTimes(1)
  })
})
