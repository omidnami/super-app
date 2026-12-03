import { useContext, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { LinearGradient } from 'expo-linear-gradient'
import { mixColors } from '@superapp/design-tokens'
import { Text } from './text'
import { useTheme } from '@superapp/theme'
import layout from '../src/shell-layout.json'

export interface ModuleAppBarProps {
  title: string
  subtitle?: string
  icon?: ReactNode
  actions?: ReactNode
}

export function ModuleAppBar({ title, subtitle, icon, actions }: ModuleAppBarProps) {
  const { tokens } = useTheme()
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0 }
  return (
    <View
      accessibilityRole="header"
      style={[
        styles.appBar,
        {
          paddingTop: insets.top + 8,
          backgroundColor: tokens.color.surface,
          borderBottomColor: tokens.color.border,
        },
      ]}
    >
      <View style={styles.appBarBrand}>
        {icon ? (
          <View
            style={[
              styles.appBarIcon,
              {
                backgroundColor: mixColors(tokens.color.primary, tokens.color.surface, 0.87),
              },
            ]}
          >
            {icon}
          </View>
        ) : null}
        <View style={styles.appBarCopy}>
          <Text numberOfLines={1} style={[styles.appBarTitle, { color: tokens.color.textPrimary }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              style={[styles.appBarSubtitle, { color: tokens.color.textTertiary }]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {actions ? <View style={styles.appBarActions}>{actions}</View> : null}
    </View>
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
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={[styles.eyebrow, { color: tokens.color.textTertiary }]}>{eyebrow}</Text>
        <Text style={[styles.headingTitle, { color: tokens.color.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.headingSubtitle, { color: tokens.color.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children ? <View style={styles.headingActions}>{children}</View> : null}
    </View>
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
  const { tokens } = useTheme()
  return (
    <LinearGradient
      colors={layout.dashboard.heroGradient as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.hero,
        {
          borderRadius: layout.dashboard.heroRadius,
          shadowColor: tokens.color.overlay,
        },
      ]}
      accessibilityLabel={label}
    >
      <View style={[styles.heroOrb, styles.heroOrbOne]} />
      <View style={[styles.heroOrb, styles.heroOrbTwo]} />
      <View style={styles.heroCopy}>
        <Text style={styles.heroLabel}>{label}</Text>
        <Text style={styles.heroTitle}>{title}</Text>
        {description ? <Text style={styles.heroDescription}>{description}</Text> : null}
        {stats.length > 0 ? (
          <View style={styles.heroStats}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{stat.value}</Text>
                <Text style={styles.heroStatLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {footer}
      </View>
      {icon ? (
        <View
          style={styles.heroArt}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.heroArtRingOuter} />
          <View style={styles.heroArtRingInner} />
          {icon}
        </View>
      ) : null}
    </LinearGradient>
  )
}

export interface ModulePanelProps {
  title?: string
  caption?: string
  action?: ReactNode
  children: ReactNode
}

export function ModulePanel({ title, caption, action, children }: ModulePanelProps) {
  const { tokens } = useTheme()
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: tokens.color.surface, shadowColor: tokens.color.overlay },
      ]}
    >
      {title || action ? (
        <View style={styles.panelHeading}>
          <View style={styles.panelHeadingCopy}>
            {title ? (
              <Text style={[styles.panelTitle, { color: tokens.color.textPrimary }]}>{title}</Text>
            ) : null}
            {caption ? (
              <Text style={[styles.panelCaption, { color: tokens.color.textTertiary }]}>
                {caption}
              </Text>
            ) : null}
          </View>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  )
}

export function ModuleSectionTitle({
  title,
  icon,
  caption,
}: {
  title: string
  icon?: ReactNode
  caption?: string
}) {
  const { tokens } = useTheme()
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.sectionTitleCopy}>
        {icon}
        <Text style={[styles.sectionTitleText, { color: tokens.color.textPrimary }]}>{title}</Text>
      </View>
      {caption ? (
        <Text style={[styles.sectionTitleCaption, { color: tokens.color.textTertiary }]}>
          {caption}
        </Text>
      ) : null}
    </View>
  )
}

const appBarStyles = StyleSheet.create({
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  appBarBrand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  appBarIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  appBarCopy: { flex: 1, minWidth: 0, gap: 1 },
  appBarTitle: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  appBarSubtitle: { fontSize: 10, textAlign: 'right' },
  appBarActions: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
})

const styles = StyleSheet.create({
  ...appBarStyles,
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headingCopy: { gap: 4, flexShrink: 1 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, textAlign: 'right' },
  headingTitle: { fontSize: 24, lineHeight: 34, fontWeight: '800', textAlign: 'right' },
  headingSubtitle: { fontSize: 12, lineHeight: 22, textAlign: 'right' },
  headingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  hero: {
    minHeight: 184,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    padding: 20,
    overflow: 'hidden',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  heroCopy: { flex: 1, gap: 5, zIndex: 2 },
  heroLabel: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'right',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 32,
    fontWeight: '800',
    textAlign: 'right',
  },
  heroDescription: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    lineHeight: 20,
    textAlign: 'right',
  },
  heroStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  heroStat: {
    minWidth: 78,
    gap: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroStatValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', textAlign: 'right' },
  heroStatLabel: { color: 'rgba(255,255,255,0.76)', fontSize: 9, textAlign: 'right' },
  heroArt: {
    width: 104,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  heroArtRingOuter: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  heroArtRingInner: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroOrb: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroOrbOne: { width: 190, height: 190, top: -100, right: '28%' },
  heroOrbTwo: { width: 130, height: 130, bottom: -74, left: '6%' },
  panel: {
    gap: 10,
    padding: 14,
    borderRadius: 20,
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  panelHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  panelHeadingCopy: { gap: 2, flexShrink: 1 },
  panelTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  panelCaption: { fontSize: 10, textAlign: 'right' },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitleCopy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitleText: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  sectionTitleCaption: { fontSize: 10, textAlign: 'right' },
})
