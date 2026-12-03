import { ChevronLeft, Home, MessageCircle, Sparkles, UserRound } from 'lucide-react'
import { useTheme } from '@superapp/theme'
import layout from '../src/shell-layout.json'
import { DEFAULT_NAVIGATION_ITEMS, moduleColor, moduleOnColor } from '../src/module'
import type {
  ActionBarProps,
  DesktopSidebarProps,
  HeaderProps,
  MiniAppHeaderProps,
  MiniAppShellProps,
  MobileNavigationProps,
  ScreenProps,
} from '../src/types'

export function Screen({ children, scroll = false, accessibilityLabel }: ScreenProps) {
  const { tokens } = useTheme()
  return (
    <main
      aria-label={accessibilityLabel}
      className={`ui-screen ${scroll ? 'ui-screen-scroll' : ''}`}
      style={{ background: tokens.color.background, color: tokens.color.textPrimary }}
    >
      {children}
    </main>
  )
}

export function Header({ title, subtitle, leading, trailing }: HeaderProps) {
  const { tokens } = useTheme()
  return (
    <header className="ui-header" style={{ borderBottomColor: tokens.color.border }}>
      {leading}
      <div className="ui-header-content">
        <strong style={{ color: tokens.color.textPrimary }}>{title}</strong>
        {subtitle ? <span style={{ color: tokens.color.textTertiary }}>{subtitle}</span> : null}
      </div>
      {trailing}
    </header>
  )
}

export function MiniAppHeader({ module, title, subtitle, trailing }: MiniAppHeaderProps) {
  const { tokens } = useTheme()
  return (
    <header
      className="ui-mini-header"
      style={{ background: moduleColor(tokens, module), color: moduleOnColor(tokens, module) }}
    >
      <div className="ui-header-content">
        <strong>{title}</strong>
        {subtitle ? <span>{subtitle}</span> : null}
      </div>
      {trailing}
    </header>
  )
}

function navigationIcon(module: string, size: number, color: string) {
  if (module === 'superapp') return <Home size={size} color={color} />
  if (module === 'messaging') return <MessageCircle size={size} color={color} />
  return <UserRound size={size} color={color} />
}

export function ActionBar({
  brandName = 'سوپرآپ',
  brandTagline = 'SuperApp',
  profileName = 'کاربر مهمان',
  profileRole = 'مدیر سیستم',
  onBrandPress,
  onProfilePress,
}: ActionBarProps) {
  const { tokens } = useTheme()
  const brand = (
    <>
      <span
        className="ui-action-bar-logo"
        style={{
          background: `linear-gradient(135deg, ${layout.brand.gradient.join(', ')})`,
          width: layout.brand.logoSize,
          height: layout.brand.logoSize,
        }}
      >
        <Sparkles size={Math.round(layout.brand.logoSize * 0.5)} color="#FFFFFF" />
      </span>
      <span className="ui-action-bar-brand-copy">
        <strong style={{ color: tokens.color.textPrimary }}>{brandName}</strong>
        <small style={{ color: tokens.color.textTertiary }}>{brandTagline}</small>
      </span>
    </>
  )
  return (
    <header
      className="ui-action-bar"
      style={{
        borderRadius: layout.actionBar.radius,
        marginInline: layout.actionBar.margin,
        marginTop: `calc(${layout.actionBar.margin}px + env(safe-area-inset-top))`,
        marginBottom: 0,
      }}
    >
      {onBrandPress ? (
        <button
          type="button"
          className="ui-action-bar-brand"
          aria-label={`${brandName}، صفحه اصلی`}
          onClick={onBrandPress}
        >
          {brand}
        </button>
      ) : (
        <div className="ui-action-bar-brand">{brand}</div>
      )}
      <div className="ui-action-bar-spacer" />
      <button
        type="button"
        className="ui-action-bar-profile"
        aria-label={`حساب کاربری ${profileName}`}
        onClick={onProfilePress}
      >
        <span
          className="ui-action-bar-avatar"
          style={{
            background: tokens.color.surfaceMuted,
            color: tokens.color.textPrimary,
          }}
        >
          {profileName.slice(0, 1)}
        </span>
        <span className="ui-action-bar-profile-copy">
          <strong style={{ color: tokens.color.textPrimary }}>{profileName}</strong>
          <small style={{ color: tokens.color.textTertiary }}>{profileRole}</small>
        </span>
        <ChevronLeft size={16} color={tokens.color.textTertiary} />
      </button>
    </header>
  )
}

export function MobileNavigation({
  activeModule,
  onModuleChange,
  items = DEFAULT_NAVIGATION_ITEMS,
}: MobileNavigationProps) {
  const { tokens } = useTheme()
  return (
    <nav
      className="ui-mobile-nav"
      aria-label="ناوبری اصلی"
      style={{
        borderRadius: layout.bottomNavigation.radius,
      }}
    >
      {items.map((item) => {
        const selected = item.module === activeModule
        const color = moduleColor(tokens, item.module)
        const center = item.module === 'messaging'
        const currentColor = center ? layout.brand.accent : color
        const iconSize = center
          ? layout.bottomNavigation.centerIconSize
          : layout.bottomNavigation.sideIconSize
        const targetSize = center
          ? layout.bottomNavigation.centerTargetSize
          : layout.bottomNavigation.sideTargetSize
        return (
          <button
            key={item.module}
            type="button"
            className={center ? 'ui-mobile-nav-item ui-mobile-nav-center' : 'ui-mobile-nav-item'}
            aria-label={item.label}
            aria-pressed={selected}
            onClick={() => onModuleChange(item.module)}
            style={{ borderRadius: layout.bottomNavigation.itemRadius }}
          >
            <span
              className="ui-nav-icon"
              style={{
                background: center || selected ? currentColor : tokens.color.surfaceMuted,
                color:
                  center || selected
                    ? center
                      ? '#FFFFFF'
                      : moduleOnColor(tokens, item.module)
                    : tokens.color.textTertiary,
                width: targetSize,
                height: targetSize,
                border: 0,
                borderRadius: center
                  ? layout.bottomNavigation.itemRadius + 2
                  : layout.bottomNavigation.itemRadius,
              }}
            >
              {navigationIcon(item.module, iconSize, 'currentColor')}
            </span>
            <span
              style={{
                color: center
                  ? currentColor
                  : selected
                    ? tokens.color.textPrimary
                    : tokens.color.textTertiary,
                fontSize: layout.bottomNavigation.labelFontSize,
              }}
            >
              {item.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

export function DesktopSidebar({
  activeModule,
  onModuleChange,
  items = DEFAULT_NAVIGATION_ITEMS,
  title = 'Superapp',
}: DesktopSidebarProps) {
  const { tokens } = useTheme()
  return (
    <nav
      className="ui-sidebar"
      aria-label="ناوبری جانبی"
      style={{ background: tokens.color.surface }}
    >
      <strong style={{ color: tokens.color.textPrimary }}>{title}</strong>
      {items.map((item) => {
        const selected = item.module === activeModule
        return (
          <button
            key={item.module}
            type="button"
            aria-label={item.label}
            aria-pressed={selected}
            onClick={() => onModuleChange(item.module)}
            style={{ background: selected ? tokens.color.surfaceMuted : 'transparent' }}
          >
            <span
              className="ui-nav-icon"
              style={{
                background: moduleColor(tokens, item.module),
                color: moduleOnColor(tokens, item.module),
              }}
            >
              {navigationIcon(item.module, 22, 'currentColor')}
            </span>
            <span
              style={{ color: selected ? tokens.color.textPrimary : tokens.color.textSecondary }}
            >
              {item.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

export function MiniAppShell({
  module,
  title,
  subtitle,
  children,
  appBar,
  navigation,
  mobileNavigation,
  showHeader = true,
  trailing,
}: MiniAppShellProps) {
  const { tokens } = useTheme()
  return (
    <div className={`ui-shell ui-shell-${module}`} style={{ background: tokens.color.background }}>
      {appBar}
      <div className="ui-shell-row">
        {navigation}
        <div className="ui-shell-content">
          {showHeader ? (
            <MiniAppHeader module={module} title={title} subtitle={subtitle} trailing={trailing} />
          ) : null}
          <div className="ui-shell-body">{children}</div>
        </div>
      </div>
      {mobileNavigation}
    </div>
  )
}

export const SuperAppNavigation = MobileNavigation

export function AppShell({
  module,
  title,
  subtitle,
  children,
  activeModule,
  onModuleChange,
}: MiniAppShellProps & {
  activeModule: MiniAppShellProps['module']
  onModuleChange: (module: MiniAppShellProps['module']) => void
}) {
  return (
    <MiniAppShell
      module={module}
      title={title}
      subtitle={subtitle}
      showHeader={false}
      appBar={
        <ActionBar
          brandName="سوپرآپ"
          brandTagline="SuperApp"
          profileName="کاربر مهمان"
          profileRole="مدیر سیستم"
          onBrandPress={() => onModuleChange('superapp')}
          onProfilePress={() => onModuleChange('account')}
        />
      }
      navigation={<DesktopSidebar activeModule={activeModule} onModuleChange={onModuleChange} />}
      mobileNavigation={
        <MobileNavigation activeModule={activeModule} onModuleChange={onModuleChange} />
      }
    >
      {children}
    </MiniAppShell>
  )
}
