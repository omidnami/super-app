import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  BadgePercent,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  HandCoins,
  Headphones,
  Megaphone,
  MessageCircleQuestion,
  MessageSquareText,
  Package,
  Pause,
  Play,
  ReceiptText,
  Send,
  ShoppingCart,
  Star,
  Ticket,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import type { ShopDashboard } from '@superapp/chat-contracts'
import { ensureContrast, mixColors, type ThemeTokens } from '@superapp/design-tokens'
import { useTheme } from '@superapp/theme'
import { formatMoney, formatPersianDate, formatPersianDateTime } from '../src/format'
import {
  SHOP_CAMPAIGN_STATUS_LABELS,
  SHOP_CART_STATUS_LABELS,
  SHOP_COMMENT_STATUS_LABELS,
  SHOP_DEMO_CAMPAIGNS,
  SHOP_DEMO_CARTS,
  SHOP_DEMO_COMMENTS,
  SHOP_DEMO_FUNNEL,
  SHOP_DEMO_KPI,
  SHOP_DEMO_QUESTIONS,
  SHOP_DEMO_REQUESTS,
  SHOP_DEMO_SALES_TREND,
  SHOP_DEMO_TICKETS,
  SHOP_QUESTION_STATUS_LABELS,
  SHOP_REQUEST_STATUS_LABELS,
  SHOP_TICKET_PRIORITY_LABELS,
  SHOP_TICKET_STATUS_LABELS,
  type ShopCampaignSummary,
  type ShopCartSummary,
  type ShopCommentSummary,
  type ShopQuestionSummary,
  type ShopRequestSummary,
  type ShopSalesPoint,
  type ShopTicketSummary,
} from '../src/shop-demo'
import { Badge, Button } from './primitives'
import { ModulePanel } from './module'

export type ShopOpsSection =
  'orders' | 'products' | 'tickets' | 'questions' | 'requests' | 'carts' | 'campaigns' | 'reports'

function tint(tokens: ThemeTokens, tone: string) {
  const background = mixColors(tone, tokens.color.surface, 0.87)
  return { background, color: ensureContrast(tone, background, 4.5) }
}

function fa(value: number) {
  return value.toLocaleString('fa-IR')
}

function trendLabel(value: number) {
  return `${value.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`
}

const ticketTone = {
  open: 'danger',
  pending: 'warning',
  closed: 'neutral',
} as const

const priorityTone = {
  urgent: 'danger',
  important: 'warning',
  normal: 'neutral',
} as const

const questionTone = {
  open: 'warning',
  answered: 'success',
} as const

const commentTone = {
  pending: 'warning',
  published: 'success',
  hidden: 'neutral',
} as const

const requestTone = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
} as const

const campaignTone = {
  active: 'success',
  paused: 'neutral',
  scheduled: 'info',
} as const

export function ShopOpsGrid({
  pendingOrders = 0,
  lowStock = 0,
  onOpen,
}: {
  pendingOrders?: number
  lowStock?: number
  onOpen: (section: ShopOpsSection) => void
}) {
  const { tokens } = useTheme()
  const items: Array<{
    id: ShopOpsSection
    label: string
    Icon: typeof ReceiptText
    tone: string
    badge?: number
  }> = [
    {
      id: 'orders',
      label: 'سفارش‌ها',
      Icon: ReceiptText,
      tone: tokens.color.info,
      badge: pendingOrders,
    },
    {
      id: 'products',
      label: 'محصولات',
      Icon: Package,
      tone: tokens.color.warning,
      badge: lowStock,
    },
    {
      id: 'tickets',
      label: 'تیکت‌ها',
      Icon: Ticket,
      tone: tokens.color.danger,
      badge: SHOP_DEMO_TICKETS.filter((ticket) => ticket.status !== 'closed').length,
    },
    {
      id: 'questions',
      label: 'بازخورد',
      Icon: MessageCircleQuestion,
      tone: tokens.color.primary,
      badge:
        SHOP_DEMO_QUESTIONS.filter((question) => question.status === 'open').length +
        SHOP_DEMO_COMMENTS.filter((comment) => comment.status === 'pending').length,
    },
    {
      id: 'requests',
      label: 'درخواست‌ها',
      Icon: HandCoins,
      tone: tokens.color.success,
      badge: SHOP_DEMO_REQUESTS.filter((request) => request.status === 'pending').length,
    },
    {
      id: 'carts',
      label: 'سبدها',
      Icon: ShoppingCart,
      tone: tokens.color.warning,
      badge: SHOP_DEMO_KPI.abandonedCarts,
    },
    {
      id: 'campaigns',
      label: 'کمپین‌ها',
      Icon: Megaphone,
      tone: tokens.color.info,
      badge: SHOP_DEMO_CAMPAIGNS.filter((campaign) => campaign.status === 'active').length,
    },
    {
      id: 'reports',
      label: 'گزارش‌ها',
      Icon: ChartNoAxesColumn,
      tone: tokens.color.primary,
    },
  ]

  return (
    <nav className="shop-ops-grid" aria-label="عملیات فروشگاه">
      {items.map(({ id, label, Icon, tone, badge }) => {
        const palette = tint(tokens, tone)
        return (
          <button
            key={id}
            type="button"
            className="shop-op"
            aria-label={badge ? `${label}، ${fa(badge)} مورد` : label}
            onClick={() => onOpen(id)}
          >
            <span className="shop-op-icon" style={palette}>
              <Icon size={20} />
              {badge ? (
                <span className="shop-op-badge" aria-hidden="true">
                  {fa(badge)}
                </span>
              ) : null}
            </span>
            <span className="shop-op-label" style={{ color: tokens.color.textSecondary }}>
              {label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

export function ShopSalesChart({
  points = SHOP_DEMO_SALES_TREND,
  todayValue,
}: {
  points?: ShopSalesPoint[]
  todayValue?: number
}) {
  const { tokens } = useTheme()
  const values = points.map((point, index) =>
    index === points.length - 1 && todayValue ? todayValue : point.value,
  )
  const max = Math.max(...values, 1)
  const total = values.reduce((sum, value) => sum + value, 0)

  return (
    <div className="shop-chart">
      <div className="shop-chart-summary">
        <div>
          <span className="shop-chart-kicker">جمع فروش هفته</span>
          <strong style={{ color: tokens.color.textPrimary }}>{formatMoney(total)}</strong>
        </div>
        <span className="shop-trend-chip">
          <ArrowUpRight size={13} />
          {trendLabel(SHOP_DEMO_KPI.salesGrowth)}
        </span>
      </div>
      <div className="shop-chart-bars" role="img" aria-label="نمودار فروش هفت روز گذشته">
        {points.map((point, index) => {
          const value = values[index] ?? 0
          const height = Math.max(6, Math.round((value / max) * 100))
          const isToday = index === points.length - 1
          return (
            <div key={point.label} className="shop-chart-column">
              <div className="shop-chart-track">
                <span
                  className={`shop-chart-bar${isToday ? ' is-today' : ''}`}
                  style={{ height: `${height}%` }}
                  title={`${point.label}: ${formatMoney(value)}`}
                  aria-label={`${point.label}: ${formatMoney(value)}`}
                />
              </div>
              <span
                className={`shop-chart-day${isToday ? ' is-today' : ''}`}
                style={{ color: isToday ? tokens.color.primary : tokens.color.textTertiary }}
              >
                {point.label}
              </span>
            </div>
          )
        })}
      </div>
      <div className="shop-chart-foot" style={{ color: tokens.color.textTertiary }}>
        <span>
          <TrendingUp size={13} /> بهترین روز: پنجشنبه
        </span>
        <span>۷ روز گذشته</span>
      </div>
    </div>
  )
}

export function ShopFunnelCard() {
  const { tokens } = useTheme()
  return (
    <div className="shop-funnel">
      <div className="shop-funnel-summary">
        <div>
          <span className="shop-chart-kicker">نرخ تبدیل فروشگاه</span>
          <strong style={{ color: tokens.color.textPrimary }}>
            {trendLabel(SHOP_DEMO_KPI.conversionRate)}
          </strong>
        </div>
        <Badge label={`${fa(SHOP_DEMO_FUNNEL[0]?.value ?? 0)} بازدید`} tone="info" />
      </div>
      <div className="shop-funnel-steps">
        {SHOP_DEMO_FUNNEL.map((step, index) => {
          const isLast = index === SHOP_DEMO_FUNNEL.length - 1
          return (
            <div key={step.label} className="shop-funnel-step">
              <div className="shop-funnel-head">
                <span style={{ color: tokens.color.textSecondary }}>{step.label}</span>
                <span style={{ color: tokens.color.textPrimary }}>
                  {fa(step.value)}
                  <small style={{ color: tokens.color.textTertiary }}>
                    {' '}
                    · {trendLabel(step.percent)}
                  </small>
                </span>
              </div>
              <div className="shop-funnel-track" style={{ background: tokens.color.surfaceMuted }}>
                <span
                  className={`shop-funnel-fill${isLast ? ' is-final' : ''}`}
                  style={{ width: `${Math.max(step.percent, 3)}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SupportTabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean
  label: string
  count: number
  onClick: () => void
}) {
  const { tokens } = useTheme()
  return (
    <button
      type="button"
      className={`shop-support-tab${active ? ' is-active' : ''}`}
      style={{
        background: active
          ? mixColors(tokens.color.primary, tokens.color.surface, 0.86)
          : tokens.color.surfaceMuted,
        color: active ? tokens.color.primary : tokens.color.textSecondary,
      }}
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
      <b>{fa(count)}</b>
    </button>
  )
}

export function ShopSupportPanel({ onOpen }: { onOpen: (section: ShopOpsSection) => void }) {
  const { tokens } = useTheme()
  const [tab, setTab] = useState<'tickets' | 'questions' | 'requests'>('tickets')
  const openTickets = SHOP_DEMO_TICKETS.filter((ticket) => ticket.status !== 'closed')
  const openQuestions = SHOP_DEMO_QUESTIONS.filter((question) => question.status === 'open')
  const pendingRequests = SHOP_DEMO_REQUESTS.filter((request) => request.status === 'pending')
  const sectionLabel =
    tab === 'tickets' ? 'همه تیکت‌ها' : tab === 'questions' ? 'همه پرسش‌ها' : 'همه درخواست‌ها'

  return (
    <ModulePanel
      title="کارتابل پشتیبانی"
      caption="پاسخ به مشتریان و پیگیری درخواست‌ها"
      action={
        <button type="button" className="shop-panel-link" onClick={() => onOpen(tab)}>
          {sectionLabel}
          <ChevronLeft size={14} />
        </button>
      }
    >
      <div className="shop-support-tabs" role="tablist" aria-label="کارتابل پشتیبانی">
        <SupportTabButton
          active={tab === 'tickets'}
          label="تیکت‌ها"
          count={openTickets.length}
          onClick={() => setTab('tickets')}
        />
        <SupportTabButton
          active={tab === 'questions'}
          label="پرسش‌ها"
          count={openQuestions.length}
          onClick={() => setTab('questions')}
        />
        <SupportTabButton
          active={tab === 'requests'}
          label="درخواست‌ها"
          count={pendingRequests.length}
          onClick={() => setTab('requests')}
        />
      </div>

      <div className="shop-feed">
        {tab === 'tickets'
          ? openTickets.slice(0, 3).map((ticket) => (
              <button
                type="button"
                key={ticket.id}
                className="shop-feed-row"
                onClick={() => onOpen('tickets')}
              >
                <span className="shop-support-icon" style={tint(tokens, tokens.color.danger)}>
                  <Ticket size={16} />
                </span>
                <span className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong>{ticket.subject}</strong>
                    <Badge
                      label={SHOP_TICKET_PRIORITY_LABELS[ticket.priority]}
                      tone={priorityTone[ticket.priority]}
                    />
                  </span>
                  <span className="shop-feed-subtitle">
                    {ticket.customer} · {SHOP_TICKET_STATUS_LABELS[ticket.status]}
                  </span>
                </span>
                <span className="shop-feed-side">
                  <span>{formatPersianDateTime(ticket.updatedAt)}</span>
                </span>
              </button>
            ))
          : null}

        {tab === 'questions'
          ? openQuestions.slice(0, 3).map((question) => (
              <button
                type="button"
                key={question.id}
                className="shop-feed-row"
                onClick={() => onOpen('questions')}
              >
                <span className="shop-support-icon" style={tint(tokens, tokens.color.primary)}>
                  <MessageCircleQuestion size={16} />
                </span>
                <span className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong>{question.question}</strong>
                  </span>
                  <span className="shop-feed-subtitle">
                    {question.product} · {question.customer}
                  </span>
                </span>
                <span className="shop-feed-side">
                  <Badge
                    label={SHOP_QUESTION_STATUS_LABELS[question.status]}
                    tone={questionTone[question.status]}
                  />
                </span>
              </button>
            ))
          : null}

        {tab === 'requests'
          ? pendingRequests.slice(0, 3).map((request) => (
              <button
                type="button"
                key={request.id}
                className="shop-feed-row"
                onClick={() => onOpen('requests')}
              >
                <span className="shop-support-icon" style={tint(tokens, tokens.color.success)}>
                  <HandCoins size={16} />
                </span>
                <span className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong>{request.customer}</strong>
                    <Badge
                      label={SHOP_REQUEST_STATUS_LABELS[request.status]}
                      tone={requestTone[request.status]}
                    />
                  </span>
                  <span className="shop-feed-subtitle">
                    سفارش {request.orderCode} · {fa(request.installments)} قسط
                  </span>
                </span>
                <span className="shop-feed-side">
                  <span>{formatMoney(request.amount)}</span>
                </span>
              </button>
            ))
          : null}

        {tab === 'requests' && pendingRequests.length === 0 ? (
          <div className="shop-empty-line" style={{ color: tokens.color.textTertiary }}>
            درخواست در انتظاری وجود ندارد.
          </div>
        ) : null}
      </div>
    </ModulePanel>
  )
}

export function ShopCartsPanel({
  items = SHOP_DEMO_CARTS,
  onOpenAll,
}: {
  items?: ShopCartSummary[]
  onOpenAll: () => void
}) {
  const { tokens } = useTheme()
  return (
    <ModulePanel
      title="سبدهای در انتظار"
      caption="سبدهای رهاشده و در حال خرید"
      action={
        <button type="button" className="shop-panel-link" onClick={onOpenAll}>
          همه سبدها
          <ChevronLeft size={14} />
        </button>
      }
    >
      <div className="shop-feed">
        {items.slice(0, 3).map((cart) => (
          <button type="button" key={cart.id} className="shop-feed-row" onClick={onOpenAll}>
            <span className="shop-support-icon" style={tint(tokens, tokens.color.warning)}>
              <ShoppingCart size={16} />
            </span>
            <span className="shop-feed-copy">
              <span className="shop-feed-title">
                <strong>{cart.customer}</strong>
                <Badge
                  label={SHOP_CART_STATUS_LABELS[cart.status]}
                  tone={cart.status === 'abandoned' ? 'warning' : 'info'}
                />
              </span>
              <span className="shop-feed-subtitle">
                {fa(cart.items)} قلم · {formatMoney(cart.value)}
              </span>
            </span>
            <span className="shop-feed-side">
              <span>{formatPersianDateTime(cart.updatedAt)}</span>
            </span>
          </button>
        ))}
      </div>
    </ModulePanel>
  )
}

export function ShopCampaignsPanel({
  items = SHOP_DEMO_CAMPAIGNS,
  onOpenAll,
}: {
  items?: ShopCampaignSummary[]
  onOpenAll: () => void
}) {
  const { tokens } = useTheme()
  return (
    <ModulePanel
      title="کمپین‌ها"
      caption="عملکرد کانال‌های بازاریابی"
      action={
        <button type="button" className="shop-panel-link" onClick={onOpenAll}>
          همه کمپین‌ها
          <ChevronLeft size={14} />
        </button>
      }
    >
      <div className="shop-feed">
        {items.slice(0, 3).map((campaign) => (
          <button type="button" key={campaign.id} className="shop-feed-row" onClick={onOpenAll}>
            <span className="shop-support-icon" style={tint(tokens, tokens.color.info)}>
              <Megaphone size={16} />
            </span>
            <span className="shop-feed-copy">
              <span className="shop-feed-title">
                <strong>{campaign.title}</strong>
                <Badge
                  label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
                  tone={campaignTone[campaign.status]}
                />
              </span>
              <span className="shop-feed-subtitle">
                {campaign.channel} · {fa(campaign.conversions)} تبدیل
              </span>
            </span>
            <span className="shop-feed-side">
              <span>{fa(campaign.reach)} نفر</span>
            </span>
          </button>
        ))}
      </div>
    </ModulePanel>
  )
}

export function ShopSectionHeader({
  title,
  caption,
  onBack,
  action,
}: {
  title: string
  caption?: string
  onBack: () => void
  action?: ReactNode
}) {
  const { tokens } = useTheme()
  return (
    <header className="shop-section-head">
      <button
        type="button"
        className="shop-back"
        onClick={onBack}
        aria-label="بازگشت به فروشگاه"
        style={{ background: tokens.color.surfaceMuted, color: tokens.color.textSecondary }}
      >
        <ChevronRight size={16} />
        فروشگاه
      </button>
      <div className="shop-section-head-copy">
        <h2 style={{ color: tokens.color.textPrimary }}>{title}</h2>
        {caption ? <span style={{ color: tokens.color.textTertiary }}>{caption}</span> : null}
      </div>
      {action}
    </header>
  )
}

function ShopSummaryStrip({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: string }>
}) {
  const { tokens } = useTheme()
  return (
    <div className="shop-summary-strip">
      {items.map((item) => (
        <div key={item.label} className="shop-summary-item">
          <span style={{ color: tokens.color.textTertiary }}>{item.label}</span>
          <strong style={{ color: item.tone || tokens.color.textPrimary }}>{item.value}</strong>
        </div>
      ))}
    </div>
  )
}

export function ShopPreviewNote({ children }: { children: ReactNode }) {
  return (
    <p className="shop-demo-note">
      <BadgePercent size={14} />
      {children}
    </p>
  )
}

export function ShopTicketsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [tickets, setTickets] = useState<ShopTicketSummary[]>(SHOP_DEMO_TICKETS)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState(false)
  const active = tickets.find((ticket) => ticket.id === activeId) || null
  const openCount = tickets.filter((ticket) => ticket.status !== 'closed').length
  const urgentCount = tickets.filter(
    (ticket) => ticket.priority === 'urgent' && ticket.status !== 'closed',
  ).length

  const sendReply = () => {
    if (!active || !reply.trim()) return
    const body = reply.trim()
    setTickets((current) =>
      current.map((ticket) =>
        ticket.id === active.id
          ? {
              ...ticket,
              status: 'pending',
              updatedAt: new Date().toISOString(),
              messages: [
                ...ticket.messages,
                {
                  id: `local_${ticket.id}_${ticket.messages.length + 1}`,
                  author: 'پشتیبانی فروشگاه',
                  body,
                  at: new Date().toISOString(),
                  self: true,
                },
              ],
            }
          : ticket,
      ),
    )
    setReply('')
    setSent(true)
  }

  if (active) {
    return (
      <section className="shop-screen module-page" aria-label="جزئیات تیکت">
        <ShopSectionHeader
          title={active.subject}
          caption={`${active.customer} · ${SHOP_TICKET_STATUS_LABELS[active.status]}`}
          onBack={() => {
            setActiveId(null)
            setReply('')
            setSent(false)
          }}
          action={
            <Badge
              label={SHOP_TICKET_PRIORITY_LABELS[active.priority]}
              tone={priorityTone[active.priority]}
            />
          }
        />
        <div className="shop-thread">
          {active.messages.map((message) => (
            <article
              key={message.id}
              className={`shop-thread-message${message.self ? ' is-self' : ''}`}
            >
              <div className="shop-thread-meta">
                <strong style={{ color: tokens.color.textPrimary }}>{message.author}</strong>
                <span style={{ color: tokens.color.textTertiary }}>
                  {formatPersianDateTime(message.at)}
                </span>
              </div>
              <p style={{ color: tokens.color.textSecondary }}>{message.body}</p>
            </article>
          ))}
        </div>
        <div className="shop-composer">
          <label htmlFor="shop-ticket-reply" style={{ color: tokens.color.textSecondary }}>
            پاسخ به مشتری
          </label>
          <textarea
            id="shop-ticket-reply"
            className="shop-composer-input"
            value={reply}
            onChange={(event) => {
              setReply(event.target.value)
              setSent(false)
            }}
            placeholder="پاسخ خود را بنویسید..."
            rows={3}
            style={{
              background: tokens.color.surface,
              borderColor: tokens.color.border,
              color: tokens.color.textPrimary,
            }}
          />
          <div className="shop-composer-actions">
            <span style={{ color: tokens.color.textTertiary }}>
              {sent ? 'پاسخ در این پیش‌نمایش ثبت شد.' : 'پاسخ پس از اتصال API ارسال می‌شود.'}
            </span>
            <Button
              label="ارسال پاسخ"
              icon={<Send size={14} />}
              disabled={!reply.trim()}
              onPress={sendReply}
            />
          </div>
        </div>
        <ShopPreviewNote>
          این گفتگو نمایشی است؛ ارسال واقعی پاسخ به API پشتیبانی فروشگاه نیاز دارد.
        </ShopPreviewNote>
      </section>
    )
  }

  return (
    <section className="shop-screen module-page" aria-label="تیکت‌های فروشگاه">
      <ShopSectionHeader
        title="تیکت‌ها"
        caption="مشاهده، پاسخ و پیگیری گفتگوهای مشتریان"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <ShopSummaryStrip
        items={[
          { label: 'تیکت باز', value: fa(openCount), tone: tokens.color.danger },
          { label: 'فوری', value: fa(urgentCount), tone: tokens.color.warning },
          { label: 'کل تیکت‌ها', value: fa(tickets.length) },
        ]}
      />
      <ModulePanel title="صندوق ورودی" caption="مرتب‌شده بر اساس آخرین به‌روزرسانی">
        <div className="shop-feed">
          {tickets.map((ticket) => (
            <button
              type="button"
              key={ticket.id}
              className="shop-feed-row"
              onClick={() => {
                setActiveId(ticket.id)
                setReply('')
                setSent(false)
              }}
            >
              <span className="shop-support-icon" style={tint(tokens, tokens.color.danger)}>
                <Headphones size={16} />
              </span>
              <span className="shop-feed-copy">
                <span className="shop-feed-title">
                  <strong>{ticket.subject}</strong>
                  <Badge
                    label={SHOP_TICKET_PRIORITY_LABELS[ticket.priority]}
                    tone={priorityTone[ticket.priority]}
                  />
                </span>
                <span className="shop-feed-subtitle">
                  {ticket.customer} · {SHOP_TICKET_STATUS_LABELS[ticket.status]}
                </span>
              </span>
              <span className="shop-feed-side">
                <Badge
                  label={SHOP_TICKET_STATUS_LABELS[ticket.status]}
                  tone={ticketTone[ticket.status]}
                />
                <span>{formatPersianDateTime(ticket.updatedAt)}</span>
              </span>
            </button>
          ))}
        </div>
      </ModulePanel>
      <ShopPreviewNote>
        تیکت‌ها در این مرحله نمایشی هستند و به صندوق پشتیبانی متصل نیستند.
      </ShopPreviewNote>
    </section>
  )
}

export function ShopQuestionsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [mode, setMode] = useState<'questions' | 'comments'>('questions')
  const [questions, setQuestions] = useState<ShopQuestionSummary[]>(SHOP_DEMO_QUESTIONS)
  const [comments, setComments] = useState<ShopCommentSummary[]>(SHOP_DEMO_COMMENTS)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')
  const [editing, setEditing] = useState(false)
  const [commentReply, setCommentReply] = useState('')
  const [commentEditing, setCommentEditing] = useState(false)
  const active = questions.find((question) => question.id === activeId) || null
  const activeComment = comments.find((comment) => comment.id === activeCommentId) || null
  const openCount = questions.filter((question) => question.status === 'open').length
  const pendingComments = comments.filter((comment) => comment.status === 'pending').length
  const publishedComments = comments.filter((comment) => comment.status === 'published').length
  const averageRating = comments.length
    ? (comments.reduce((sum, comment) => sum + comment.rating, 0) / comments.length).toLocaleString(
        'fa-IR',
        { maximumFractionDigits: 1 },
      )
    : '۰'

  const openQuestion = (question: ShopQuestionSummary) => {
    setActiveId(question.id)
    setAnswer(question.answer || '')
    setEditing(!question.answer)
  }

  const saveAnswer = () => {
    if (!active || !answer.trim()) return
    setQuestions((current) =>
      current.map((question) =>
        question.id === active.id
          ? { ...question, answer: answer.trim(), status: 'answered' }
          : question,
      ),
    )
    setEditing(false)
  }

  const openComment = (comment: ShopCommentSummary) => {
    setActiveCommentId(comment.id)
    setCommentReply(comment.reply || '')
    setCommentEditing(!comment.reply)
  }

  const saveCommentReply = () => {
    if (!activeComment || !commentReply.trim()) return
    setComments((current) =>
      current.map((comment) =>
        comment.id === activeComment.id ? { ...comment, reply: commentReply.trim() } : comment,
      ),
    )
    setCommentEditing(false)
  }

  const setCommentStatus = (id: string, status: ShopCommentSummary['status']) => {
    setComments((current) =>
      current.map((comment) => (comment.id === id ? { ...comment, status } : comment)),
    )
  }

  if (active) {
    return (
      <section className="shop-screen module-page" aria-label="جزئیات پرسش">
        <ShopSectionHeader
          title="پرسش محصول"
          caption={`${active.customer} · ${active.product}`}
          onBack={() => {
            setActiveId(null)
            setEditing(false)
          }}
          action={
            <Badge
              label={SHOP_QUESTION_STATUS_LABELS[active.status]}
              tone={questionTone[active.status]}
            />
          }
        />
        <article className="shop-question-card">
          <span style={{ color: tokens.color.textTertiary }}>{active.product}</span>
          <p style={{ color: tokens.color.textPrimary }}>{active.question}</p>
          <span style={{ color: tokens.color.textTertiary }}>
            {active.customer} · {formatPersianDateTime(active.createdAt)}
          </span>
        </article>
        {active.answer && !editing ? (
          <article className="shop-answer-card">
            <strong style={{ color: tokens.color.textPrimary }}>پاسخ فروشگاه</strong>
            <p style={{ color: tokens.color.textSecondary }}>{active.answer}</p>
            <Button
              label="ویرایش پاسخ"
              variant="secondary"
              size="sm"
              onPress={() => setEditing(true)}
            />
          </article>
        ) : (
          <div className="shop-composer">
            <label htmlFor="shop-question-answer" style={{ color: tokens.color.textSecondary }}>
              پاسخ به پرسش مشتری
            </label>
            <textarea
              id="shop-question-answer"
              className="shop-composer-input"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="پاسخ روشن و کوتاه بنویسید..."
              rows={4}
              style={{
                background: tokens.color.surface,
                borderColor: tokens.color.border,
                color: tokens.color.textPrimary,
              }}
            />
            <div className="shop-composer-actions">
              <span style={{ color: tokens.color.textTertiary }}>
                پاسخ در این پیش‌نمایش ذخیره می‌شود.
              </span>
              <Button
                label={active.answer ? 'ذخیره پاسخ' : 'ثبت پاسخ'}
                icon={<Check size={14} />}
                disabled={!answer.trim()}
                onPress={saveAnswer}
              />
            </div>
          </div>
        )}
        <ShopPreviewNote>
          پاسخ‌ها فعلاً محلی هستند؛ اتصال به API پرسش‌های محصول در گام بعدی انجام می‌شود.
        </ShopPreviewNote>
      </section>
    )
  }

  if (activeComment) {
    const isPublished = activeComment.status === 'published'
    return (
      <section className="shop-screen module-page" aria-label="جزئیات کامنت">
        <ShopSectionHeader
          title="کامنت محصول"
          caption={`${activeComment.customer} · ${activeComment.product}`}
          onBack={() => {
            setActiveCommentId(null)
            setCommentEditing(false)
          }}
          action={
            <Badge
              label={SHOP_COMMENT_STATUS_LABELS[activeComment.status]}
              tone={commentTone[activeComment.status]}
            />
          }
        />
        <article className="shop-question-card">
          <span style={{ color: tokens.color.textTertiary }}>{activeComment.product}</span>
          <p style={{ color: tokens.color.textPrimary }}>{activeComment.body}</p>
          <span className="shop-comment-rating" style={{ color: tokens.color.warning }}>
            <Star size={13} fill="currentColor" />
            {activeComment.rating.toLocaleString('fa-IR')} از ۵
          </span>
          <span style={{ color: tokens.color.textTertiary }}>
            {activeComment.customer} · {formatPersianDateTime(activeComment.createdAt)}
          </span>
        </article>
        {activeComment.reply && !commentEditing ? (
          <article className="shop-answer-card">
            <strong style={{ color: tokens.color.textPrimary }}>پاسخ فروشگاه</strong>
            <p style={{ color: tokens.color.textSecondary }}>{activeComment.reply}</p>
            <Button
              label="ویرایش پاسخ"
              variant="secondary"
              size="sm"
              onPress={() => setCommentEditing(true)}
            />
          </article>
        ) : (
          <div className="shop-composer">
            <label htmlFor="shop-comment-reply" style={{ color: tokens.color.textSecondary }}>
              پاسخ به کامنت مشتری
            </label>
            <textarea
              id="shop-comment-reply"
              className="shop-composer-input"
              value={commentReply}
              onChange={(event) => setCommentReply(event.target.value)}
              placeholder="پاسخ محترمانه و کوتاه بنویسید..."
              rows={4}
              style={{
                background: tokens.color.surface,
                borderColor: tokens.color.border,
                color: tokens.color.textPrimary,
              }}
            />
            <div className="shop-composer-actions">
              <span style={{ color: tokens.color.textTertiary }}>
                پاسخ در این پیش‌نمایش ذخیره می‌شود.
              </span>
              <Button
                label={activeComment.reply ? 'ذخیره پاسخ' : 'ثبت پاسخ'}
                icon={<Check size={14} />}
                disabled={!commentReply.trim()}
                onPress={saveCommentReply}
              />
            </div>
          </div>
        )}
        <div className="shop-comment-actions">
          <Button
            label={isPublished ? 'پنهان کردن کامنت' : 'انتشار کامنت'}
            variant={isPublished ? 'secondary' : 'primary'}
            size="sm"
            icon={isPublished ? <Eye size={14} /> : <Check size={14} />}
            onPress={() => setCommentStatus(activeComment.id, isPublished ? 'hidden' : 'published')}
          />
        </div>
        <ShopPreviewNote>
          انتشار، پنهان‌سازی و پاسخ در این پیش‌نمایش محلی است؛ اتصال به API کامنت‌ها در گام بعدی
          انجام می‌شود.
        </ShopPreviewNote>
      </section>
    )
  }

  return (
    <section className="shop-screen module-page" aria-label="پرسش‌ها و کامنت‌ها">
      <ShopSectionHeader
        title="پرسش‌ها و کامنت‌ها"
        caption="پاسخ و مدیریت بازخورد مشتریان"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <div className="shop-support-tabs" role="tablist" aria-label="بازخورد مشتریان">
        <SupportTabButton
          active={mode === 'questions'}
          label="پرسش‌ها"
          count={openCount}
          onClick={() => setMode('questions')}
        />
        <SupportTabButton
          active={mode === 'comments'}
          label="کامنت‌ها"
          count={pendingComments}
          onClick={() => setMode('comments')}
        />
      </div>

      {mode === 'questions' ? (
        <>
          <ShopSummaryStrip
            items={[
              { label: 'بی‌پاسخ', value: fa(openCount), tone: tokens.color.warning },
              { label: 'پاسخ داده‌شده', value: fa(questions.length - openCount) },
              { label: 'کل پرسش‌ها', value: fa(questions.length) },
            ]}
          />
          <ModulePanel title="پرسش‌های مشتریان" caption="پرسش‌های بی‌پاسخ در اولویت هستند">
            <div className="shop-feed">
              {questions.map((question) => (
                <button
                  type="button"
                  key={question.id}
                  className="shop-feed-row"
                  onClick={() => openQuestion(question)}
                >
                  <span className="shop-support-icon" style={tint(tokens, tokens.color.primary)}>
                    <MessageCircleQuestion size={16} />
                  </span>
                  <span className="shop-feed-copy">
                    <span className="shop-feed-title">
                      <strong>{question.question}</strong>
                    </span>
                    <span className="shop-feed-subtitle">
                      {question.product} · {question.customer}
                    </span>
                  </span>
                  <span className="shop-feed-side">
                    <Badge
                      label={SHOP_QUESTION_STATUS_LABELS[question.status]}
                      tone={questionTone[question.status]}
                    />
                    <span>{formatPersianDateTime(question.createdAt)}</span>
                  </span>
                </button>
              ))}
            </div>
          </ModulePanel>
        </>
      ) : (
        <>
          <ShopSummaryStrip
            items={[
              {
                label: 'در انتظار تأیید',
                value: fa(pendingComments),
                tone: tokens.color.warning,
              },
              { label: 'منتشرشده', value: fa(publishedComments), tone: tokens.color.success },
              { label: 'میانگین امتیاز', value: `${averageRating} از ۵` },
            ]}
          />
          <ModulePanel title="کامنت‌های محصولات" caption="کامنت‌های در انتظار تأیید را بررسی کنید">
            <div className="shop-feed">
              {comments.map((comment) => (
                <button
                  type="button"
                  key={comment.id}
                  className="shop-feed-row"
                  onClick={() => openComment(comment)}
                >
                  <span className="shop-support-icon" style={tint(tokens, tokens.color.warning)}>
                    <MessageSquareText size={16} />
                  </span>
                  <span className="shop-feed-copy">
                    <span className="shop-feed-title">
                      <strong>{comment.body}</strong>
                    </span>
                    <span className="shop-feed-subtitle">
                      {comment.product} · {comment.customer}
                    </span>
                  </span>
                  <span className="shop-feed-side">
                    <Badge
                      label={SHOP_COMMENT_STATUS_LABELS[comment.status]}
                      tone={commentTone[comment.status]}
                    />
                    <span>{formatPersianDateTime(comment.createdAt)}</span>
                  </span>
                </button>
              ))}
            </div>
          </ModulePanel>
        </>
      )}

      <ShopPreviewNote>
        پرسش‌ها و کامنت‌ها نمایشی هستند؛ پاسخ‌ها و وضعیت انتشار پس از اتصال API ذخیره می‌شوند.
      </ShopPreviewNote>
    </section>
  )
}

export function ShopRequestsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [requests, setRequests] = useState<ShopRequestSummary[]>(SHOP_DEMO_REQUESTS)
  const pending = requests.filter((request) => request.status === 'pending')
  const pendingAmount = pending.reduce((sum, request) => sum + request.amount, 0)

  const decide = (id: string, status: ShopRequestSummary['status']) => {
    setRequests((current) =>
      current.map((request) => (request.id === id ? { ...request, status } : request)),
    )
  }

  return (
    <section className="shop-screen module-page" aria-label="درخواست‌های فروشگاه">
      <ShopSectionHeader
        title="درخواست‌ها"
        caption="بررسی درخواست‌های اقساط و پیگیری پرداخت"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <ShopSummaryStrip
        items={[
          { label: 'در انتظار', value: fa(pending.length), tone: tokens.color.warning },
          { label: 'مبلغ در انتظار', value: formatMoney(pendingAmount) },
          { label: 'کل درخواست‌ها', value: fa(requests.length) },
        ]}
      />
      <ModulePanel title="درخواست‌های اقساط" caption="درخواست‌های جدید را تأیید یا رد کنید">
        <div className="shop-request-list">
          {requests.map((request) => {
            const progress = Math.round((request.paidCount / request.installments) * 100)
            return (
              <article key={request.id} className="shop-request">
                <div className="shop-request-top">
                  <div>
                    <strong style={{ color: tokens.color.textPrimary }}>{request.customer}</strong>
                    <span style={{ color: tokens.color.textTertiary }}>
                      سفارش {request.orderCode} · {fa(request.installments)} قسط
                    </span>
                  </div>
                  <Badge
                    label={SHOP_REQUEST_STATUS_LABELS[request.status]}
                    tone={requestTone[request.status]}
                  />
                </div>
                <div className="shop-request-meta">
                  <span style={{ color: tokens.color.textSecondary }}>
                    {formatMoney(request.amount)}
                  </span>
                  <span style={{ color: tokens.color.textTertiary }}>
                    سررسید {formatPersianDate(request.dueAt)}
                  </span>
                </div>
                <div
                  className="shop-request-progress"
                  style={{ background: tokens.color.surfaceMuted }}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
                <span className="shop-request-caption" style={{ color: tokens.color.textTertiary }}>
                  {fa(request.paidCount)} از {fa(request.installments)} قسط پرداخت‌شده
                </span>
                {request.status === 'pending' ? (
                  <div className="shop-request-actions">
                    <Button
                      label="تأیید درخواست"
                      size="sm"
                      icon={<Check size={14} />}
                      onPress={() => decide(request.id, 'approved')}
                    />
                    <Button
                      label="رد درخواست"
                      variant="secondary"
                      size="sm"
                      icon={<X size={14} />}
                      onPress={() => decide(request.id, 'rejected')}
                    />
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      </ModulePanel>
      <ShopPreviewNote>
        تأیید و رد در این پیش‌نمایش فقط در حافظه صفحه اعمال می‌شود و به API وابسته است.
      </ShopPreviewNote>
    </section>
  )
}

export function ShopCartsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [reminded, setReminded] = useState<string[]>([])
  const abandoned = SHOP_DEMO_CARTS.filter((cart) => cart.status === 'abandoned')
  const abandonedValue = abandoned.reduce((sum, cart) => sum + cart.value, 0)

  return (
    <section className="shop-screen module-page" aria-label="سبدهای خرید">
      <ShopSectionHeader
        title="سبدهای خرید"
        caption="پیگیری سبدهای رهاشده و در حال خرید"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <ShopSummaryStrip
        items={[
          {
            label: 'سبد رهاشده',
            value: fa(SHOP_DEMO_KPI.abandonedCarts),
            tone: tokens.color.warning,
          },
          { label: 'ارزش سبدهای نمایشی', value: formatMoney(abandonedValue) },
          { label: 'در حال خرید', value: fa(SHOP_DEMO_CARTS.length - abandoned.length) },
        ]}
      />
      <ModulePanel title="سبدهای اخیر" caption="برای پیگیری، یادآوری ارسال کنید">
        <div className="shop-feed">
          {SHOP_DEMO_CARTS.map((cart) => {
            const isReminded = reminded.includes(cart.id)
            return (
              <div key={cart.id} className="shop-cart-row">
                <span className="shop-support-icon" style={tint(tokens, tokens.color.warning)}>
                  <ShoppingCart size={16} />
                </span>
                <div className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong style={{ color: tokens.color.textPrimary }}>{cart.customer}</strong>
                    <Badge
                      label={SHOP_CART_STATUS_LABELS[cart.status]}
                      tone={cart.status === 'abandoned' ? 'warning' : 'info'}
                    />
                  </span>
                  <span className="shop-feed-subtitle" style={{ color: tokens.color.textTertiary }}>
                    {fa(cart.items)} قلم · {formatMoney(cart.value)} ·{' '}
                    {formatPersianDateTime(cart.updatedAt)}
                  </span>
                </div>
                <Button
                  label={isReminded ? 'یادآوری شد' : 'ارسال یادآوری'}
                  variant="secondary"
                  size="sm"
                  disabled={isReminded || cart.status !== 'abandoned'}
                  onPress={() => setReminded((current) => [...current, cart.id])}
                />
              </div>
            )
          })}
        </div>
      </ModulePanel>
      <ShopPreviewNote>
        سبدها نمایشی هستند؛ اتصال به داده واقعی سبد خرید به API فروشگاه نیاز دارد.
      </ShopPreviewNote>
    </section>
  )
}

export function ShopCampaignsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [campaigns, setCampaigns] = useState<ShopCampaignSummary[]>(SHOP_DEMO_CAMPAIGNS)
  const active = campaigns.filter((campaign) => campaign.status === 'active')
  const reach = campaigns.reduce((sum, campaign) => sum + campaign.reach, 0)
  const conversions = campaigns.reduce((sum, campaign) => sum + campaign.conversions, 0)

  const toggle = (id: string) => {
    setCampaigns((current) =>
      current.map((campaign) =>
        campaign.id === id
          ? { ...campaign, status: campaign.status === 'active' ? 'paused' : 'active' }
          : campaign,
      ),
    )
  }

  return (
    <section className="shop-screen module-page" aria-label="کمپین‌های فروشگاه">
      <ShopSectionHeader
        title="کمپین‌ها"
        caption="گزارش عملکرد کانال‌های بازاریابی"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <ShopSummaryStrip
        items={[
          { label: 'کمپین فعال', value: fa(active.length), tone: tokens.color.success },
          { label: 'کل دسترسی', value: `${fa(reach)} نفر` },
          { label: 'تبدیل', value: fa(conversions) },
        ]}
      />
      <div className="shop-campaign-list">
        {campaigns.map((campaign) => (
          <article key={campaign.id} className="shop-campaign-card">
            <div className="shop-campaign-top">
              <div>
                <strong style={{ color: tokens.color.textPrimary }}>{campaign.title}</strong>
                <span style={{ color: tokens.color.textTertiary }}>{campaign.channel}</span>
              </div>
              <Badge
                label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
                tone={campaignTone[campaign.status]}
              />
            </div>
            <div className="shop-campaign-metrics">
              <div>
                <span style={{ color: tokens.color.textTertiary }}>دسترسی</span>
                <strong style={{ color: tokens.color.textPrimary }}>{fa(campaign.reach)}</strong>
              </div>
              <div>
                <span style={{ color: tokens.color.textTertiary }}>تبدیل</span>
                <strong style={{ color: tokens.color.textPrimary }}>
                  {fa(campaign.conversions)}
                </strong>
              </div>
              <div>
                <span style={{ color: tokens.color.textTertiary }}>بودجه</span>
                <strong style={{ color: tokens.color.textPrimary }}>
                  {formatMoney(campaign.budget)}
                </strong>
              </div>
            </div>
            <div className="shop-campaign-foot">
              <span style={{ color: tokens.color.textTertiary }}>
                <CalendarDays size={13} /> {formatPersianDate(campaign.startsAt)} تا{' '}
                {formatPersianDate(campaign.endsAt)}
              </span>
              <Button
                label={campaign.status === 'active' ? 'توقف کمپین' : 'فعال‌سازی'}
                variant="secondary"
                size="sm"
                icon={campaign.status === 'active' ? <Pause size={13} /> : <Play size={13} />}
                onPress={() => toggle(campaign.id)}
              />
            </div>
          </article>
        ))}
      </div>
      <ShopPreviewNote>
        تغییر وضعیت کمپین‌ها در این پیش‌نمایش محلی است و به API کمپین نیاز دارد.
      </ShopPreviewNote>
    </section>
  )
}

export function ShopReportsScreen({
  dashboard,
  onBack,
}: {
  dashboard?: ShopDashboard | null
  onBack: () => void
}) {
  const { tokens } = useTheme()
  const todaySales =
    dashboard?.today_sales.amount ??
    SHOP_DEMO_SALES_TREND[SHOP_DEMO_SALES_TREND.length - 1]?.value ??
    0
  const todayOrders = dashboard?.today_orders ?? 0

  return (
    <section className="shop-screen module-page" aria-label="گزارش‌های فروشگاه">
      <ShopSectionHeader
        title="گزارش‌های فروش"
        caption="فروش، بازدید، سبدها و مسیر قیف"
        onBack={onBack}
        action={<Badge label="۷ روز گذشته" tone="neutral" />}
      />
      <div className="shop-kpi-grid">
        <article className="shop-kpi shop-kpi-primary">
          <span className="shop-kpi-label">
            <TrendingUp size={12} /> فروش امروز
          </span>
          <strong className="shop-kpi-value">{formatMoney(todaySales)}</strong>
          <span className="shop-kpi-caption">
            {fa(todayOrders)} سفارش امروز · رشد {trendLabel(SHOP_DEMO_KPI.salesGrowth)}
          </span>
        </article>
        <article className="shop-kpi">
          <span className="shop-kpi-label">
            <Eye size={12} /> بازدید امروز
          </span>
          <strong className="shop-kpi-value">{fa(SHOP_DEMO_KPI.visits)}</strong>
          <span className="shop-kpi-caption">رشد {trendLabel(SHOP_DEMO_KPI.visitsGrowth)}</span>
        </article>
        <article className="shop-kpi">
          <span className="shop-kpi-label">
            <Users size={12} /> افراد آنلاین
          </span>
          <strong className="shop-kpi-value">{fa(SHOP_DEMO_KPI.online)}</strong>
          <span className="shop-kpi-caption">
            <i className="shop-live-dot" /> همین حالا در فروشگاه
          </span>
        </article>
        <article className="shop-kpi shop-kpi-warning">
          <span className="shop-kpi-label">
            <ShoppingCart size={12} /> سبد رهاشده
          </span>
          <strong className="shop-kpi-value">{fa(SHOP_DEMO_KPI.abandonedCarts)}</strong>
          <span className="shop-kpi-caption">نیازمند پیگیری</span>
        </article>
      </div>

      <div className="shop-dashboard-grid">
        <ModulePanel title="روند فروش" caption="فروش روزانه در ۷ روز گذشته">
          <ShopSalesChart todayValue={todaySales} />
        </ModulePanel>
        <ModulePanel title="مسیر قیف" caption="از بازدید تا خرید موفق">
          <ShopFunnelCard />
        </ModulePanel>
      </div>

      <div className="shop-dashboard-grid">
        <ModulePanel title="عملکرد کمپین‌ها" caption="دسترسی و تبدیل هر کانال">
          <div className="shop-feed">
            {SHOP_DEMO_CAMPAIGNS.map((campaign) => (
              <div key={campaign.id} className="shop-feed-row">
                <span className="shop-support-icon" style={tint(tokens, tokens.color.info)}>
                  <Megaphone size={16} />
                </span>
                <span className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong style={{ color: tokens.color.textPrimary }}>{campaign.title}</strong>
                    <Badge
                      label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
                      tone={campaignTone[campaign.status]}
                    />
                  </span>
                  <span className="shop-feed-subtitle" style={{ color: tokens.color.textTertiary }}>
                    {campaign.channel} · {fa(campaign.reach)} نفر
                  </span>
                </span>
                <span className="shop-feed-side">
                  <span style={{ color: tokens.color.textPrimary }}>
                    {fa(campaign.conversions)} تبدیل
                  </span>
                </span>
              </div>
            ))}
          </div>
        </ModulePanel>
        <ModulePanel title="سبدهای خرید" caption="وضعیت سبدهای اخیر">
          <div className="shop-feed">
            {SHOP_DEMO_CARTS.slice(0, 3).map((cart) => (
              <div key={cart.id} className="shop-feed-row">
                <span className="shop-support-icon" style={tint(tokens, tokens.color.warning)}>
                  <ShoppingCart size={16} />
                </span>
                <span className="shop-feed-copy">
                  <span className="shop-feed-title">
                    <strong style={{ color: tokens.color.textPrimary }}>{cart.customer}</strong>
                  </span>
                  <span className="shop-feed-subtitle" style={{ color: tokens.color.textTertiary }}>
                    {fa(cart.items)} قلم · {formatMoney(cart.value)}
                  </span>
                </span>
                <span className="shop-feed-side">
                  <Badge
                    label={SHOP_CART_STATUS_LABELS[cart.status]}
                    tone={cart.status === 'abandoned' ? 'warning' : 'info'}
                  />
                </span>
              </div>
            ))}
          </div>
        </ModulePanel>
      </div>

      <div className="shop-report-foot">
        <Clock size={14} />
        <span>
          گزارش‌های بازدید، افراد آنلاین، سبدها، کمپین‌ها و قیف تا اتصال API نمایشی هستند.
        </span>
      </div>
    </section>
  )
}
