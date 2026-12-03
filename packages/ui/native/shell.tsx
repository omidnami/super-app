import { useContext, useEffect, useRef } from 'react'
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'

import { Text } from './text'
import { LinearGradient } from 'expo-linear-gradient'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import Home from 'lucide-react-native/icons/home'
import MessageCircle from 'lucide-react-native/icons/message-circle'
import Sparkles from 'lucide-react-native/icons/sparkles'
import UserRound from 'lucide-react-native/icons/user-round'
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

const zeroInsets = { top: 0, right: 0, bottom: 0, left: 0 }

function useShellInsets() {
  return useContext(SafeAreaInsetsContext) ?? zeroInsets
}

export function Screen({ children, scroll = false, accessibilityLabel }: ScreenProps) {
  const { tokens } = useTheme()
  const content = scroll ? (
    <ScrollView contentContainerStyle={[styles.screenContent, { padding: tokens.spacing.lg }]}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, { padding: tokens.spacing.lg }]}>{children}</View>
  )
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[styles.screen, { backgroundColor: tokens.color.background }]}
    >
      {content}
    </View>
  )
}

export function Header({ title, subtitle, leading, trailing }: HeaderProps) {
  const { tokens } = useTheme()
  return (
    <View
      accessibilityRole="header"
      style={[styles.header, { borderBottomColor: tokens.color.border }]}
    >
      {leading}
      <View style={styles.headerContent}>
        <Text style={[styles.headerTitle, { color: tokens.color.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.headerSubtitle, { color: tokens.color.textTertiary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  )
}

export function MiniAppHeader({ module, title, subtitle, trailing }: MiniAppHeaderProps) {
  const { tokens } = useTheme()
  const color = moduleColor(tokens, module)
  const onColor = moduleOnColor(tokens, module)
  return (
    <View accessibilityRole="header" style={[styles.miniHeader, { backgroundColor: color }]}>
      <View style={styles.headerContent}>
        <Text style={[styles.headerTitle, { color: onColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.headerSubtitle, { color: onColor }]}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
    </View>
  )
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
  const insets = useShellInsets()
  const brandContent = (
    <>
      <LinearGradient
        colors={layout.brand.gradient as [string, string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.actionBarLogo,
          { width: layout.brand.logoSize, height: layout.brand.logoSize },
        ]}
      >
        <Sparkles color="#FFFFFF" size={Math.round(layout.brand.logoSize * 0.5)} />
      </LinearGradient>
      <View>
        <Text
          style={{
            color: tokens.color.textPrimary,
            fontSize: layout.actionBar.brandNameFontSize,
            fontWeight: '800',
          }}
        >
          {brandName}
        </Text>
        <Text style={{ color: tokens.color.textTertiary, fontSize: 11 }}>{brandTagline}</Text>
      </View>
    </>
  )
  return (
    <View
      accessibilityRole="header"
      style={[
        styles.actionBar,
        {
          backgroundColor: tokens.color.surface,
          borderRadius: layout.actionBar.radius,
          marginTop: insets.top + layout.actionBar.margin,
          marginBottom: 0,
          shadowColor: tokens.color.overlay,
        },
      ]}
    >
      {onBrandPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${brandName}، صفحه اصلی`}
          onPress={onBrandPress}
          style={styles.actionBarBrand}
        >
          {brandContent}
        </Pressable>
      ) : (
        <View style={styles.actionBarBrand}>{brandContent}</View>
      )}
      <View style={styles.actionBarSpacer} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`حساب کاربری ${profileName}`}
        onPress={onProfilePress}
        style={styles.actionBarProfile}
      >
        <View
          style={[
            styles.actionBarAvatar,
            {
              backgroundColor: tokens.color.surfaceMuted,
              borderRadius: layout.actionBar.profileAvatarSize / 2,
            },
          ]}
        >
          <Text style={{ color: tokens.color.textPrimary, fontWeight: '800' }}>
            {profileName.slice(0, 1)}
          </Text>
        </View>
        <View>
          <Text
            style={{
              color: tokens.color.textPrimary,
              fontSize: layout.actionBar.profileNameFontSize,
              fontWeight: '700',
            }}
          >
            {profileName}
          </Text>
          <Text style={{ color: tokens.color.textTertiary, fontSize: 10 }}>{profileRole}</Text>
        </View>
        <ChevronLeft color={tokens.color.textTertiary} size={16} />
      </Pressable>
    </View>
  )
}

function navigationIcon(module: string, size: number, color: string) {
  if (module === 'superapp') return <Home color={color} size={size} />
  if (module === 'messaging') return <MessageCircle color={color} size={size} />
  return <UserRound color={color} size={size} />
}

export function MobileNavigation({
  activeModule,
  onModuleChange,
  items = DEFAULT_NAVIGATION_ITEMS,
}: MobileNavigationProps) {
  const { tokens } = useTheme()
  const { width } = useWindowDimensions()
  const insets = useShellInsets()
  const navWidth = Math.min(300, width - 20)
  return (
    <View
      role="navigation"
      accessibilityLabel="ناوبری اصلی"
      style={[
        styles.bottomNav,
        {
          backgroundColor: tokens.color.surface,
          borderRadius: layout.bottomNavigation.radius,
          left: (width - navWidth) / 2,
          width: navWidth,
          bottom: insets.bottom + layout.bottomNavigation.margin,
          shadowColor: tokens.color.overlay,
        },
      ]}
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
          <Pressable
            key={item.module}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => onModuleChange(item.module)}
            style={[
              styles.navItem,
              {
                borderRadius: layout.bottomNavigation.itemRadius,
                minHeight: targetSize,
                minWidth: targetSize,
              },
              center ? styles.navItemCenter : null,
            ]}
          >
            <View
              style={[
                styles.navIcon,
                {
                  backgroundColor: center || selected ? currentColor : tokens.color.surfaceMuted,
                  borderRadius: center
                    ? layout.bottomNavigation.itemRadius + 2
                    : layout.bottomNavigation.itemRadius,
                  height: targetSize,
                  width: targetSize,
                },
                center ? styles.navIconCenter : null,
              ]}
            >
              {navigationIcon(
                item.module,
                iconSize,
                center
                  ? '#FFFFFF'
                  : selected
                    ? moduleOnColor(tokens, item.module)
                    : tokens.color.textTertiary,
              )}
            </View>
            <Text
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
            </Text>
          </Pressable>
        )
      })}
    </View>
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
    <View
      role="navigation"
      accessibilityLabel="ناوبری جانبی"
      style={[
        styles.sidebar,
        { backgroundColor: tokens.color.surface, borderLeftColor: tokens.color.border },
      ]}
    >
      <Text style={[styles.sidebarTitle, { color: tokens.color.textPrimary }]}>{title}</Text>
      {items.map((item) => {
        const selected = item.module === activeModule
        const color = moduleColor(tokens, item.module)
        return (
          <Pressable
            key={item.module}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => onModuleChange(item.module)}
            style={[
              styles.sidebarItem,
              { backgroundColor: selected ? tokens.color.surfaceMuted : 'transparent' },
            ]}
          >
            <View style={[styles.navIcon, { backgroundColor: color }]}>
              {navigationIcon(item.module, 22, moduleOnColor(tokens, item.module))}
            </View>
            <Text
              style={{ color: selected ? tokens.color.textPrimary : tokens.color.textSecondary }}
            >
              {item.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function MiniAppShell({
  module,
  title,
  subtitle,
  children,
  appBar,
  navigation,
  showHeader = true,
  trailing,
}: MiniAppShellProps) {
  const { tokens } = useTheme()
  const insets = useShellInsets()
  const previousScreen = useRef({ module, title, subtitle })

  useEffect(() => {
    const previous = previousScreen.current
    if (previous.module === module && previous.title === title && previous.subtitle === subtitle)
      return
    previousScreen.current = { module, title, subtitle }
    AccessibilityInfo.announceForAccessibility(subtitle ? `${title}. ${subtitle}` : title)
  }, [module, subtitle, title])

  return (
    <View style={[styles.shell, { backgroundColor: tokens.color.background }]}>
      {appBar}
      <View style={styles.shellRow}>
        {navigation}
        <View style={styles.shellContent}>
          {showHeader ? (
            <MiniAppHeader module={module} title={title} subtitle={subtitle} trailing={trailing} />
          ) : null}
          <View
            style={{
              flex: 1,
              paddingHorizontal: tokens.spacing.lg,
              paddingTop: 6,
              paddingBottom: insets.bottom + 12,
            }}
          >
            {children}
          </View>
        </View>
      </View>
    </View>
  )
}

export const SuperAppNavigation = MobileNavigation

const styles = StyleSheet.create({
  screen: { flex: 1, direction: 'rtl' },
  screenContent: { flexGrow: 1 },
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerContent: { flex: 1, gap: 2 },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSubtitle: { fontSize: 11 },
  miniHeader: {
    minHeight: 72,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionBar: {
    direction: 'rtl',
    margin: layout.actionBar.margin,
    minHeight: 58,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.actionBar.gap,
    elevation: layout.bottomNavigation.margin,
    shadowColor: 'transparent',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  actionBarLogo: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: layout.brand.logoSize / 2,
  },
  actionBarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.actionBar.gap / 2,
  },
  actionBarSpacer: { flex: 1 },
  actionBarProfile: {
    minHeight: layout.actionBar.profileAvatarSize + layout.actionBar.padding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.actionBar.gap / 2,
  },
  actionBarAvatar: {
    width: layout.actionBar.profileAvatarSize,
    height: layout.actionBar.profileAvatarSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomNav: {
    direction: 'rtl',
    position: 'absolute',
    bottom: layout.bottomNavigation.margin,
    minHeight: layout.bottomNavigation.height,
    paddingHorizontal: layout.bottomNavigation.padding,
    paddingVertical: layout.bottomNavigation.padding / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 12,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 0,
  },
  navItemCenter: {
    position: 'absolute',
    top: -20,
    left: '50%',
    width: 58,
    marginLeft: -29,
    zIndex: 2,
  },
  navIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconCenter: {
    elevation: 8,
    shadowColor: layout.brand.accent,
    shadowOpacity: 0.32,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  sidebar: { width: 220, padding: 16, gap: 8 },
  sidebarTitle: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  sidebarItem: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shell: { flex: 1, direction: 'rtl' },
  shellRow: { flex: 1, flexDirection: 'row' },
  shellContent: { flex: 1 },
})
