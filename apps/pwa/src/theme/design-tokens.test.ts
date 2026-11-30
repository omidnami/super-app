import { describe, expect, it } from 'vitest'
import {
  ACCENT_PRESETS,
  contrastRatio,
  createThemeTokens,
  normalizeHexColor,
} from '@superapp/design-tokens'

const modes = ['light', 'dark'] as const
const surfaces = ['background', 'surface', 'surfaceElevated', 'surfaceMuted'] as const
const extremeAccents = ['#FFFFFF', '#000000', '#808080', '#00FFFF', '#FF00FF', '#FFFF00']
const accents = [...ACCENT_PRESETS.map((preset) => preset.color), ...extremeAccents]

function expectContrast(first: string, second: string, minimum: number, context: string) {
  expect(contrastRatio(first, second), context).toBeGreaterThanOrEqual(minimum)
}

describe('design tokens', () => {
  it('normalizes custom hex colors', () => {
    expect(normalizeHexColor('#abc')).toBe('#AABBCC')
    expect(normalizeHexColor('#123456')).toBe('#123456')
    expect(normalizeHexColor('invalid')).toBeNull()
  })

  it('keeps text at AA contrast on every theme surface for presets and extreme accents', () => {
    for (const mode of modes) {
      for (const accent of accents) {
        const tokens = createThemeTokens(mode, accent)
        for (const surface of surfaces) {
          const context = `${mode} ${accent} on ${surface}`
          expectContrast(tokens.color.textPrimary, tokens.color[surface], 4.5, context)
          expectContrast(tokens.color.textSecondary, tokens.color[surface], 4.5, context)
          expectContrast(tokens.color.textTertiary, tokens.color[surface], 4.5, context)
        }
      }
    }
  })

  it('keeps the accent readable as text and as a control background', () => {
    for (const mode of modes) {
      for (const accent of accents) {
        const tokens = createThemeTokens(mode, accent)
        for (const surface of surfaces) {
          expectContrast(
            tokens.color.primary,
            tokens.color[surface],
            4.5,
            `${mode} ${accent} as text on ${surface}`,
          )
        }
        expectContrast(
          tokens.color.primary,
          tokens.color.onPrimary,
          4.5,
          `${mode} ${accent} onPrimary`,
        )
        expectContrast(
          tokens.color.primaryHover,
          tokens.color.onPrimary,
          4.5,
          `${mode} ${accent} primaryHover onPrimary`,
        )
        expectContrast(
          tokens.color.primaryPressed,
          tokens.color.onPrimary,
          4.5,
          `${mode} ${accent} primaryPressed onPrimary`,
        )
      }
    }
  })

  it('adjusts only accents that need contrast correction and preserves the rest', () => {
    expect(createThemeTokens('light', '#2563EB').color.primary).toBe('#2461E5')
    expect(createThemeTokens('light', '#7C3AED').color.primary).toBe('#7939E7')
    expect(createThemeTokens('dark', '#F97316').color.primary).toBe('#F9771C')
  })

  it('keeps control borders at AA non-text contrast against adjacent surfaces', () => {
    for (const mode of modes) {
      const tokens = createThemeTokens(mode)
      for (const surface of surfaces) {
        expectContrast(
          tokens.color.border,
          tokens.color[surface],
          3,
          `${mode} border on ${surface}`,
        )
        expectContrast(
          tokens.color.borderStrong,
          tokens.color[surface],
          3,
          `${mode} borderStrong on ${surface}`,
        )
        expectContrast(
          tokens.color.primary,
          tokens.color[surface],
          3,
          `${mode} primary border on ${surface}`,
        )
        expectContrast(
          tokens.color.danger,
          tokens.color[surface],
          3,
          `${mode} danger border on ${surface}`,
        )
      }
    }
  })

  it('keeps mini-app navigation labels readable', () => {
    for (const mode of modes) {
      const tokens = createThemeTokens(mode)
      expectContrast(
        tokens.color.nav.superapp,
        tokens.color.nav.onSuperapp,
        4.5,
        `${mode} superapp navigation`,
      )
      expectContrast(
        tokens.color.nav.messenger,
        tokens.color.nav.onMessenger,
        4.5,
        `${mode} messenger navigation`,
      )
      expectContrast(
        tokens.color.nav.account,
        tokens.color.nav.onAccount,
        4.5,
        `${mode} account navigation`,
      )
    }
  })
})
