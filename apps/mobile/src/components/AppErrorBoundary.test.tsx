import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { beforeEach, afterEach, describe, expect, it, jest } from '@jest/globals'
import { AppErrorBoundary } from './AppErrorBoundary'

let mockShouldThrow = true

jest.mock('@superapp/theme', () => ({
  useTheme: () => ({
    tokens: {
      typography: { title: {}, body: {} },
      color: { textPrimary: '#111111', textSecondary: '#444444' },
    },
  }),
}))

jest.mock('@superapp/ui/native', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    Text,
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  }
})

jest.mock('../theme/AppThemeProvider', () => ({
  AppThemeProvider: ({ children }: { children: ReactNode }) => children,
}))

function ThrowOnce() {
  if (mockShouldThrow) throw new Error('sensitive render failure')
  return <Text>بازیابی موفق</Text>
}

beforeEach(() => {
  mockShouldThrow = true
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('app error boundary', () => {
  it('shows a safe recovery screen without exposing the error and retries', async () => {
    await render(
      <AppErrorBoundary>
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByText('برنامه با خطا روبه‌رو شد')).toBeTruthy()
    expect(screen.queryByText(/sensitive render failure/)).toBeNull()

    mockShouldThrow = false
    await act(async () => {
      fireEvent.press(screen.getByLabelText('تلاش دوباره'))
    })
    expect(screen.getByText('بازیابی موفق')).toBeTruthy()
  })

  it('resets a crashed module when the reset key changes', async () => {
    const view = await render(
      <AppErrorBoundary resetKey="messaging">
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByText('برنامه با خطا روبه‌رو شد')).toBeTruthy()

    mockShouldThrow = false
    await view.rerender(
      <AppErrorBoundary resetKey="account">
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByText('بازیابی موفق')).toBeTruthy()
  })
})
