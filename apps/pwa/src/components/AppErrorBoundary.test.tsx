import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppErrorBoundary } from './AppErrorBoundary'

let shouldThrow = true

function ThrowOnce() {
  if (shouldThrow) throw new Error('sensitive render failure')
  return <p>بازیابی موفق</p>
}

beforeEach(() => {
  shouldThrow = true
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PWA app error boundary', () => {
  it('shows a safe alert and retries without exposing error details', () => {
    render(
      <AppErrorBoundary>
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('برنامه با خطا روبه‌رو شد')
    expect(screen.queryByText(/sensitive render failure/)).toBeNull()

    shouldThrow = false
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    expect(screen.getByText('بازیابی موفق')).toBeInTheDocument()
  })

  it('resets a failed module when the reset key changes', () => {
    const view = render(
      <AppErrorBoundary resetKey="messaging">
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()

    shouldThrow = false
    view.rerender(
      <AppErrorBoundary resetKey="account">
        <ThrowOnce />
      </AppErrorBoundary>,
    )
    expect(screen.getByText('بازیابی موفق')).toBeInTheDocument()
  })
})
