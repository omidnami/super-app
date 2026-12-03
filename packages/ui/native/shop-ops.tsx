import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text, TextInput } from './text'
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right'
import BadgePercent from 'lucide-react-native/icons/badge-percent'
import CalendarDays from 'lucide-react-native/icons/calendar-days'
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column'
import Check from 'lucide-react-native/icons/check'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import Clock from 'lucide-react-native/icons/clock'
import Eye from 'lucide-react-native/icons/eye'
import HandCoins from 'lucide-react-native/icons/hand-coins'
import Headphones from 'lucide-react-native/icons/headphones'
import Megaphone from 'lucide-react-native/icons/megaphone'
import MessageCircleQuestion from 'lucide-react-native/icons/message-circle-question'
import MessageSquareText from 'lucide-react-native/icons/message-square-text'
import Package from 'lucide-react-native/icons/package'
import Pause from 'lucide-react-native/icons/pause'
import Play from 'lucide-react-native/icons/play'
import ReceiptText from 'lucide-react-native/icons/receipt-text'
import Send from 'lucide-react-native/icons/send'
import ShoppingCart from 'lucide-react-native/icons/shopping-cart'
import Star from 'lucide-react-native/icons/star'
import Ticket from 'lucide-react-native/icons/ticket'
import TrendingUp from 'lucide-react-native/icons/trending-up'
import Users from 'lucide-react-native/icons/users'
import X from 'lucide-react-native/icons/x'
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

const ticketTone = { open: 'danger', pending: 'warning', closed: 'neutral' } as const
const priorityTone = { urgent: 'danger', important: 'warning', normal: 'neutral' } as const
const questionTone = { open: 'warning', answered: 'success' } as const
const commentTone = { pending: 'warning', published: 'success', hidden: 'neutral' } as const
const requestTone = { pending: 'warning', approved: 'success', rejected: 'danger' } as const
const campaignTone = { active: 'success', paused: 'neutral', scheduled: 'info' } as const

function ShopOpsRow({
  icon,
  title,
  subtitle,
  badge,
  side,
  onPress,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  badge?: ReactNode
  side: ReactNode
  onPress?: () => void
}) {
  const { tokens } = useTheme()
  const content = (
    <>
      {icon}
      <View style={styles.feedCopy}>
        <View style={styles.feedTitleRow}>
          <Text numberOfLines={1} style={[styles.feedTitle, { color: tokens.color.textPrimary }]}>
            {title}
          </Text>
          {badge}
        </View>
        <Text numberOfLines={1} style={[styles.feedSubtitle, { color: tokens.color.textTertiary }]}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.feedSide}>{side}</View>
    </>
  )
  if (!onPress) {
    return (
      <View style={[styles.feedRow, { borderBottomColor: tokens.color.border }]}>{content}</View>
    )
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}، ${subtitle}`}
      onPress={onPress}
      style={[styles.feedRow, { borderBottomColor: tokens.color.border }]}
    >
      {content}
    </Pressable>
  )
}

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
    { id: 'reports', label: 'گزارش‌ها', Icon: ChartNoAxesColumn, tone: tokens.color.primary },
  ]

  return (
    <View
      style={[styles.opsGrid, { backgroundColor: tokens.color.surface }]}
      accessibilityLabel="عملیات فروشگاه"
    >
      {items.map(({ id, label, Icon, tone, badge }) => {
        const palette = tint(tokens, tone)
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={badge ? `${label}، ${fa(badge)} مورد` : label}
            onPress={() => onOpen(id)}
            style={styles.op}
          >
            <View style={[styles.opIcon, { backgroundColor: palette.background }]}>
              <Icon color={palette.color} size={20} />
              {badge ? (
                <View
                  style={[
                    styles.opBadge,
                    { backgroundColor: tokens.color.danger, borderColor: tokens.color.surface },
                  ]}
                >
                  <Text style={styles.opBadgeText}>{fa(badge)}</Text>
                </View>
              ) : null}
            </View>
            <Text numberOfLines={1} style={[styles.opLabel, { color: tokens.color.textSecondary }]}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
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
    <View style={styles.chart}>
      <View style={styles.rowBetween}>
        <View style={{ gap: 2 }}>
          <Text style={[styles.kicker, { color: tokens.color.textTertiary }]}>جمع فروش هفته</Text>
          <Text style={[styles.chartTotal, { color: tokens.color.textPrimary }]}>
            {formatMoney(total)}
          </Text>
        </View>
        <View
          style={[
            styles.trendChip,
            { backgroundColor: mixColors(tokens.color.success, tokens.color.surface, 0.9) },
          ]}
        >
          <ArrowUpRight color={tokens.color.success} size={12} />
          <Text style={[styles.trendText, { color: tokens.color.success }]}>
            {trendLabel(SHOP_DEMO_KPI.salesGrowth)}
          </Text>
        </View>
      </View>
      <View style={styles.chartBars}>
        {points.map((point, index) => {
          const value = values[index] ?? 0
          const height = Math.max(6, Math.round((value / max) * 72))
          const isToday = index === points.length - 1
          return (
            <View key={point.label} style={styles.chartColumn}>
              <View style={styles.chartTrack}>
                <View
                  style={[
                    styles.chartBar,
                    {
                      height,
                      backgroundColor: isToday
                        ? tokens.color.primary
                        : mixColors(tokens.color.primary, tokens.color.surfaceMuted, 0.72),
                    },
                  ]}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.chartDay,
                  {
                    color: isToday ? tokens.color.primary : tokens.color.textTertiary,
                    fontWeight: isToday ? '800' : '600',
                  },
                ]}
              >
                {point.label}
              </Text>
            </View>
          )
        })}
      </View>
      <View style={styles.rowBetween}>
        <Text style={[styles.chartFoot, { color: tokens.color.textTertiary }]}>۷ روز گذشته</Text>
        <View style={styles.chartFootRow}>
          <TrendingUp color={tokens.color.textTertiary} size={12} />
          <Text style={[styles.chartFoot, { color: tokens.color.textTertiary }]}>
            بهترین روز: پنجشنبه
          </Text>
        </View>
      </View>
    </View>
  )
}

export function ShopFunnelCard() {
  const { tokens } = useTheme()
  return (
    <View style={styles.funnel}>
      <View style={styles.rowBetween}>
        <View style={{ gap: 2 }}>
          <Text style={[styles.kicker, { color: tokens.color.textTertiary }]}>
            نرخ تبدیل فروشگاه
          </Text>
          <Text style={[styles.funnelTotal, { color: tokens.color.textPrimary }]}>
            {trendLabel(SHOP_DEMO_KPI.conversionRate)}
          </Text>
        </View>
        <Badge label={`${fa(SHOP_DEMO_FUNNEL[0]?.value ?? 0)} بازدید`} tone="info" />
      </View>
      <View style={styles.funnelSteps}>
        {SHOP_DEMO_FUNNEL.map((step, index) => {
          const isLast = index === SHOP_DEMO_FUNNEL.length - 1
          return (
            <View key={step.label} style={styles.funnelStep}>
              <View style={styles.rowBetween}>
                <Text style={[styles.funnelLabel, { color: tokens.color.textSecondary }]}>
                  {step.label}
                </Text>
                <Text style={[styles.funnelValue, { color: tokens.color.textPrimary }]}>
                  {fa(step.value)}
                  <Text style={{ color: tokens.color.textTertiary }}>
                    {' '}
                    · {trendLabel(step.percent)}
                  </Text>
                </Text>
              </View>
              <View style={[styles.funnelTrack, { backgroundColor: tokens.color.surfaceMuted }]}>
                <View
                  style={[
                    styles.funnelFill,
                    {
                      width: `${Math.max(step.percent, 3)}%`,
                      backgroundColor: isLast ? tokens.color.success : tokens.color.primary,
                    },
                  ]}
                />
              </View>
            </View>
          )
        })}
      </View>
    </View>
  )
}

function SupportTab({
  active,
  label,
  count,
  onPress,
}: {
  active: boolean
  label: string
  count: number
  onPress: () => void
}) {
  const { tokens } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.supportTab,
        {
          backgroundColor: active
            ? mixColors(tokens.color.primary, tokens.color.surface, 0.86)
            : tokens.color.surfaceMuted,
        },
      ]}
    >
      <Text
        style={[
          styles.supportTabText,
          { color: active ? tokens.color.primary : tokens.color.textSecondary },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.supportTabCount,
          { color: active ? tokens.color.primary : tokens.color.textTertiary },
        ]}
      >
        {fa(count)}
      </Text>
    </Pressable>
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
        <Pressable accessibilityRole="button" onPress={() => onOpen(tab)} style={styles.panelLink}>
          <Text style={[styles.panelLinkText, { color: tokens.color.primary }]}>
            {sectionLabel}
          </Text>
          <ChevronLeft color={tokens.color.primary} size={14} />
        </Pressable>
      }
    >
      <View style={styles.supportTabs}>
        <SupportTab
          active={tab === 'tickets'}
          label="تیکت‌ها"
          count={openTickets.length}
          onPress={() => setTab('tickets')}
        />
        <SupportTab
          active={tab === 'questions'}
          label="پرسش‌ها"
          count={openQuestions.length}
          onPress={() => setTab('questions')}
        />
        <SupportTab
          active={tab === 'requests'}
          label="درخواست‌ها"
          count={pendingRequests.length}
          onPress={() => setTab('requests')}
        />
      </View>

      {tab === 'tickets'
        ? openTickets.slice(0, 3).map((ticket) => (
            <ShopOpsRow
              key={ticket.id}
              icon={
                <View
                  style={[
                    styles.feedIcon,
                    { backgroundColor: tint(tokens, tokens.color.danger).background },
                  ]}
                >
                  <Ticket color={tint(tokens, tokens.color.danger).color} size={16} />
                </View>
              }
              title={ticket.subject}
              subtitle={`${ticket.customer} · ${SHOP_TICKET_STATUS_LABELS[ticket.status]}`}
              badge={
                <Badge
                  label={SHOP_TICKET_PRIORITY_LABELS[ticket.priority]}
                  tone={priorityTone[ticket.priority]}
                />
              }
              side={
                <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                  {formatPersianDateTime(ticket.updatedAt)}
                </Text>
              }
              onPress={() => onOpen('tickets')}
            />
          ))
        : null}

      {tab === 'questions'
        ? openQuestions.slice(0, 3).map((question) => (
            <ShopOpsRow
              key={question.id}
              icon={
                <View
                  style={[
                    styles.feedIcon,
                    { backgroundColor: tint(tokens, tokens.color.primary).background },
                  ]}
                >
                  <MessageCircleQuestion
                    color={tint(tokens, tokens.color.primary).color}
                    size={16}
                  />
                </View>
              }
              title={question.question}
              subtitle={`${question.product} · ${question.customer}`}
              badge={
                <Badge
                  label={SHOP_QUESTION_STATUS_LABELS[question.status]}
                  tone={questionTone[question.status]}
                />
              }
              side={
                <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                  {formatPersianDateTime(question.createdAt)}
                </Text>
              }
              onPress={() => onOpen('questions')}
            />
          ))
        : null}

      {tab === 'requests'
        ? pendingRequests.slice(0, 3).map((request) => (
            <ShopOpsRow
              key={request.id}
              icon={
                <View
                  style={[
                    styles.feedIcon,
                    { backgroundColor: tint(tokens, tokens.color.success).background },
                  ]}
                >
                  <HandCoins color={tint(tokens, tokens.color.success).color} size={16} />
                </View>
              }
              title={request.customer}
              subtitle={`سفارش ${request.orderCode} · ${fa(request.installments)} قسط`}
              badge={
                <Badge
                  label={SHOP_REQUEST_STATUS_LABELS[request.status]}
                  tone={requestTone[request.status]}
                />
              }
              side={
                <Text style={[styles.feedSideText, { color: tokens.color.textPrimary }]}>
                  {formatMoney(request.amount)}
                </Text>
              }
              onPress={() => onOpen('requests')}
            />
          ))
        : null}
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
        <Pressable accessibilityRole="button" onPress={onOpenAll} style={styles.panelLink}>
          <Text style={[styles.panelLinkText, { color: tokens.color.primary }]}>همه سبدها</Text>
          <ChevronLeft color={tokens.color.primary} size={14} />
        </Pressable>
      }
    >
      {items.slice(0, 3).map((cart) => (
        <ShopOpsRow
          key={cart.id}
          icon={
            <View
              style={[
                styles.feedIcon,
                { backgroundColor: tint(tokens, tokens.color.warning).background },
              ]}
            >
              <ShoppingCart color={tint(tokens, tokens.color.warning).color} size={16} />
            </View>
          }
          title={cart.customer}
          subtitle={`${fa(cart.items)} قلم · ${formatMoney(cart.value)}`}
          badge={
            <Badge
              label={SHOP_CART_STATUS_LABELS[cart.status]}
              tone={cart.status === 'abandoned' ? 'warning' : 'info'}
            />
          }
          side={
            <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
              {formatPersianDateTime(cart.updatedAt)}
            </Text>
          }
          onPress={onOpenAll}
        />
      ))}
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
        <Pressable accessibilityRole="button" onPress={onOpenAll} style={styles.panelLink}>
          <Text style={[styles.panelLinkText, { color: tokens.color.primary }]}>همه کمپین‌ها</Text>
          <ChevronLeft color={tokens.color.primary} size={14} />
        </Pressable>
      }
    >
      {items.slice(0, 3).map((campaign) => (
        <ShopOpsRow
          key={campaign.id}
          icon={
            <View
              style={[
                styles.feedIcon,
                { backgroundColor: tint(tokens, tokens.color.info).background },
              ]}
            >
              <Megaphone color={tint(tokens, tokens.color.info).color} size={16} />
            </View>
          }
          title={campaign.title}
          subtitle={`${campaign.channel} · ${fa(campaign.conversions)} تبدیل`}
          badge={
            <Badge
              label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
              tone={campaignTone[campaign.status]}
            />
          }
          side={
            <Text style={[styles.feedSideText, { color: tokens.color.textSecondary }]}>
              {fa(campaign.reach)} نفر
            </Text>
          }
          onPress={onOpenAll}
        />
      ))}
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
    <View style={styles.sectionHead}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="بازگشت به فروشگاه"
        onPress={onBack}
        style={[styles.back, { backgroundColor: tokens.color.surfaceMuted }]}
      >
        <ChevronRight color={tokens.color.textSecondary} size={16} />
        <Text style={[styles.backText, { color: tokens.color.textSecondary }]}>فروشگاه</Text>
      </Pressable>
      <View style={styles.sectionHeadCopy}>
        <Text numberOfLines={1} style={[styles.sectionTitle, { color: tokens.color.textPrimary }]}>
          {title}
        </Text>
        {caption ? (
          <Text
            numberOfLines={1}
            style={[styles.sectionCaption, { color: tokens.color.textTertiary }]}
          >
            {caption}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  )
}

function ShopSummaryStrip({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: string }>
}) {
  const { tokens } = useTheme()
  return (
    <View style={[styles.summaryStrip, { backgroundColor: tokens.color.surface }]}>
      {items.map((item) => (
        <View
          key={item.label}
          style={[
            styles.summaryItem,
            { backgroundColor: mixColors(tokens.color.surfaceMuted, tokens.color.surface, 0.45) },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[styles.summaryLabel, { color: tokens.color.textTertiary }]}
          >
            {item.label}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.summaryValue, { color: item.tone || tokens.color.textPrimary }]}
          >
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  )
}

export function ShopPreviewNote({ children }: { children: ReactNode }) {
  const { tokens } = useTheme()
  return (
    <View style={styles.previewNote}>
      <BadgePercent color={tokens.color.textTertiary} size={13} />
      <Text style={[styles.previewNoteText, { color: tokens.color.textTertiary }]}>{children}</Text>
    </View>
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
      <View style={styles.screen}>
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
        <View style={[styles.thread, { backgroundColor: tokens.color.surface }]}>
          {active.messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.threadMessage,
                {
                  backgroundColor: message.self
                    ? mixColors(tokens.color.primary, tokens.color.surface, 0.91)
                    : tokens.color.surfaceMuted,
                },
                message.self ? styles.threadSelf : null,
              ]}
            >
              <View style={styles.threadMeta}>
                <Text style={[styles.threadAuthor, { color: tokens.color.textPrimary }]}>
                  {message.author}
                </Text>
                <Text style={[styles.threadTime, { color: tokens.color.textTertiary }]}>
                  {formatPersianDateTime(message.at)}
                </Text>
              </View>
              <Text style={[styles.threadBody, { color: tokens.color.textSecondary }]}>
                {message.body}
              </Text>
            </View>
          ))}
        </View>
        <View style={[styles.composer, { backgroundColor: tokens.color.surface }]}>
          <Text style={[styles.composerLabel, { color: tokens.color.textSecondary }]}>
            پاسخ به مشتری
          </Text>
          <TextInput
            accessibilityLabel="متن پاسخ"
            multiline
            numberOfLines={3}
            value={reply}
            onChangeText={(value) => {
              setReply(value)
              setSent(false)
            }}
            placeholder="پاسخ خود را بنویسید..."
            placeholderTextColor={tokens.color.textTertiary}
            style={[
              styles.composerInput,
              {
                backgroundColor: tokens.color.surfaceMuted,
                borderColor: tokens.color.border,
                color: tokens.color.textPrimary,
              },
            ]}
          />
          <View style={styles.composerActions}>
            <Text style={[styles.composerHint, { color: tokens.color.textTertiary }]}>
              {sent ? 'پاسخ در این پیش‌نمایش ثبت شد.' : 'پاسخ پس از اتصال API ارسال می‌شود.'}
            </Text>
            <Button
              label="ارسال پاسخ"
              size="sm"
              icon={<Send color={tokens.color.onPrimary} size={13} />}
              disabled={!reply.trim()}
              onPress={sendReply}
            />
          </View>
        </View>
        <ShopPreviewNote>
          این گفتگو نمایشی است؛ ارسال واقعی پاسخ به API پشتیبانی فروشگاه نیاز دارد.
        </ShopPreviewNote>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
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
        {tickets.map((ticket) => (
          <ShopOpsRow
            key={ticket.id}
            icon={
              <View
                style={[
                  styles.feedIcon,
                  { backgroundColor: tint(tokens, tokens.color.danger).background },
                ]}
              >
                <Headphones color={tint(tokens, tokens.color.danger).color} size={16} />
              </View>
            }
            title={ticket.subject}
            subtitle={`${ticket.customer} · ${SHOP_TICKET_STATUS_LABELS[ticket.status]}`}
            badge={
              <Badge
                label={SHOP_TICKET_PRIORITY_LABELS[ticket.priority]}
                tone={priorityTone[ticket.priority]}
              />
            }
            side={
              <View style={{ alignItems: 'flex-end', gap: 3 }}>
                <Badge
                  label={SHOP_TICKET_STATUS_LABELS[ticket.status]}
                  tone={ticketTone[ticket.status]}
                />
                <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                  {formatPersianDateTime(ticket.updatedAt)}
                </Text>
              </View>
            }
            onPress={() => {
              setActiveId(ticket.id)
              setReply('')
              setSent(false)
            }}
          />
        ))}
      </ModulePanel>
      <ShopPreviewNote>
        تیکت‌ها در این مرحله نمایشی هستند و به صندوق پشتیبانی متصل نیستند.
      </ShopPreviewNote>
    </View>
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
      <View style={styles.screen}>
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
        <View style={[styles.questionCard, { backgroundColor: tokens.color.surface }]}>
          <Text style={[styles.questionMeta, { color: tokens.color.textTertiary }]}>
            {active.product}
          </Text>
          <Text style={[styles.questionText, { color: tokens.color.textPrimary }]}>
            {active.question}
          </Text>
          <Text style={[styles.questionMeta, { color: tokens.color.textTertiary }]}>
            {active.customer} · {formatPersianDateTime(active.createdAt)}
          </Text>
        </View>
        {active.answer && !editing ? (
          <View
            style={[
              styles.answerCard,
              {
                backgroundColor: mixColors(tokens.color.success, tokens.color.surface, 0.94),
              },
            ]}
          >
            <Text style={[styles.answerTitle, { color: tokens.color.textPrimary }]}>
              پاسخ فروشگاه
            </Text>
            <Text style={[styles.answerText, { color: tokens.color.textSecondary }]}>
              {active.answer}
            </Text>
            <Button
              label="ویرایش پاسخ"
              variant="secondary"
              size="sm"
              onPress={() => setEditing(true)}
            />
          </View>
        ) : (
          <View style={[styles.composer, { backgroundColor: tokens.color.surface }]}>
            <Text style={[styles.composerLabel, { color: tokens.color.textSecondary }]}>
              پاسخ به پرسش مشتری
            </Text>
            <TextInput
              accessibilityLabel="پاسخ پرسش"
              multiline
              numberOfLines={4}
              value={answer}
              onChangeText={setAnswer}
              placeholder="پاسخ روشن و کوتاه بنویسید..."
              placeholderTextColor={tokens.color.textTertiary}
              style={[
                styles.composerInput,
                {
                  backgroundColor: tokens.color.surfaceMuted,
                  borderColor: tokens.color.border,
                  color: tokens.color.textPrimary,
                },
              ]}
            />
            <View style={styles.composerActions}>
              <Text style={[styles.composerHint, { color: tokens.color.textTertiary }]}>
                پاسخ در این پیش‌نمایش ذخیره می‌شود.
              </Text>
              <Button
                label={active.answer ? 'ذخیره پاسخ' : 'ثبت پاسخ'}
                size="sm"
                icon={<Check color={tokens.color.onPrimary} size={13} />}
                disabled={!answer.trim()}
                onPress={saveAnswer}
              />
            </View>
          </View>
        )}
        <ShopPreviewNote>
          پاسخ‌ها فعلاً محلی هستند؛ اتصال به API پرسش‌های محصول در گام بعدی انجام می‌شود.
        </ShopPreviewNote>
      </View>
    )
  }

  if (activeComment) {
    const isPublished = activeComment.status === 'published'
    return (
      <View style={styles.screen}>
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
        <View style={[styles.questionCard, { backgroundColor: tokens.color.surface }]}>
          <Text style={[styles.questionMeta, { color: tokens.color.textTertiary }]}>
            {activeComment.product}
          </Text>
          <Text style={[styles.questionText, { color: tokens.color.textPrimary }]}>
            {activeComment.body}
          </Text>
          <View style={styles.commentRating}>
            <Star color={tokens.color.warning} fill={tokens.color.warning} size={13} />
            <Text style={[styles.commentRatingText, { color: tokens.color.warning }]}>
              {activeComment.rating.toLocaleString('fa-IR')} از ۵
            </Text>
          </View>
          <Text style={[styles.questionMeta, { color: tokens.color.textTertiary }]}>
            {activeComment.customer} · {formatPersianDateTime(activeComment.createdAt)}
          </Text>
        </View>
        {activeComment.reply && !commentEditing ? (
          <View
            style={[
              styles.answerCard,
              {
                backgroundColor: mixColors(tokens.color.success, tokens.color.surface, 0.94),
              },
            ]}
          >
            <Text style={[styles.answerTitle, { color: tokens.color.textPrimary }]}>
              پاسخ فروشگاه
            </Text>
            <Text style={[styles.answerText, { color: tokens.color.textSecondary }]}>
              {activeComment.reply}
            </Text>
            <Button
              label="ویرایش پاسخ"
              variant="secondary"
              size="sm"
              onPress={() => setCommentEditing(true)}
            />
          </View>
        ) : (
          <View style={[styles.composer, { backgroundColor: tokens.color.surface }]}>
            <Text style={[styles.composerLabel, { color: tokens.color.textSecondary }]}>
              پاسخ به کامنت مشتری
            </Text>
            <TextInput
              accessibilityLabel="پاسخ کامنت"
              multiline
              numberOfLines={4}
              value={commentReply}
              onChangeText={setCommentReply}
              placeholder="پاسخ محترمانه و کوتاه بنویسید..."
              placeholderTextColor={tokens.color.textTertiary}
              style={[
                styles.composerInput,
                {
                  backgroundColor: tokens.color.surfaceMuted,
                  borderColor: tokens.color.border,
                  color: tokens.color.textPrimary,
                },
              ]}
            />
            <View style={styles.composerActions}>
              <Text style={[styles.composerHint, { color: tokens.color.textTertiary }]}>
                پاسخ در این پیش‌نمایش ذخیره می‌شود.
              </Text>
              <Button
                label={activeComment.reply ? 'ذخیره پاسخ' : 'ثبت پاسخ'}
                size="sm"
                icon={<Check color={tokens.color.onPrimary} size={13} />}
                disabled={!commentReply.trim()}
                onPress={saveCommentReply}
              />
            </View>
          </View>
        )}
        <View style={styles.commentActions}>
          <Button
            label={isPublished ? 'پنهان کردن کامنت' : 'انتشار کامنت'}
            variant={isPublished ? 'secondary' : 'primary'}
            size="sm"
            icon={
              isPublished ? (
                <Eye color={tokens.color.textPrimary} size={13} />
              ) : (
                <Check color={tokens.color.onPrimary} size={13} />
              )
            }
            onPress={() => setCommentStatus(activeComment.id, isPublished ? 'hidden' : 'published')}
          />
        </View>
        <ShopPreviewNote>
          انتشار، پنهان‌سازی و پاسخ در این پیش‌نمایش محلی است؛ اتصال به API کامنت‌ها در گام بعدی
          انجام می‌شود.
        </ShopPreviewNote>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <ShopSectionHeader
        title="پرسش‌ها و کامنت‌ها"
        caption="پاسخ و مدیریت بازخورد مشتریان"
        onBack={onBack}
        action={<Badge label="پیش‌نمایش" tone="neutral" />}
      />
      <View style={styles.supportTabs}>
        <SupportTab
          active={mode === 'questions'}
          label="پرسش‌ها"
          count={openCount}
          onPress={() => setMode('questions')}
        />
        <SupportTab
          active={mode === 'comments'}
          label="کامنت‌ها"
          count={pendingComments}
          onPress={() => setMode('comments')}
        />
      </View>

      {mode === 'questions' ? (
        <View style={{ gap: 12 }}>
          <ShopSummaryStrip
            items={[
              { label: 'بی‌پاسخ', value: fa(openCount), tone: tokens.color.warning },
              { label: 'پاسخ داده‌شده', value: fa(questions.length - openCount) },
              { label: 'کل پرسش‌ها', value: fa(questions.length) },
            ]}
          />
          <ModulePanel title="پرسش‌های مشتریان" caption="پرسش‌های بی‌پاسخ در اولویت هستند">
            {questions.map((question) => (
              <ShopOpsRow
                key={question.id}
                icon={
                  <View
                    style={[
                      styles.feedIcon,
                      { backgroundColor: tint(tokens, tokens.color.primary).background },
                    ]}
                  >
                    <MessageCircleQuestion
                      color={tint(tokens, tokens.color.primary).color}
                      size={16}
                    />
                  </View>
                }
                title={question.question}
                subtitle={`${question.product} · ${question.customer}`}
                badge={
                  <Badge
                    label={SHOP_QUESTION_STATUS_LABELS[question.status]}
                    tone={questionTone[question.status]}
                  />
                }
                side={
                  <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                    {formatPersianDateTime(question.createdAt)}
                  </Text>
                }
                onPress={() => openQuestion(question)}
              />
            ))}
          </ModulePanel>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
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
            {comments.map((comment) => (
              <ShopOpsRow
                key={comment.id}
                icon={
                  <View
                    style={[
                      styles.feedIcon,
                      { backgroundColor: tint(tokens, tokens.color.warning).background },
                    ]}
                  >
                    <MessageSquareText color={tint(tokens, tokens.color.warning).color} size={16} />
                  </View>
                }
                title={comment.body}
                subtitle={`${comment.product} · ${comment.customer}`}
                badge={
                  <Badge
                    label={SHOP_COMMENT_STATUS_LABELS[comment.status]}
                    tone={commentTone[comment.status]}
                  />
                }
                side={
                  <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                    {formatPersianDateTime(comment.createdAt)}
                  </Text>
                }
                onPress={() => openComment(comment)}
              />
            ))}
          </ModulePanel>
        </View>
      )}

      <ShopPreviewNote>
        پرسش‌ها و کامنت‌ها نمایشی هستند؛ پاسخ‌ها و وضعیت انتشار پس از اتصال API ذخیره می‌شوند.
      </ShopPreviewNote>
    </View>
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
    <View style={styles.screen}>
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
        {requests.map((request) => {
          const progress = Math.round((request.paidCount / request.installments) * 100)
          return (
            <View
              key={request.id}
              style={[styles.request, { borderBottomColor: tokens.color.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={[styles.requestTitle, { color: tokens.color.textPrimary }]}>
                    {request.customer}
                  </Text>
                  <Text style={[styles.requestMeta, { color: tokens.color.textTertiary }]}>
                    سفارش {request.orderCode} · {fa(request.installments)} قسط
                  </Text>
                </View>
                <Badge
                  label={SHOP_REQUEST_STATUS_LABELS[request.status]}
                  tone={requestTone[request.status]}
                />
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.requestAmount, { color: tokens.color.textSecondary }]}>
                  {formatMoney(request.amount)}
                </Text>
                <Text style={[styles.requestMeta, { color: tokens.color.textTertiary }]}>
                  سررسید {formatPersianDate(request.dueAt)}
                </Text>
              </View>
              <View style={[styles.requestTrack, { backgroundColor: tokens.color.surfaceMuted }]}>
                <View
                  style={[
                    styles.requestFill,
                    { width: `${progress}%`, backgroundColor: tokens.color.primary },
                  ]}
                />
              </View>
              <Text style={[styles.requestMeta, { color: tokens.color.textTertiary }]}>
                {fa(request.paidCount)} از {fa(request.installments)} قسط پرداخت‌شده
              </Text>
              {request.status === 'pending' ? (
                <View style={styles.requestActions}>
                  <Button
                    label="تأیید درخواست"
                    size="sm"
                    icon={<Check color={tokens.color.onPrimary} size={13} />}
                    onPress={() => decide(request.id, 'approved')}
                  />
                  <Button
                    label="رد درخواست"
                    variant="secondary"
                    size="sm"
                    icon={<X color={tokens.color.textPrimary} size={13} />}
                    onPress={() => decide(request.id, 'rejected')}
                  />
                </View>
              ) : null}
            </View>
          )
        })}
      </ModulePanel>
      <ShopPreviewNote>
        تأیید و رد در این پیش‌نمایش فقط در حافظه صفحه اعمال می‌شود و به API وابسته است.
      </ShopPreviewNote>
    </View>
  )
}

export function ShopCartsScreen({ onBack }: { onBack: () => void }) {
  const { tokens } = useTheme()
  const [reminded, setReminded] = useState<string[]>([])
  const abandoned = SHOP_DEMO_CARTS.filter((cart) => cart.status === 'abandoned')
  const abandonedValue = abandoned.reduce((sum, cart) => sum + cart.value, 0)

  return (
    <View style={styles.screen}>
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
        {SHOP_DEMO_CARTS.map((cart) => {
          const isReminded = reminded.includes(cart.id)
          return (
            <View
              key={cart.id}
              style={[styles.cartRow, { borderBottomColor: tokens.color.border }]}
            >
              <View
                style={[
                  styles.feedIcon,
                  { backgroundColor: tint(tokens, tokens.color.warning).background },
                ]}
              >
                <ShoppingCart color={tint(tokens, tokens.color.warning).color} size={16} />
              </View>
              <View style={styles.feedCopy}>
                <View style={styles.feedTitleRow}>
                  <Text
                    numberOfLines={1}
                    style={[styles.feedTitle, { color: tokens.color.textPrimary }]}
                  >
                    {cart.customer}
                  </Text>
                  <Badge
                    label={SHOP_CART_STATUS_LABELS[cart.status]}
                    tone={cart.status === 'abandoned' ? 'warning' : 'info'}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.feedSubtitle, { color: tokens.color.textTertiary }]}
                >
                  {fa(cart.items)} قلم · {formatMoney(cart.value)} ·{' '}
                  {formatPersianDateTime(cart.updatedAt)}
                </Text>
              </View>
              <Button
                label={isReminded ? 'یادآوری شد' : 'یادآوری'}
                variant="secondary"
                size="sm"
                disabled={isReminded || cart.status !== 'abandoned'}
                onPress={() => setReminded((current) => [...current, cart.id])}
              />
            </View>
          )
        })}
      </ModulePanel>
      <ShopPreviewNote>
        سبدها نمایشی هستند؛ اتصال به داده واقعی سبد خرید به API فروشگاه نیاز دارد.
      </ShopPreviewNote>
    </View>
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
    <View style={styles.screen}>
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
      <View style={styles.campaignList}>
        {campaigns.map((campaign) => (
          <View
            key={campaign.id}
            style={[styles.campaignCard, { backgroundColor: tokens.color.surface }]}
          >
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, gap: 1 }}>
                <Text
                  numberOfLines={1}
                  style={[styles.campaignTitle, { color: tokens.color.textPrimary }]}
                >
                  {campaign.title}
                </Text>
                <Text style={[styles.campaignChannel, { color: tokens.color.textTertiary }]}>
                  {campaign.channel}
                </Text>
              </View>
              <Badge
                label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
                tone={campaignTone[campaign.status]}
              />
            </View>
            <View
              style={[
                styles.campaignMetrics,
                {
                  backgroundColor: mixColors(tokens.color.surfaceMuted, tokens.color.surface, 0.55),
                },
              ]}
            >
              <View style={styles.campaignMetric}>
                <Text style={[styles.campaignMetricLabel, { color: tokens.color.textTertiary }]}>
                  دسترسی
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.campaignMetricValue, { color: tokens.color.textPrimary }]}
                >
                  {fa(campaign.reach)}
                </Text>
              </View>
              <View style={styles.campaignMetric}>
                <Text style={[styles.campaignMetricLabel, { color: tokens.color.textTertiary }]}>
                  تبدیل
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.campaignMetricValue, { color: tokens.color.textPrimary }]}
                >
                  {fa(campaign.conversions)}
                </Text>
              </View>
              <View style={styles.campaignMetric}>
                <Text style={[styles.campaignMetricLabel, { color: tokens.color.textTertiary }]}>
                  بودجه
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.campaignMetricValue, { color: tokens.color.textPrimary }]}
                >
                  {formatMoney(campaign.budget)}
                </Text>
              </View>
            </View>
            <View style={styles.campaignFoot}>
              <View style={styles.campaignDate}>
                <CalendarDays color={tokens.color.textTertiary} size={12} />
                <Text style={[styles.campaignDateText, { color: tokens.color.textTertiary }]}>
                  {formatPersianDate(campaign.startsAt)} تا {formatPersianDate(campaign.endsAt)}
                </Text>
              </View>
              <Button
                label={campaign.status === 'active' ? 'توقف کمپین' : 'فعال‌سازی'}
                variant="secondary"
                size="sm"
                icon={
                  campaign.status === 'active' ? (
                    <Pause color={tokens.color.textPrimary} size={13} />
                  ) : (
                    <Play color={tokens.color.textPrimary} size={13} />
                  )
                }
                onPress={() => toggle(campaign.id)}
              />
            </View>
          </View>
        ))}
      </View>
      <ShopPreviewNote>
        تغییر وضعیت کمپین‌ها در این پیش‌نمایش محلی است و به API کمپین نیاز دارد.
      </ShopPreviewNote>
    </View>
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
    <View style={styles.screen}>
      <ShopSectionHeader
        title="گزارش‌های فروش"
        caption="فروش، بازدید، سبدها و مسیر قیف"
        onBack={onBack}
        action={<Badge label="۷ روز گذشته" tone="neutral" />}
      />
      <View style={styles.kpiRow}>
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: mixColors(tokens.color.primary, tokens.color.surface, 0.93),
              borderColor: mixColors(tokens.color.primary, tokens.color.surface, 0.82),
            },
          ]}
        >
          <View style={styles.kpiLabelRow}>
            <TrendingUp color={tokens.color.primary} size={12} />
            <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>فروش امروز</Text>
          </View>
          <Text numberOfLines={1} style={[styles.kpiValue, { color: tokens.color.primary }]}>
            {formatMoney(todaySales)}
          </Text>
          <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
            {fa(todayOrders)} سفارش امروز · رشد {trendLabel(SHOP_DEMO_KPI.salesGrowth)}
          </Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: tokens.color.surface }]}>
          <View style={styles.kpiLabelRow}>
            <Eye color={tokens.color.textTertiary} size={12} />
            <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
              بازدید امروز
            </Text>
          </View>
          <Text style={[styles.kpiValue, { color: tokens.color.textPrimary }]}>
            {fa(SHOP_DEMO_KPI.visits)}
          </Text>
          <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
            رشد {trendLabel(SHOP_DEMO_KPI.visitsGrowth)}
          </Text>
        </View>
      </View>
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { backgroundColor: tokens.color.surface }]}>
          <View style={styles.kpiLabelRow}>
            <Users color={tokens.color.textTertiary} size={12} />
            <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
              افراد آنلاین
            </Text>
          </View>
          <Text style={[styles.kpiValue, { color: tokens.color.textPrimary }]}>
            {fa(SHOP_DEMO_KPI.online)}
          </Text>
          <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
            همین حالا در فروشگاه
          </Text>
        </View>
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: mixColors(tokens.color.warning, tokens.color.surface, 0.93),
            },
          ]}
        >
          <View style={styles.kpiLabelRow}>
            <ShoppingCart color={tokens.color.warning} size={12} />
            <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>سبد رهاشده</Text>
          </View>
          <Text style={[styles.kpiValue, { color: tokens.color.warning }]}>
            {fa(SHOP_DEMO_KPI.abandonedCarts)}
          </Text>
          <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
            نیازمند پیگیری
          </Text>
        </View>
      </View>

      <ModulePanel title="روند فروش" caption="فروش روزانه در ۷ روز گذشته">
        <ShopSalesChart todayValue={todaySales} />
      </ModulePanel>
      <ModulePanel title="مسیر قیف" caption="از بازدید تا خرید موفق">
        <ShopFunnelCard />
      </ModulePanel>

      <ModulePanel title="عملکرد کمپین‌ها" caption="دسترسی و تبدیل هر کانال">
        {SHOP_DEMO_CAMPAIGNS.map((campaign) => (
          <ShopOpsRow
            key={campaign.id}
            icon={
              <View
                style={[
                  styles.feedIcon,
                  { backgroundColor: tint(tokens, tokens.color.info).background },
                ]}
              >
                <Megaphone color={tint(tokens, tokens.color.info).color} size={16} />
              </View>
            }
            title={campaign.title}
            subtitle={`${campaign.channel} · ${fa(campaign.reach)} نفر`}
            badge={
              <Badge
                label={SHOP_CAMPAIGN_STATUS_LABELS[campaign.status]}
                tone={campaignTone[campaign.status]}
              />
            }
            side={
              <Text style={[styles.feedSideText, { color: tokens.color.textPrimary }]}>
                {fa(campaign.conversions)} تبدیل
              </Text>
            }
          />
        ))}
      </ModulePanel>

      <ModulePanel title="سبدهای خرید" caption="وضعیت سبدهای اخیر">
        {SHOP_DEMO_CARTS.slice(0, 3).map((cart) => (
          <ShopOpsRow
            key={cart.id}
            icon={
              <View
                style={[
                  styles.feedIcon,
                  { backgroundColor: tint(tokens, tokens.color.warning).background },
                ]}
              >
                <ShoppingCart color={tint(tokens, tokens.color.warning).color} size={16} />
              </View>
            }
            title={cart.customer}
            subtitle={`${fa(cart.items)} قلم · ${formatMoney(cart.value)}`}
            badge={
              <Badge
                label={SHOP_CART_STATUS_LABELS[cart.status]}
                tone={cart.status === 'abandoned' ? 'warning' : 'info'}
              />
            }
            side={
              <Text style={[styles.feedSideText, { color: tokens.color.textTertiary }]}>
                {formatPersianDateTime(cart.updatedAt)}
              </Text>
            }
          />
        ))}
      </ModulePanel>

      <View style={styles.reportFoot}>
        <Clock color={tokens.color.textTertiary} size={13} />
        <Text style={[styles.reportFootText, { color: tokens.color.textTertiary }]}>
          گزارش‌های بازدید، افراد آنلاین، سبدها، کمپین‌ها و قیف تا اتصال API نمایشی هستند.
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { gap: 12, direction: 'rtl' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  opsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    direction: 'rtl',
    padding: 8,
    borderRadius: 20,
  },
  op: { width: '25%', alignItems: 'center', gap: 5, paddingVertical: 7 },
  opIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opBadge: {
    position: 'absolute',
    top: -4,
    left: -5,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opBadgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '800' },
  opLabel: { maxWidth: '100%', fontSize: 9, fontWeight: '600', textAlign: 'center' },
  kicker: { fontSize: 9, fontWeight: '600', textAlign: 'right' },
  chart: { gap: 12 },
  chartTotal: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  trendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  trendText: { fontSize: 9, fontWeight: '800' },
  chartBars: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'flex-end',
    gap: 6,
    height: 104,
    paddingTop: 4,
  },
  chartColumn: { flex: 1, alignItems: 'center', gap: 6, height: '100%' },
  chartTrack: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartBar: { width: '100%', maxWidth: 24, borderRadius: 7 },
  chartDay: { fontSize: 8, textAlign: 'center' },
  chartFoot: { fontSize: 9, textAlign: 'right' },
  chartFootRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  funnel: { gap: 14 },
  funnelTotal: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  funnelSteps: { gap: 9 },
  funnelStep: { gap: 4 },
  funnelLabel: { flex: 1, fontSize: 10, textAlign: 'right' },
  funnelValue: { fontSize: 10, fontWeight: '700', textAlign: 'left' },
  funnelTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  funnelFill: { height: '100%', borderRadius: 999 },
  supportTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 4 },
  supportTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 28,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  supportTabText: { fontSize: 10, fontWeight: '600' },
  supportTabCount: { fontSize: 8, fontWeight: '800' },
  panelLink: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  panelLinkText: { fontSize: 10, fontWeight: '700' },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 52,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  feedIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  feedCopy: { flex: 1, gap: 2, minWidth: 0 },
  feedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  feedTitle: { flexShrink: 1, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  feedSubtitle: { fontSize: 10, textAlign: 'right' },
  feedSide: { alignItems: 'flex-end', flexShrink: 0, gap: 2 },
  feedSideText: { fontSize: 9, textAlign: 'left' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    flexShrink: 0,
  },
  backText: { fontSize: 10, fontWeight: '700' },
  sectionHeadCopy: { flex: 1, gap: 1, minWidth: 0 },
  sectionTitle: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  sectionCaption: { fontSize: 10, textAlign: 'right' },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 4,
    borderRadius: 18,
  },
  summaryItem: {
    flex: 1,
    minWidth: 90,
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
  },
  summaryLabel: { fontSize: 9, textAlign: 'right' },
  summaryValue: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  previewNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, paddingHorizontal: 4 },
  previewNoteText: { flex: 1, fontSize: 9, lineHeight: 18, textAlign: 'right' },
  thread: { gap: 8, padding: 14, borderRadius: 20 },
  threadMessage: {
    maxWidth: '86%',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 14,
  },
  threadSelf: { alignSelf: 'flex-end' },
  threadMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  threadAuthor: { fontSize: 10, fontWeight: '800', textAlign: 'right' },
  threadTime: { fontSize: 9 },
  threadBody: { fontSize: 11, lineHeight: 21, textAlign: 'right' },
  composer: { gap: 8, padding: 12, borderRadius: 18 },
  composerLabel: { fontSize: 10, fontWeight: '700', textAlign: 'right' },
  composerInput: {
    minHeight: 72,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 14,
    fontSize: 12,
    lineHeight: 21,
    textAlignVertical: 'top',
    textAlign: 'right',
  },
  composerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  composerHint: { flex: 1, fontSize: 9, textAlign: 'right' },
  questionCard: { gap: 6, padding: 14, borderRadius: 18 },
  questionMeta: { fontSize: 9, textAlign: 'right' },
  commentRating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  commentRatingText: { fontSize: 10, fontWeight: '700' },
  commentActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  questionText: { fontSize: 13, fontWeight: '600', lineHeight: 22, textAlign: 'right' },
  answerCard: { gap: 6, padding: 14, borderRadius: 18 },
  answerTitle: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  answerText: { fontSize: 11, lineHeight: 21, textAlign: 'right' },
  request: { gap: 7, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  requestTitle: { fontSize: 12, lineHeight: 20, fontWeight: '700', textAlign: 'right' },
  requestMeta: { fontSize: 9, textAlign: 'right' },
  requestAmount: { fontSize: 10, textAlign: 'right' },
  requestTrack: { height: 6, borderRadius: 999, overflow: 'hidden' },
  requestFill: { height: '100%', borderRadius: 999 },
  requestActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  campaignList: { gap: 10 },
  campaignCard: { gap: 10, padding: 13, borderRadius: 18 },
  campaignTitle: { fontSize: 12, lineHeight: 20, fontWeight: '800', textAlign: 'right' },
  campaignChannel: { fontSize: 9, textAlign: 'right' },
  campaignMetrics: {
    flexDirection: 'row',
    gap: 6,
    padding: 8,
    borderRadius: 12,
  },
  campaignMetric: { flex: 1, gap: 1, minWidth: 0 },
  campaignMetricLabel: { fontSize: 8, textAlign: 'right' },
  campaignMetricValue: { fontSize: 11, fontWeight: '800', textAlign: 'right' },
  campaignFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  campaignDate: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  campaignDateText: { fontSize: 8, textAlign: 'right' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    gap: 3,
    minWidth: 0,
    padding: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 18,
  },
  kpiLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kpiLabel: { fontSize: 10, fontWeight: '600', textAlign: 'right' },
  kpiValue: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  kpiCaption: { fontSize: 9, textAlign: 'right' },
  reportFoot: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, paddingHorizontal: 4 },
  reportFootText: { flex: 1, fontSize: 9, lineHeight: 18, textAlign: 'right' },
})
