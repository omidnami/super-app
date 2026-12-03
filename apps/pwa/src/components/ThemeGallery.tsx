import { APP_NAME } from '@superapp/domain'
import type { ColorTokens } from '@superapp/design-tokens'
import { useTheme } from '@superapp/theme'
import { ThemeControls } from './ThemeControls'

const navItems = [
  { key: 'superapp', label: 'سوپرآپ' },
  { key: 'messenger', label: 'پیام‌رسان' },
  { key: 'account', label: 'مدیریت حساب' },
] as const

const colorEntries: Array<[keyof Omit<ColorTokens, 'nav'>, string]> = [
  ['background', 'Background'],
  ['surface', 'Surface'],
  ['surfaceElevated', 'Surface Elevated'],
  ['surfaceMuted', 'Surface Muted'],
  ['textPrimary', 'Text Primary'],
  ['textSecondary', 'Text Secondary'],
  ['textTertiary', 'Text Tertiary'],
  ['border', 'Border'],
  ['borderStrong', 'Border Strong'],
  ['primary', 'Primary'],
  ['primaryHover', 'Primary Hover'],
  ['primaryPressed', 'Primary Pressed'],
  ['onPrimary', 'On Primary'],
  ['success', 'Success'],
  ['warning', 'Warning'],
  ['danger', 'Danger'],
  ['info', 'Info'],
  ['skeleton', 'Skeleton'],
]

export function ThemeGallery() {
  const { resolvedMode, tokens } = useTheme()

  return (
    <main className="theme-app" dir="rtl">
      <div className="theme-gallery" data-testid="theme-gallery">
        <header className="gallery-header">
          <h2>{APP_NAME}</h2>
          <p>Theme Gallery · {resolvedMode}</p>
        </header>

        <ThemeControls />

        <section className="theme-section" aria-labelledby="semantic-colors-title">
          <h2 id="semantic-colors-title">رنگ‌های Semantic</h2>
          <div className="swatch-grid">
            {colorEntries.map(([key, label]) => (
              <div className="swatch-item" key={key}>
                <div className="color-box" style={{ backgroundColor: tokens.color[key] }} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="theme-section" aria-labelledby="mini-app-colors-title">
          <h2 id="mini-app-colors-title">رنگ مینی‌اپ‌ها</h2>
          <div className="nav-chip-row">
            {navItems.map(({ key, label }) => (
              <span
                key={key}
                className="nav-chip"
                style={{
                  backgroundColor: tokens.color.nav[key as keyof ColorTokens['nav']],
                  color:
                    tokens.color.nav[
                      `on${key.charAt(0).toUpperCase()}${key.slice(1)}` as keyof ColorTokens['nav']
                    ],
                }}
              >
                {label}
              </span>
            ))}
          </div>
        </section>

        <section className="theme-section" aria-labelledby="typography-title">
          <h2 id="typography-title">Typography</h2>
          <p className="type-display">نمایش Display</p>
          <p className="type-title">نمایش Title</p>
          <p className="type-body">نمایش Body برای متن‌های روزمره</p>
          <p className="type-caption">نمایش Caption</p>
        </section>

        <section className="theme-section" aria-labelledby="spacing-title">
          <h2 id="spacing-title">Spacing</h2>
          <div className="spacing-list">
            {Object.entries(tokens.spacing).map(([key, value]) => (
              <div className="spacing-item" key={key}>
                <span>
                  {key} · {value}
                </span>
                <span className="spacing-track">
                  <span className="spacing-bar" style={{ width: value }} />
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="theme-section" aria-labelledby="radius-title">
          <h2 id="radius-title">Radius</h2>
          <div className="radius-row">
            {Object.entries(tokens.radius).map(([key, value]) => (
              <div className="radius-item" key={key}>
                <span className="radius-box" style={{ borderRadius: Math.min(value, 40) }} />
                <span>{key}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="theme-section" aria-labelledby="elevation-title">
          <h2 id="elevation-title">Elevation</h2>
          <div className="elevation-row">
            {Object.entries(tokens.elevation).map(([key, value]) => (
              <div
                className="elevation-box"
                key={key}
                style={{
                  boxShadow:
                    value === 0
                      ? 'none'
                      : `0 ${value * 2}px ${value * 5}px ${tokens.color.overlay}`,
                }}
              >
                {key}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
