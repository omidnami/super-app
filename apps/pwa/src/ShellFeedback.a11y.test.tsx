import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createThemeTokens } from '@superapp/design-tokens'
import { ThemeProvider } from '@superapp/theme'
import { moduleColor } from '../../../packages/ui/src/module'
import {
  EmptyState,
  ErrorState,
  OfflineBanner,
  SyncStatusBar,
  Toast,
} from '../../../packages/ui/web/feedback'
import { AppShell } from '../../../packages/ui/web/shell'
import { PwaOfflineBanner } from './components/PwaOfflineBanner'

const sharedStyles = readFileSync(
  resolve(process.cwd(), '../../packages/ui/web/styles.css'),
  'utf8',
)

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

function withTheme(children: ReactNode) {
  return (
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {children}
    </ThemeProvider>
  )
}

describe('shell and feedback accessibility', () => {
  it('uses a semantic desktop navigation landmark and primary foreground tokens for selected labels', () => {
    const tokens = createThemeTokens('light')
    render(
      withTheme(
        <AppShell module="superapp" activeModule="superapp" onModuleChange={vi.fn()} title="سوپرآپ">
          <div />
        </AppShell>,
      ),
    )

    const sidebar = within(screen.getByRole('navigation', { name: 'ناوبری جانبی' }))
    const mobile = within(screen.getByRole('navigation', { name: 'ناوبری اصلی' }))
    const sidebarLabel = sidebar.getByText('سوپرآپ')
    const mobileLabel = mobile.getByText('سوپرآپ')

    expect(sidebarLabel).toHaveStyle({ color: tokens.color.textPrimary })
    expect(mobileLabel).toHaveStyle({ color: tokens.color.textPrimary })
    expect(sidebarLabel).not.toHaveStyle({ color: moduleColor(tokens, 'superapp') })
    const selectedIcon = mobile
      .getByRole('button', { name: 'سوپرآپ' })
      .querySelector('.ui-nav-icon')
    expect(selectedIcon).toHaveStyle({ background: moduleColor(tokens, 'superapp') })
  })

  it('does not reduce mini-app subtitle contrast with opacity', () => {
    const subtitleRule = sharedStyles.match(/\.ui-header-content span\s*\{([^}]*)\}/)?.[1]

    expect(subtitleRule).toBeDefined()
    expect(subtitleRule).not.toMatch(/opacity\s*:/)
  })

  it('exposes empty and error feedback as polite status and assertive alert live regions', () => {
    const { rerender } = render(withTheme(<EmptyState title="موردی پیدا نشد" />))

    const empty = screen.getByRole('status')
    expect(empty).toHaveAttribute('aria-live', 'polite')
    expect(empty).toHaveAttribute('aria-atomic', 'true')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(withTheme(<ErrorState message="دریافت داده ناموفق بود" />))

    const error = screen.getByRole('alert')
    expect(error).toHaveAttribute('aria-live', 'assertive')
    expect(error).toHaveAttribute('aria-atomic', 'true')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('keeps an offline status non-interactive unless a retry action is supplied', () => {
    const onRetry = vi.fn()
    const { rerender } = render(withTheme(<OfflineBanner visible />))

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(withTheme(<OfflineBanner visible onRetry={onRetry} />))
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('announces sync status, marks syncing as busy and renders actions only when provided', () => {
    const onPress = vi.fn()
    const { rerender } = render(withTheme(<SyncStatusBar status="syncing" />))

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(withTheme(<SyncStatusBar status="success" onPress={onPress} />))
    expect(status).toHaveAttribute('aria-busy', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'نمایش جزئیات وضعیت سینک' }))
    expect(onPress).toHaveBeenCalledOnce()
  })

  it('uses status for neutral toasts and alert for errors, with an explicit dismiss button', () => {
    const onDismiss = vi.fn()
    const { rerender } = render(withTheme(<Toast message="ذخیره شد" />))

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(withTheme(<Toast message="ذخیره ناموفق بود" tone="error" onDismiss={onDismiss} />))
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive')
    fireEvent.click(screen.getByRole('button', { name: 'بستن پیام' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('keeps one polite live region for offline and online restoration announcements', () => {
    const { rerender } = render(withTheme(<PwaOfflineBanner isOnline />))
    const status = screen.getByRole('status', { name: 'وضعیت اتصال' })

    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-atomic', 'true')

    rerender(withTheme(<PwaOfflineBanner isOnline={false} />))
    expect(screen.getByRole('status', { name: 'وضعیت اتصال' })).toBe(status)
    expect(status).toHaveTextContent('حالت آفلاین')
    expect(status).not.toHaveClass('pwa-visually-hidden')

    rerender(withTheme(<PwaOfflineBanner isOnline />))
    expect(screen.getByRole('status', { name: 'وضعیت اتصال' })).toBe(status)
    expect(status).toHaveTextContent('اتصال اینترنت برقرار شد.')
    expect(status).toHaveClass('pwa-visually-hidden')
  })
})
