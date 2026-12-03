import {
  ArrowUpRight,
  Bell,
  Calculator,
  ChartNoAxesColumn,
  MessageCircle,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react'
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
  const services = [
    {
      id: 'crm',
      label: 'مخاطبین',
      Icon: Users,
      tone: tokens.color.danger,
      onPress: onOpenCrm,
    },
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

  return (
    <section className="home-dashboard" aria-label="صفحه اصلی سوپرآپ">
      <header className="home-greeting">
        <div>
          <span className="home-eyebrow">شنبه، ۹ آذر</span>
          <h1>سلام، کاربر مهمان</h1>
          <p>امروز چه کاری را شروع می‌کنیم؟</p>
        </div>
        <span className="home-live-pill">
          <i />
          آنلاین
        </span>
      </header>

      <div className="home-services-card">
        <div className="home-section-heading">
          <h2>خدمات سوپرآپ</h2>
          <span>همهٔ ابزارها</span>
        </div>
        <div className="home-service-grid">
          {services.map(({ id, label, Icon, tone, onPress }) => {
            const background = mixColors(tone, tokens.color.surface, 0.88)
            return (
              <button key={id} type="button" className="home-service" onClick={onPress}>
                <span
                  className="home-service-icon"
                  style={{
                    background,
                    color: ensureContrast(tone, background, 4.5),
                  }}
                >
                  <Icon size={22} />
                </span>
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div
        className="home-promo"
        style={{
          background: `linear-gradient(135deg, ${layout.dashboard.heroGradient.join(', ')})`,
          borderRadius: layout.dashboard.heroRadius,
        }}
      >
        <div className="home-promo-art" aria-hidden="true">
          <span>
            <MessageCircle size={21} />
          </span>
          <span>
            <ShoppingBag size={21} />
          </span>
          <span>
            <Calculator size={21} />
          </span>
        </div>
        <div className="home-promo-copy">
          <strong>کسب‌وکارت را راحت و مطمئن مدیریت کن</strong>
          <p>سفارش‌ها، پیام‌ها و حساب‌ها، همه در یک‌جا.</p>
          <button type="button" onClick={onOpenAccounting}>
            مشاهده گزارش‌ها <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      <div
        className="home-notifications-card"
        style={{ borderRadius: layout.dashboard.quickCardRadius }}
        aria-label="اعلان‌های مدیر"
        aria-busy={notifications.status === 'loading'}
      >
        <div className="home-section-heading home-notifications-heading">
          <h2>
            <Bell size={16} /> اعلان‌های مدیر
          </h2>
          <div className="home-notifications-tools">
            <span
              className={`home-notifications-count${
                notifications.unreadCount > 0 ? '' : ' is-clear'
              }`}
            >
              {notifications.unreadCount > 0
                ? `${notifications.unreadCount.toLocaleString('fa-IR')} خوانده‌نشده`
                : 'همه خوانده شده'}
            </span>
            <button
              type="button"
              className={`home-notifications-refresh${
                notifications.isRefreshing ? ' is-spinning' : ''
              }`}
              onClick={notifications.onRefresh}
              disabled={notifications.status === 'loading' || notifications.isRefreshing}
              aria-label="تازه‌سازی اعلان‌ها"
              title="تازه‌سازی اعلان‌ها"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {notifications.error && !showInitialError ? (
          <div className="home-notifications-inline-error" role="alert">
            {notifications.error}
          </div>
        ) : null}

        {showInitialLoading ? (
          <div className="home-notifications-state" role="status">
            <span className="ui-spinner" aria-hidden="true" />
            در حال دریافت اعلان‌ها…
          </div>
        ) : showInitialError ? (
          <div className="home-notifications-state home-notifications-error" role="alert">
            <span>{notifications.error ?? 'دریافت اعلان‌ها ناموفق بود.'}</span>
            {notifications.onRefresh ? (
              <button type="button" onClick={notifications.onRefresh}>
                تلاش دوباره
              </button>
            ) : null}
          </div>
        ) : notificationItems.length === 0 ? (
          <div className="home-notifications-state">اعلان جدیدی برای نمایش وجود ندارد.</div>
        ) : (
          <div className="home-notifications-list">
            {notificationItems.map((notification) => {
              const { Icon, tone } = notificationVisual(notification)
              const background = mixColors(tone, tokens.color.surface, 0.9)
              const priorityLabel =
                notification.priority === 'urgent'
                  ? 'فوری'
                  : notification.priority === 'important'
                    ? 'مهم'
                    : null

              return (
                <button
                  key={notification.id}
                  type="button"
                  className={`home-notification-row${notification.read_at ? '' : ' is-unread'}`}
                  onClick={() => notifications.onOpen?.(notification)}
                  aria-label={`${notification.title}، ${
                    notification.read_at ? 'خوانده‌شده' : 'خوانده‌نشده'
                  }`}
                >
                  <span
                    className="home-notification-icon"
                    style={{
                      background,
                      color: ensureContrast(tone, background, 4.5),
                    }}
                  >
                    <Icon size={17} />
                  </span>
                  <span className="home-notification-copy">
                    <span className="home-notification-title-row">
                      <strong>{notification.title}</strong>
                      {priorityLabel ? (
                        <span className={`home-notification-priority is-${notification.priority}`}>
                          {priorityLabel}
                        </span>
                      ) : null}
                      {notification.read_at ? null : (
                        <i className="home-notification-dot" aria-hidden="true" />
                      )}
                    </span>
                    <small>{notification.body}</small>
                    <time dateTime={notification.created_at}>
                      {formatPersianDateTime(notification.created_at)}
                    </time>
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <div className="home-notifications-footer">
          <span>آخرین {notificationItems.length.toLocaleString('fa-IR')} اعلان</span>
          <span>اعلان‌های سیستم پلنت</span>
        </div>
      </div>
    </section>
  )
}
