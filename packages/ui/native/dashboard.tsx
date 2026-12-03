import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'

import { Text } from './text'
import { LinearGradient } from 'expo-linear-gradient'
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right'
import Bell from 'lucide-react-native/icons/bell'
import Calculator from 'lucide-react-native/icons/calculator'
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column'
import MessageCircle from 'lucide-react-native/icons/message-circle'
import Package from 'lucide-react-native/icons/package'
import RefreshCw from 'lucide-react-native/icons/refresh-cw'
import Settings from 'lucide-react-native/icons/settings'
import ShoppingBag from 'lucide-react-native/icons/shopping-bag'
import ShoppingCart from 'lucide-react-native/icons/shopping-cart'
import Ticket from 'lucide-react-native/icons/ticket'
import Users from 'lucide-react-native/icons/users'
import Wallet from 'lucide-react-native/icons/wallet'
import type { AdminNotification } from '@superapp/chat-contracts'
import { ensureContrast, mixColors } from '@superapp/design-tokens'
import { useTheme } from '@superapp/theme'
import { formatPersianDateTime } from '../src/format'
import layout from '../src/shell-layout.json'
import type { DashboardHomeProps, NotificationInboxPreview } from '../src/types'

const emptyInbox: NotificationInboxPreview = {
  items: [],
  status: 'ready',
  unreadCount: 0,
}

export function DashboardHome({
  onOpenCrm,
  onOpenShop,
  onOpenMessaging,
  onOpenAccounting,
  onOpenSettings,
  notifications = emptyInbox,
}: DashboardHomeProps) {
  const { tokens } = useTheme()
  const notificationItems = notifications.items.slice(0, 8)
  const showInitialLoading = notifications.status === 'loading' && notificationItems.length === 0
  const showInitialError = notifications.status === 'error' && notificationItems.length === 0

  const notificationVisual = (notification: AdminNotification) => {
    let Icon = Bell
    if (/order|cart/i.test(notification.code)) Icon = ShoppingCart
    else if (/ticket|support/i.test(notification.code)) Icon = Ticket
    else if (/comment|faq|question/i.test(notification.code)) Icon = MessageCircle
    else if (/stock|inventory|product/i.test(notification.code)) Icon = Package
    else if (/wallet|installment|payment/i.test(notification.code)) Icon = Wallet

    const tone =
      notification.priority === 'urgent'
        ? tokens.color.danger
        : notification.priority === 'important'
          ? tokens.color.warning
          : tokens.color.primary
    return { Icon, tone }
  }
  const services = [
    { id: 'crm', label: 'مخاطبین', Icon: Users, tone: tokens.color.danger, onPress: onOpenCrm },
    {
      id: 'shop',
      label: 'فروشگاه',
      Icon: ShoppingBag,
      tone: tokens.color.warning,
      onPress: onOpenShop,
    },
    {
      id: 'messaging',
      label: 'پیام‌رسان',
      Icon: MessageCircle,
      tone: tokens.color.info,
      onPress: onOpenMessaging,
    },
    {
      id: 'accounting',
      label: 'حسابداری',
      Icon: Calculator,
      tone: tokens.color.success,
      onPress: onOpenAccounting,
    },
    {
      id: 'reports',
      label: 'گزارش‌ها',
      Icon: ChartNoAxesColumn,
      tone: tokens.color.primary,
      onPress: onOpenAccounting,
    },
    {
      id: 'settings',
      label: 'تنظیمات',
      Icon: Settings,
      tone: tokens.color.textSecondary,
      onPress: onOpenSettings,
    },
  ]

  return (
    <View accessibilityLabel="صفحه اصلی سوپرآپ" style={styles.home}>
      <View style={styles.greeting}>
        <View style={styles.greetingCopy}>
          <Text style={[styles.eyebrow, { color: tokens.color.textTertiary }]}>شنبه، ۹ آذر</Text>
          <Text style={[styles.greetingTitle, { color: tokens.color.textPrimary }]}>
            سلام، کاربر مهمان
          </Text>
          <Text style={[styles.greetingSubtitle, { color: tokens.color.textSecondary }]}>
            امروز چه کاری را شروع می‌کنیم؟
          </Text>
        </View>
        <View style={[styles.livePill, { backgroundColor: tokens.color.surfaceMuted }]}>
          <View style={[styles.liveDot, { backgroundColor: tokens.color.success }]} />
          <Text style={{ color: tokens.color.textSecondary, fontSize: 10 }}>آنلاین</Text>
        </View>
      </View>

      <View
        style={[
          styles.servicesCard,
          {
            backgroundColor: tokens.color.surface,
            shadowColor: tokens.color.overlay,
          },
        ]}
      >
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: tokens.color.textPrimary }]}>
            خدمات سوپرآپ
          </Text>
          <Text style={{ color: tokens.color.textTertiary, fontSize: 9 }}>همهٔ ابزارها</Text>
        </View>
        <View style={styles.servicesGrid}>
          {services.map(({ id, label, Icon, tone, onPress }) => {
            const background = mixColors(tone, tokens.color.surface, 0.88)
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={onPress}
                style={styles.service}
              >
                <View style={[styles.serviceIcon, { backgroundColor: background }]}>
                  <Icon color={ensureContrast(tone, background, 4.5)} size={21} />
                </View>
                <Text style={[styles.serviceLabel, { color: tokens.color.textPrimary }]}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      <LinearGradient
        colors={layout.dashboard.heroGradient as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.promo, { borderRadius: layout.dashboard.heroRadius }]}
      >
        <View style={styles.promoArt}>
          <View style={[styles.promoArtTile, styles.promoArtTileOne]}>
            <MessageCircle color="#FFFFFF" size={19} />
          </View>
          <View style={[styles.promoArtTile, styles.promoArtTileTwo]}>
            <ShoppingBag color="#FFFFFF" size={19} />
          </View>
          <View style={[styles.promoArtTile, styles.promoArtTileThree]}>
            <Calculator color="#FFFFFF" size={19} />
          </View>
        </View>
        <View style={styles.promoCopy}>
          <Text style={styles.promoTitle}>کسب‌وکارت را راحت و مطمئن مدیریت کن</Text>
          <Text style={styles.promoSubtitle}>سفارش‌ها، پیام‌ها و حساب‌ها، همه در یک‌جا.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenAccounting}
            style={styles.promoButton}
          >
            <Text style={styles.promoButtonText}>مشاهده گزارش‌ها</Text>
            <ArrowUpRight color={layout.brand.accent} size={13} />
          </Pressable>
        </View>
      </LinearGradient>

      <View
        accessibilityLabel="اعلان‌های مدیر"
        style={[
          styles.notificationsCard,
          {
            backgroundColor: tokens.color.surface,
            borderRadius: layout.dashboard.quickCardRadius,
            shadowColor: tokens.color.overlay,
          },
        ]}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.notificationsHeading}>
            <Bell color={tokens.color.textSecondary} size={15} />
            <Text style={[styles.sectionTitle, { color: tokens.color.textPrimary }]}>
              اعلان‌های مدیر
            </Text>
          </View>
          <View style={styles.notificationTools}>
            <View
              style={[
                styles.notificationCount,
                {
                  backgroundColor:
                    notifications.unreadCount > 0
                      ? mixColors(tokens.color.primary, tokens.color.surface, 0.88)
                      : tokens.color.surfaceMuted,
                },
              ]}
            >
              <Text
                style={[
                  styles.notificationCountText,
                  {
                    color:
                      notifications.unreadCount > 0
                        ? tokens.color.primary
                        : tokens.color.textTertiary,
                  },
                ]}
              >
                {notifications.unreadCount > 0
                  ? `${notifications.unreadCount.toLocaleString('fa-IR')} خوانده‌نشده`
                  : 'همه خوانده شده'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="تازه‌سازی اعلان‌ها"
              onPress={notifications.onRefresh}
              disabled={notifications.status === 'loading' || notifications.isRefreshing}
              style={[styles.notificationRefresh, { backgroundColor: tokens.color.surfaceMuted }]}
            >
              {notifications.isRefreshing ? (
                <ActivityIndicator size="small" color={tokens.color.primary} />
              ) : (
                <RefreshCw color={tokens.color.textSecondary} size={14} />
              )}
            </Pressable>
          </View>
        </View>

        {notifications.error && !showInitialError ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.notificationsInlineError,
              { backgroundColor: mixColors(tokens.color.danger, tokens.color.surface, 0.9) },
            ]}
          >
            <Text style={{ color: tokens.color.danger, fontSize: 10 }}>{notifications.error}</Text>
          </View>
        ) : null}

        {showInitialLoading ? (
          <View style={styles.notificationsState}>
            <ActivityIndicator size="small" color={tokens.color.primary} />
            <Text style={[styles.notificationsStateText, { color: tokens.color.textTertiary }]}>
              در حال دریافت اعلان‌ها…
            </Text>
          </View>
        ) : showInitialError ? (
          <View style={styles.notificationsState}>
            <Text
              style={[
                styles.notificationsStateText,
                { color: tokens.color.danger, textAlign: 'center' },
              ]}
            >
              {notifications.error ?? 'دریافت اعلان‌ها ناموفق بود.'}
            </Text>
            {notifications.onRefresh ? (
              <Pressable
                accessibilityRole="button"
                onPress={notifications.onRefresh}
                style={[styles.notificationsRetry, { backgroundColor: tokens.color.surfaceMuted }]}
              >
                <Text style={{ color: tokens.color.primary, fontSize: 10, fontWeight: '700' }}>
                  تلاش دوباره
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : notificationItems.length === 0 ? (
          <View style={styles.notificationsState}>
            <Text style={[styles.notificationsStateText, { color: tokens.color.textTertiary }]}>
              اعلان جدیدی برای نمایش وجود ندارد.
            </Text>
          </View>
        ) : (
          <View style={styles.notificationsList}>
            {notificationItems.map((notification) => {
              const { Icon, tone } = notificationVisual(notification)
              const background = mixColors(tone, tokens.color.surface, 0.9)
              const unreadBackground = mixColors(tokens.color.primary, tokens.color.surface, 0.94)
              const priorityLabel =
                notification.priority === 'urgent'
                  ? 'فوری'
                  : notification.priority === 'important'
                    ? 'مهم'
                    : null
              const priorityTone =
                notification.priority === 'urgent' ? tokens.color.danger : tokens.color.warning
              const priorityBackground = mixColors(priorityTone, tokens.color.surface, 0.88)
              const titleWeight: '600' | '800' = notification.read_at ? '600' : '800'

              return (
                <Pressable
                  key={notification.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${notification.title}، ${
                    notification.read_at ? 'خوانده‌شده' : 'خوانده‌نشده'
                  }`}
                  onPress={() => notifications.onOpen?.(notification)}
                  style={[
                    styles.notificationRow,
                    {
                      backgroundColor: notification.read_at ? 'transparent' : unreadBackground,
                    },
                  ]}
                >
                  <View style={[styles.notificationIcon, { backgroundColor: background }]}>
                    <Icon color={ensureContrast(tone, background, 4.5)} size={16} />
                  </View>
                  <View style={styles.notificationCopy}>
                    <View style={styles.notificationTitleRow}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.notificationTitle,
                          { color: tokens.color.textPrimary, fontWeight: titleWeight },
                        ]}
                      >
                        {notification.title}
                      </Text>
                      {priorityLabel ? (
                        <Text
                          style={[
                            styles.notificationPriority,
                            {
                              backgroundColor: priorityBackground,
                              color: ensureContrast(priorityTone, priorityBackground, 4.5),
                            },
                          ]}
                        >
                          {priorityLabel}
                        </Text>
                      ) : null}
                      {notification.read_at ? null : (
                        <View
                          style={[
                            styles.notificationDot,
                            { backgroundColor: tokens.color.primary },
                          ]}
                        />
                      )}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.notificationBody, { color: tokens.color.textTertiary }]}
                    >
                      {notification.body}
                    </Text>
                    <Text style={[styles.notificationTime, { color: tokens.color.textTertiary }]}>
                      {formatPersianDateTime(notification.created_at)}
                    </Text>
                  </View>
                </Pressable>
              )
            })}
          </View>
        )}

        <View style={styles.notificationsFooter}>
          <Text style={[styles.notificationsFooterText, { color: tokens.color.textTertiary }]}>
            آخرین {notificationItems.length.toLocaleString('fa-IR')} اعلان
          </Text>
          <Text style={[styles.notificationsFooterText, { color: tokens.color.textTertiary }]}>
            اعلان‌های سیستم پلنت
          </Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  home: { gap: 18, paddingTop: 4, direction: 'rtl' },
  greeting: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  greetingCopy: { flex: 1, gap: 3 },
  eyebrow: { fontSize: 10 },
  greetingTitle: { fontSize: 23, fontWeight: '800', textAlign: 'right' },
  greetingSubtitle: { fontSize: 11, textAlign: 'right' },
  livePill: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  servicesCard: {
    padding: 14,
    borderRadius: 20,
    gap: 14,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  servicesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  service: { width: '30%', alignItems: 'center', gap: 6 },
  serviceIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceLabel: { fontSize: 10, fontWeight: '700', textAlign: 'center' },
  promo: {
    minHeight: 154,
    padding: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
  },
  promoCopy: { flex: 1, gap: 5 },
  promoTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 24,
    textAlign: 'right',
  },
  promoSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 10, textAlign: 'right' },
  promoButton: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  promoButtonText: { color: '#087A47', fontSize: 9, fontWeight: '800' },
  promoArt: { width: 94, height: 102, position: 'relative' },
  promoArtTile: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  promoArtTileOne: { top: 0, right: 22, transform: [{ rotate: '-9deg' }] },
  promoArtTileTwo: { bottom: 0, right: 0, transform: [{ rotate: '7deg' }] },
  promoArtTileThree: { bottom: 8, left: 0, transform: [{ rotate: '-5deg' }] },
  notificationsCard: {
    padding: 14,
    gap: 7,
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  notificationsHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  notificationTools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  notificationCount: {
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  notificationCountText: { fontSize: 9, fontWeight: '800' },
  notificationRefresh: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  notificationsList: { gap: 2 },
  notificationsInlineError: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  notificationRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 7,
    paddingVertical: 7,
    borderRadius: 12,
  },
  notificationIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  notificationCopy: { flex: 1, gap: 1 },
  notificationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  notificationTitle: { flex: 1, fontSize: 11, textAlign: 'right' },
  notificationPriority: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 8,
    fontWeight: '800',
  },
  notificationDot: { width: 6, height: 6, borderRadius: 3 },
  notificationBody: { fontSize: 9, textAlign: 'right' },
  notificationTime: { fontSize: 8, textAlign: 'right' },
  notificationsState: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  notificationsStateText: { fontSize: 10, textAlign: 'center' },
  notificationsRetry: {
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  notificationsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  notificationsFooterText: { fontSize: 8 },
})
