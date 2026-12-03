import type { ReactNode } from 'react'
import { MoreVertical } from 'lucide-react'
import { useTheme } from '@superapp/theme'
import layout from '../src/shell-layout.json'

export interface ModuleAppBarProps {
  title: string
  subtitle?: string
  icon?: ReactNode
  actions?: ReactNode
  menu?: ReactNode
  menuLabel?: string
  mobileOnly?: boolean
}

export function ModuleAppBar({
  title,
  subtitle,
  icon,
  actions,
  menu,
  menuLabel = 'گزینه‌های بیشتر',
  mobileOnly = false,
}: ModuleAppBarProps) {
  const { tokens } = useTheme()
  return (
    <header
      className={`module-app-bar${mobileOnly ? ' module-app-bar-mobile' : ''}`}
      style={{ borderBottomColor: tokens.color.border }}
    >
      <div className="module-app-bar-brand">
        {icon ? (
          <span
            className="module-app-bar-icon"
            style={{
              background: `color-mix(in srgb, ${tokens.color.primary} 13%, ${tokens.color.surface})`,
              color: tokens.color.primary,
            }}
          >
            {icon}
          </span>
        ) : null}
        <div className="module-app-bar-copy">
          <strong style={{ color: tokens.color.textPrimary }}>{title}</strong>
          {subtitle ? <span style={{ color: tokens.color.textTertiary }}>{subtitle}</span> : null}
        </div>
      </div>
      {actions || menu ? (
        <div className="module-app-bar-actions">
          {actions}
          {menu ? (
            <details className="module-app-menu">
              <summary
                aria-label={menuLabel}
                style={{
                  background: tokens.color.surfaceMuted,
                  color: tokens.color.textSecondary,
                }}
              >
                <MoreVertical size={19} />
              </summary>
              <div
                className="module-app-menu-panel"
                style={{
                  background: tokens.color.surfaceElevated,
                  borderColor: tokens.color.border,
                }}
              >
                {menu}
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}

export interface ModuleHeadingProps {
  eyebrow: string
  title: string
  subtitle?: string
  children?: ReactNode
}

export function ModuleHeading({ eyebrow, title, subtitle, children }: ModuleHeadingProps) {
  const { tokens } = useTheme()
  return (
    <header className="module-heading">
      <div className="module-heading-copy">
        <span className="module-eyebrow" style={{ color: tokens.color.textTertiary }}>
          {eyebrow}
        </span>
        <h2 style={{ color: tokens.color.textPrimary }}>{title}</h2>
        {subtitle ? <p style={{ color: tokens.color.textSecondary }}>{subtitle}</p> : null}
      </div>
      {children ? <div className="module-heading-actions">{children}</div> : null}
    </header>
  )
}

export interface ModuleHeroStat {
  label: string
  value: ReactNode
}

export interface ModuleHeroProps {
  label: string
  title: ReactNode
  description?: string
  icon?: ReactNode
  stats?: ModuleHeroStat[]
  footer?: ReactNode
}

export function ModuleHero({
  label,
  title,
  description,
  icon,
  stats = [],
  footer,
}: ModuleHeroProps) {
  return (
    <section
      className="module-hero"
      aria-label={label}
      style={{
        background: `linear-gradient(135deg, ${layout.dashboard.heroGradient.join(', ')})`,
        borderRadius: layout.dashboard.heroRadius,
      }}
    >
      <span className="module-hero-orb module-hero-orb-one" aria-hidden="true" />
      <span className="module-hero-orb module-hero-orb-two" aria-hidden="true" />
      <div className="module-hero-copy">
        <span className="module-hero-label">{label}</span>
        <strong className="module-hero-title">{title}</strong>
        {description ? <p>{description}</p> : null}
        {stats.length > 0 ? (
          <div className="module-hero-stats">
            {stats.map((stat) => (
              <span key={stat.label} className="module-hero-stat">
                <strong>{stat.value}</strong>
                <small>{stat.label}</small>
              </span>
            ))}
          </div>
        ) : null}
        {footer}
      </div>
      {icon ? (
        <div className="module-hero-art" aria-hidden="true">
          {icon}
        </div>
      ) : null}
    </section>
  )
}

export function ModulePanel({
  title,
  caption,
  action,
  children,
  className = '',
}: {
  title?: string
  caption?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const { tokens } = useTheme()
  return (
    <section className={`module-panel ${className}`.trim()}>
      {title || action ? (
        <header className="module-panel-heading">
          <div>
            {title ? <h3 style={{ color: tokens.color.textPrimary }}>{title}</h3> : null}
            {caption ? <p style={{ color: tokens.color.textTertiary }}>{caption}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  )
}
