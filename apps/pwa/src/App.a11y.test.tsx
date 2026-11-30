import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { clearPwaAuthStorageForTests } from './auth/storage'

describe('App accessibility landmarks and route changes', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearPwaAuthStorageForTests()
  })

  it('exposes one main landmark, one route heading and a working skip link', () => {
    render(<App />)

    expect(document.title).toBe('سوپرآپ')
    expect(screen.getByRole('navigation', { name: 'ناوبری جانبی' })).toBeInTheDocument()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'UI Kit' })).toBeInTheDocument()

    const skipLink = screen.getByRole('link', { name: 'رفتن به محتوای اصلی' })
    expect(skipLink).toHaveAttribute('href', '#main-content')
    fireEvent.click(skipLink)
    expect(screen.getByRole('main', { name: 'سوپرآپ' })).toHaveFocus()
  })

  it('updates the document title, route heading and focus when the module changes', () => {
    render(<App />)
    const sidebar = within(screen.getByRole('navigation', { name: 'ناوبری جانبی' }))

    fireEvent.click(sidebar.getByRole('button', { name: 'پیام‌رسان' }))

    expect(document.title).toBe('پیام‌رسان | سوپرآپ')
    expect(screen.getByRole('main', { name: 'پیام‌رسان' })).toHaveFocus()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'پیام‌رسان' })).toBeInTheDocument()
    expect(sidebar.getByRole('button', { name: 'پیام‌رسان' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(sidebar.getByRole('button', { name: 'مدیریت حساب' }))

    expect(document.title).toBe('مدیریت حساب | سوپرآپ')
    expect(screen.getByRole('main', { name: 'مدیریت حساب' })).toHaveFocus()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'مدیریت حساب' })).toBeInTheDocument()
  })

  it('uses pressed buttons for the gallery view switcher and preserves one main in the theme route', () => {
    render(<App />)

    const switcher = within(screen.getByRole('group', { name: 'نمای گالری' }))
    expect(switcher.queryByRole('tab')).not.toBeInTheDocument()
    expect(switcher.getByRole('button', { name: 'UI Kit' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(switcher.getByRole('button', { name: 'Theme' }))

    expect(
      within(screen.getByRole('group', { name: 'نمای گالری' }))
        .getByRole('button', { name: 'Theme' })
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

    fireEvent.click(screen.getByRole('link', { name: 'رفتن به محتوای اصلی' }))
    expect(screen.getByRole('region', { name: 'سوپرآپ' })).toHaveFocus()
  })
})
