import type { ResolvedThemeMode, ThemeTokens } from '@superapp/design-tokens'

export function createThemeCssVariables(tokens: ThemeTokens): Record<string, string> {
  return {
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
}

export function applyThemeDocument(resolvedMode: ResolvedThemeMode, tokens: ThemeTokens): void {
  const root = document.documentElement
  root.style.colorScheme = resolvedMode
  root.dataset.theme = resolvedMode

  for (const [name, value] of Object.entries(createThemeCssVariables(tokens))) {
    root.style.setProperty(name, value)
  }

  let themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!themeColor) {
    themeColor = document.createElement('meta')
    themeColor.name = 'theme-color'
    document.head.append(themeColor)
  }
  themeColor.content = tokens.color.background
}
