import { useLayoutEffect, type ReactNode } from 'react'
import { ThemeProvider, useTheme } from '@superapp/theme'
import { pwaStorage } from './pwaStorage'
import { applyThemeDocument } from './themeDocument'
import { useSystemColorScheme } from './useSystemColorScheme'

function ThemeDocumentEffects() {
  const { resolvedMode, tokens } = useTheme()

  useLayoutEffect(() => {
    applyThemeDocument(resolvedMode, tokens)
  }, [resolvedMode, tokens])

  return null
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemColorScheme = useSystemColorScheme()
  return (
    <ThemeProvider systemColorScheme={systemColorScheme} storage={pwaStorage}>
      <ThemeDocumentEffects />
      {children}
    </ThemeProvider>
  )
}
