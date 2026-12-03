import { useState } from 'react'
import { RefreshCw, SlidersHorizontal, X } from 'lucide-react'
import type { Conversation, ConversationStatus, SupportLevel } from '@superapp/chat-contracts'
import {
  CHAT_SOURCE_LABELS,
  CHAT_SOURCE_OPTIONS,
  CONVERSATION_STATUS_LABELS,
  CONVERSATION_STATUS_OPTIONS,
  SUPPORT_LEVEL_LABELS,
  SUPPORT_LEVEL_OPTIONS,
  assigneeName,
  conversationTitle,
  countActiveFilters,
  formatInboxTimestamp,
  type ConversationListProps,
  type ConversationRouteProps,
} from '@superapp/conversation-inbox'
import { useTheme } from '@superapp/theme'
import { Avatar, Badge, Button, Card, FilterChip, SearchBar, Select } from './primitives'
import { EmptyState, ErrorState, OfflineBanner, Skeleton } from './feedback'
import { InfiniteList } from './lists'

export function SupportLevelBadge({ level }: { level: SupportLevel }) {
  return (
    <Badge
      label={SUPPORT_LEVEL_LABELS[level]}
      tone={level === 'level_1' ? 'info' : level === 'level_2' ? 'warning' : 'danger'}
    />
  )
}

export function AssigneeAvatar({ conversation }: { conversation: Conversation }) {
  return <Avatar label={conversation.assignee?.name || 'بدون اپراتور'} size="sm" />
}

export function LastMessagePreview({ conversation }: { conversation: Conversation }) {
  const { tokens } = useTheme()
  return (
    <span className="inbox-preview" style={{ color: tokens.color.textSecondary }}>
      {conversation.last_message || 'بدون پیام'}
    </span>
  )
}

export function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <>
      <span className="inbox-unread-count" aria-hidden="true">
        {count.toLocaleString('fa-IR')}
      </span>
      <span className="ui-visually-hidden">{`${count.toLocaleString('fa-IR')} خوانده‌نشده`}</span>
    </>
  )
}

export function ConversationListItem({
  conversation,
  onPress,
}: {
  conversation: Conversation
  onPress: () => void
}) {
  const { tokens } = useTheme()
  const title = conversationTitle(conversation)

  return (
    <Card onPress={onPress}>
      <span className="inbox-item-top">
        <Avatar label={conversation.customer.initials || title} size="lg" />
        <span className="inbox-item-content">
          <span className="inbox-item-title">
            <strong style={{ color: tokens.color.textPrimary }}>{title}</strong>
            {conversation.unread_count > 0 ? (
              <i className="inbox-unread-dot" aria-hidden="true" />
            ) : null}
          </span>
          <LastMessagePreview conversation={conversation} />
          <span className="inbox-item-footer">
            <span className="inbox-badges">
              <Badge label={CHAT_SOURCE_LABELS[conversation.source]} />
              <SupportLevelBadge level={conversation.support_level} />
            </span>
            <span className="inbox-assignee">
              <AssigneeAvatar conversation={conversation} />
              <span style={{ color: tokens.color.textTertiary }}>{assigneeName(conversation)}</span>
            </span>
          </span>
        </span>
        <span className="inbox-item-aside">
          <span className="inbox-item-time" style={{ color: tokens.color.textTertiary }}>
            {formatInboxTimestamp(conversation.last_message_at)}
          </span>
          <UnreadBadge count={conversation.unread_count} />
        </span>
      </span>
    </Card>
  )
}

function LoadingList() {
  return (
    <div className="inbox-loading" aria-label="در حال بارگذاری گفتگوها">
      {[0, 1, 2].map((item) => (
        <Card key={item}>
          <div className="inbox-skeleton">
            <Skeleton width="55%" height={20} />
            <Skeleton width="85%" />
            <Skeleton width="70%" />
          </div>
        </Card>
      ))}
    </div>
  )
}

export function ConversationList({ inbox, onOpenConversation }: ConversationListProps) {
  const { tokens } = useTheme()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeFilters = countActiveFilters(inbox.filters)
  const hasFilters = activeFilters > 0 || Boolean(inbox.filters.search)
  const operators = inbox.operators.map((operator) => ({
    value: operator.id,
    label: operator.name,
  }))
  const unreadMessages = inbox.items.reduce((sum, item) => sum + item.unread_count, 0)

  const emptyState = (
    <EmptyState
      title={inbox.dataSource === 'cache' ? 'داده آفلاین موجود نیست' : 'گفتگویی پیدا نشد'}
      description={
        inbox.dataSource === 'cache'
          ? 'داده آفلاین متناسب با این فیلترها موجود نیست.'
          : 'فیلترها یا عبارت جستجو را تغییر دهید.'
      }
      actionLabel={hasFilters ? 'پاک کردن فیلترها' : 'بازخوانی'}
      onAction={hasFilters ? inbox.clearFilters : () => void inbox.refresh()}
    />
  )

  return (
    <section className="inbox messenger-inbox" aria-label="صف گفتگوها">
      <div className="inbox-toolbar">
        <SearchBar
          value={inbox.filters.search || ''}
          onChangeText={(search) => inbox.setFilters({ search })}
          placeholder="جستجو در گفتگوها..."
        />
        <button
          type="button"
          className={`inbox-filter-toggle${filtersOpen ? ' is-active' : ''}`}
          aria-label="فیلترهای گفتگو"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((value) => !value)}
        >
          <SlidersHorizontal size={17} />
          <span>فیلتر</span>
          {activeFilters > 0 ? <b>{activeFilters.toLocaleString('fa-IR')}</b> : null}
        </button>
      </div>

      <div className="inbox-chip-row">
        <div className="inbox-chips">
          <FilterChip label="همه" selected={!hasFilters} onPress={inbox.clearFilters} />
          <FilterChip
            label="خوانده‌نشده"
            selected={Boolean(inbox.filters.unread_only)}
            onPress={() => inbox.setFilters({ unread_only: !inbox.filters.unread_only })}
          />
        </div>
        <div className="inbox-list-tools">
          {inbox.dataSource ? (
            <Badge
              label={inbox.dataSource === 'cache' ? 'آفلاین' : 'آنلاین'}
              tone={inbox.dataSource === 'cache' ? 'warning' : 'success'}
            />
          ) : null}
          <button
            type="button"
            className="inbox-refresh"
            aria-label="بازخوانی"
            aria-busy={inbox.isRefreshing}
            onClick={() => void inbox.refresh()}
          >
            <RefreshCw size={16} className={inbox.isRefreshing ? 'is-spinning' : undefined} />
          </button>
        </div>
      </div>

      <div className={`inbox-filters${filtersOpen ? ' is-open' : ''}`}>
        <div className="inbox-filters-heading">
          <strong style={{ color: tokens.color.textPrimary }}>فیلترهای بیشتر</strong>
          <button type="button" aria-label="بستن فیلترها" onClick={() => setFiltersOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="inbox-chips">
          {SUPPORT_LEVEL_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={inbox.filters.support_level === option.value}
              onPress={() =>
                inbox.setFilters({
                  support_level:
                    inbox.filters.support_level === option.value ? undefined : option.value,
                })
              }
            />
          ))}
        </div>
        <div className="inbox-selects">
          <Select
            label="وضعیت"
            value={inbox.filters.status || ''}
            options={CONVERSATION_STATUS_OPTIONS}
            placeholder="همه وضعیت‌ها"
            onChange={(value) =>
              inbox.setFilters({ status: (value || undefined) as ConversationStatus | undefined })
            }
          />
          <Select
            label="کانال"
            value={inbox.filters.source || ''}
            options={CHAT_SOURCE_OPTIONS}
            placeholder="همه کانال‌ها"
            onChange={(value) =>
              inbox.setFilters({
                source: (value || undefined) as Conversation['source'] | undefined,
              })
            }
          />
          {operators.length > 0 ? (
            <Select
              label="اپراتور"
              value={inbox.filters.assignee_operator_id || ''}
              options={operators}
              placeholder="همه اپراتوران"
              onChange={(value) => inbox.setFilters({ assignee_operator_id: value || undefined })}
            />
          ) : null}
        </div>
        {hasFilters ? (
          <Button label="پاک کردن فیلترها" variant="ghost" size="sm" onPress={inbox.clearFilters} />
        ) : null}
      </div>
      {filtersOpen ? (
        <button
          type="button"
          className="inbox-filter-backdrop"
          aria-label="بستن پنل فیلترها"
          onClick={() => setFiltersOpen(false)}
        />
      ) : null}

      <div className="inbox-list-summary">
        <span style={{ color: tokens.color.textSecondary }}>
          {inbox.items.length.toLocaleString('fa-IR')} گفتگو
        </span>
        {unreadMessages > 0 ? (
          <span style={{ color: tokens.color.primary }}>
            {unreadMessages.toLocaleString('fa-IR')} پیام خوانده‌نشده
          </span>
        ) : (
          <span style={{ color: tokens.color.textTertiary }}>همه خوانده شده‌اند</span>
        )}
      </div>

      <OfflineBanner visible={inbox.dataSource === 'cache'} onRetry={() => void inbox.refresh()} />

      {inbox.status === 'loading' && !inbox.isRefreshing ? (
        <LoadingList />
      ) : inbox.status === 'error' && inbox.items.length === 0 ? (
        <ErrorState
          message={inbox.error || 'دریافت گفتگوها ناموفق بود.'}
          onRetry={() => void inbox.retry()}
        />
      ) : (
        <InfiniteList
          items={inbox.items}
          keyExtractor={(conversation) => conversation.id}
          accessibilityLabel="فهرست گفتگوها"
          renderItem={(conversation) => (
            <div
              className={`inbox-item-wrapper${conversation.unread_count > 0 ? ' is-unread' : ''}`}
            >
              <ConversationListItem
                conversation={conversation}
                onPress={() => onOpenConversation(conversation)}
              />
            </div>
          )}
          emptyState={emptyState}
          loading={inbox.isLoadingMore}
          hasMore={inbox.hasMore}
          onEndReached={() => void inbox.loadMore()}
        />
      )}

      {inbox.error && inbox.items.length > 0 ? (
        <ErrorState message={inbox.error} onRetry={() => void inbox.retry()} />
      ) : null}
    </section>
  )
}

export function ConversationRoute({ conversation, onBack }: ConversationRouteProps) {
  const { tokens } = useTheme()
  return (
    <section className="inbox module-page" aria-label="صفحه گفتگو">
      <Button label="بازگشت به گفتگوها" variant="secondary" onPress={onBack} />
      <Card>
        <div className="inbox-route-summary">
          <Badge label={CHAT_SOURCE_LABELS[conversation.source]} tone="primary" />
          <h2 style={{ color: tokens.color.textPrimary }}>{conversationTitle(conversation)}</h2>
          <p style={{ color: tokens.color.textSecondary }}>
            {CONVERSATION_STATUS_LABELS[conversation.status]} · {assigneeName(conversation)}
          </p>
        </div>
      </Card>
      <EmptyState
        title="صفحه گفتگو"
        description="نمای کامل پیام، ارسال متن و Real-Time در استپ STEP-09 اضافه می‌شود."
      />
    </section>
  )
}
