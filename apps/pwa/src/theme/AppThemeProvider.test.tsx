import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createThemeTokens } from '@superapp/design-tokens'
import { THEME_STORAGE_KEY, useTheme } from '@superapp/theme'
import indexHtml from '../../index.html?raw'
import { ThemeGallery } from '../components/ThemeGallery'
import { AppThemeProvider } from './AppThemeProvider'
import { applyThemeDocument, createThemeCssVariables } from './themeDocument'

const root = document.documentElement

function resetDocumentTheme() {
  root.removeAttribute('style')
  delete root.dataset.theme
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove())
  const themeColor = document.createElement('meta')
  themeColor.name = 'theme-color'
  themeColor.content = '#F97316'
  document.head.append(themeColor)
}

function storePreferences(themeMode: 'light' | 'dark', accentColor = '#F97316') {
  window.localStorage.setItem(
    THEME_STORAGE_KEY,
    JSON.stringify({ themeMode, accentColor, themePreset: 'custom' }),
  )
}

function ThemeProbe() {
  const { setAccentColor, setThemeMode } = useTheme()

  return (
    <div data-testid="non-gallery-route">
      <button type="button" onClick={() => setThemeMode('light')}>
        Use light
      </button>
      <button type="button" onClick={() => setThemeMode('dark')}>
        Use dark
      </button>
      <button type="button" onClick={() => setAccentColor('#E11D48')}>
        Use rose accent
      </button>
    </div>
  )
}

function themeColorMeta() {
  return document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!
}

describe('AppThemeProvider document effects', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetDocumentTheme()
  })

  it('hoists every former ThemeGallery token variable onto the document root', () => {
    const tokens = createThemeTokens('light')
    const expectedVariables = {
      '--color-background': tokens.color.background,
      '--color-surface': tokens.color.surface,
      '--color-surface-elevated': tokens.color.surfaceElevated,
      '--color-surface-muted': tokens.color.surfaceMuted,
      '--color-text-primary': tokens.color.textPrimary,
      '--color-text-secondary': tokens.color.textSecondary,
      '--color-text-tertiary': tokens.color.textTertiary,
      '--color-border': tokens.color.border,
      '--color-border-strong': tokens.color.borderStrong,
      '--color-primary': tokens.color.primary,
      '--color-on-primary': tokens.color.onPrimary,
      '--color-success': tokens.color.success,
      '--color-warning': tokens.color.warning,
      '--color-danger': tokens.color.danger,
      '--color-info': tokens.color.info,
      '--color-skeleton': tokens.color.skeleton,
      '--font-display-size': `${tokens.typography.display.fontSize}px`,
      '--font-display-line': `${tokens.typography.display.lineHeight}px`,
      '--font-title-size': `${tokens.typography.title.fontSize}px`,
      '--font-title-line': `${tokens.typography.title.lineHeight}px`,
      '--font-body-size': `${tokens.typography.body.fontSize}px`,
      '--font-body-line': `${tokens.typography.body.lineHeight}px`,
      '--font-caption-size': `${tokens.typography.caption.fontSize}px`,
      '--font-caption-line': `${tokens.typography.caption.lineHeight}px`,
      '--space-xs': `${tokens.spacing.xs}px`,
      '--space-sm': `${tokens.spacing.sm}px`,
      '--space-md': `${tokens.spacing.md}px`,
      '--space-lg': `${tokens.spacing.lg}px`,
      '--space-xl': `${tokens.spacing.xl}px`,
      '--space-xxl': `${tokens.spacing.xxl}px`,
      '--radius-sm': `${tokens.radius.sm}px`,
      '--radius-md': `${tokens.radius.md}px`,
      '--radius-lg': `${tokens.radius.lg}px`,
      '--radius-xl': `${tokens.radius.xl}px`,
      '--radius-full': `${tokens.radius.full}px`,
    }

    expect(createThemeCssVariables(tokens)).toEqual(expectedVariables)

    applyThemeDocument('light', tokens)

    for (const [name, value] of Object.entries(expectedVariables)) {
      expect(root.style.getPropertyValue(name)).toBe(value)
    }
  })

  it('applies dark and light state and theme-color on routes without ThemeGallery', async () => {
    storePreferences('dark')
    render(
      <AppThemeProvider>
        <ThemeProbe />
      </AppThemeProvider>,
    )

    expect(screen.getByTestId('non-gallery-route')).toBeInTheDocument()
    expect(screen.queryByTestId('theme-gallery')).not.toBeInTheDocument()
    await waitFor(() => expect(root.dataset.theme).toBe('dark'))
    expect(root.style.colorScheme).toBe('dark')
    expect(themeColorMeta().content).toBe(createThemeTokens('dark').color.background)
    expect(root.style.getPropertyValue('--color-background')).toBe(
      createThemeTokens('dark').color.background,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Use light' }))

    await waitFor(() => expect(root.dataset.theme).toBe('light'))
    expect(root.style.colorScheme).toBe('light')
    expect(themeColorMeta().content).toBe(createThemeTokens('light').color.background)
    expect(root.style.getPropertyValue('--color-background')).toBe(
      createThemeTokens('light').color.background,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Use dark' }))

    await waitFor(() => expect(root.dataset.theme).toBe('dark'))
    expect(root.style.colorScheme).toBe('dark')
    expect(themeColorMeta().content).toBe(createThemeTokens('dark').color.background)
  })

  it('updates accent variables without adding persistent settings beyond theme preferences', async () => {
    render(
      <AppThemeProvider>
        <ThemeProbe />
      </AppThemeProvider>,
    )

    await waitFor(() => expect(window.localStorage.getItem(THEME_STORAGE_KEY)).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Use rose accent' }))

    const roseTokens = createThemeTokens('light', '#E11D48')
    await waitFor(() =>
      expect(root.style.getPropertyValue('--color-primary')).toBe(roseTokens.color.primary),
    )
    expect(root.style.getPropertyValue('--color-on-primary')).toBe(roseTokens.color.onPrimary)
    expect(themeColorMeta().content).toBe(roseTokens.color.background)
    expect(Object.keys(window.localStorage)).toEqual([THEME_STORAGE_KEY])
    expect(JSON.parse(window.localStorage.getItem(THEME_STORAGE_KEY)!)).toMatchObject({
      themeMode: 'system',
      accentColor: '#E11D48',
      themePreset: 'rose',
    })
  })

  it('creates theme-color metadata when the shell does not provide it', () => {
    themeColorMeta().remove()
    const tokens = createThemeTokens('dark')

    applyThemeDocument('dark', tokens)

    expect(document.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1)
    expect(themeColorMeta().content).toBe(tokens.color.background)
  })

  it('keeps ThemeGallery visuals while inheriting document effects across route changes', async () => {
    storePreferences('dark', '#2563EB')
    const { rerender } = render(
      <AppThemeProvider>
        <ThemeGallery />
      </AppThemeProvider>,
    )

    const gallery = await screen.findByTestId('theme-gallery')
    await waitFor(() => expect(root.dataset.theme).toBe('dark'))
    expect(gallery.parentElement).toHaveClass('theme-app')
    expect(gallery.parentElement).not.toHaveAttribute('style')
    expect(screen.getByRole('heading', { name: 'Typography' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Spacing' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Radius' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Elevation' })).toBeInTheDocument()
    expect(root.style.getPropertyValue('--color-primary')).toBe(
      createThemeTokens('dark', '#2563EB').color.primary,
    )

    rerender(
      <AppThemeProvider>
        <ThemeProbe />
      </AppThemeProvider>,
    )
    expect(screen.queryByTestId('theme-gallery')).not.toBeInTheDocument()
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.getPropertyValue('--color-primary')).toBe(
      createThemeTokens('dark', '#2563EB').color.primary,
    )

    rerender(
      <AppThemeProvider>
        <ThemeGallery />
      </AppThemeProvider>,
    )
    expect(screen.getByTestId('theme-gallery')).toBeInTheDocument()
    expect(root.dataset.theme).toBe('dark')
  })

  it('declares both light and dark in the initial color-scheme metadata', () => {
    const shell = new DOMParser().parseFromString(indexHtml, 'text/html')

    expect(shell.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe(
      'light dark',
    )
  })
})
