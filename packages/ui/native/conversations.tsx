import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from './text'
import RefreshCw from 'lucide-react-native/icons/refresh-cw'
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal'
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
import {
  EmptyState,
  ErrorState,
  OfflineBanner as OfflineBannerFeedback,
  Skeleton,
} from './feedback'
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
    <Text
      numberOfLines={1}
      style={{ ...tokens.typography.body, color: tokens.color.textSecondary }}
    >
      {conversation.last_message || 'بدون پیام'}
    </Text>
  )
}

export function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return <Badge label={`${count.toLocaleString('fa-IR')} خوانده‌نشده`} tone="danger" />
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
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.row, { borderBottomColor: tokens.color.border }]}
    >
      <Avatar label={conversation.customer.initials || title} size="lg" />
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text numberOfLines={1} style={[styles.title, { color: tokens.color.textPrimary }]}>
            {title}
          </Text>
          {conversation.unread_count > 0 ? (
            <View style={[styles.unreadDot, { backgroundColor: tokens.color.primary }]} />
          ) : null}
        </View>
        <LastMessagePreview conversation={conversation} />
        <View style={styles.badges}>
          <Badge label={CHAT_SOURCE_LABELS[conversation.source]} />
          <SupportLevelBadge level={conversation.support_level} />
          <View style={styles.assignee}>
            <AssigneeAvatar conversation={conversation} />
            <Text
              numberOfLines={1}
              style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}
            >
              {assigneeName(conversation)}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.aside}>
        <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
          {formatInboxTimestamp(conversation.last_message_at)}
        </Text>
        <UnreadBadge count={conversation.unread_count} />
      </View>
    </Pressable>
  )
}

function LoadingList() {
  return (
    <View style={{ gap: 0 }} accessibilityLabel="در حال بارگذاری گفتگوها">
      {[0, 1, 2].map((item) => (
        <View key={item} style={styles.loadingRow}>
          <Skeleton width={56} height={56} rounded={28} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="55%" height={18} />
            <Skeleton width="85%" />
            <Skeleton width="70%" />
          </View>
        </View>
      ))}
    </View>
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
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: tokens.spacing.xl, gap: tokens.spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={inbox.isRefreshing}
          onRefresh={() => void inbox.refresh()}
          tintColor={tokens.color.primary}
        />
      }
    >
      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}>
          <SearchBar
            value={inbox.filters.search || ''}
            onChangeText={(search) => inbox.setFilters({ search })}
            placeholder="جستجو در گفتگوها..."
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="فیلترهای گفتگو"
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => setFiltersOpen((value) => !value)}
          style={[
            styles.filterButton,
            {
              backgroundColor: filtersOpen ? tokens.color.primary : tokens.color.surfaceMuted,
            },
          ]}
        >
          <SlidersHorizontal
            color={filtersOpen ? tokens.color.onPrimary : tokens.color.textSecondary}
            size={17}
          />
          <Text
            style={{
              ...tokens.typography.caption,
              color: filtersOpen ? tokens.color.onPrimary : tokens.color.textSecondary,
              fontWeight: '700',
            }}
          >
            فیلتر
          </Text>
        </Pressable>
      </View>

      <View style={styles.chipRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <FilterChip label="همه" selected={!hasFilters} onPress={inbox.clearFilters} />
          <FilterChip
            label="خوانده‌نشده"
            selected={Boolean(inbox.filters.unread_only)}
            onPress={() => inbox.setFilters({ unread_only: !inbox.filters.unread_only })}
          />
        </ScrollView>
        <View style={styles.listTools}>
          {inbox.dataSource ? (
            <Badge
              label={inbox.dataSource === 'cache' ? 'آفلاین' : 'آنلاین'}
              tone={inbox.dataSource === 'cache' ? 'warning' : 'success'}
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="بازخوانی"
            accessibilityState={{ busy: inbox.isRefreshing }}
            onPress={() => void inbox.refresh()}
            style={[styles.refreshButton, { backgroundColor: tokens.color.surfaceMuted }]}
          >
            <RefreshCw color={tokens.color.textSecondary} size={16} />
          </Pressable>
        </View>
      </View>

      {filtersOpen ? (
        <View style={[styles.filtersPanel, { backgroundColor: tokens.color.surface }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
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
          </ScrollView>
          <View style={{ gap: tokens.spacing.sm }}>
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
            {hasFilters ? (
              <Button
                label="پاک کردن فیلترها"
                variant="ghost"
                size="sm"
                onPress={inbox.clearFilters}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.summary}>
        <Text style={{ ...tokens.typography.caption, color: tokens.color.textSecondary }}>
          {inbox.items.length.toLocaleString('fa-IR')} گفتگو
        </Text>
        <Text
          style={{
            ...tokens.typography.caption,
            color: unreadMessages > 0 ? tokens.color.primary : tokens.color.textTertiary,
          }}
        >
          {unreadMessages > 0
            ? `${unreadMessages.toLocaleString('fa-IR')} پیام خوانده‌نشده`
            : 'همه خوانده شده‌اند'}
        </Text>
      </View>

      <OfflineBannerFeedback
        visible={inbox.dataSource === 'cache'}
        onRetry={() => void inbox.refresh()}
      />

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
            <ConversationListItem
              conversation={conversation}
              onPress={() => onOpenConversation(conversation)}
            />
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
    </ScrollView>
  )
}

export function ConversationRoute({ conversation, onBack }: ConversationRouteProps) {
  const { tokens } = useTheme()
  return (
    <View style={{ gap: tokens.spacing.md }}>
      <Button label="بازگشت به گفتگوها" variant="secondary" onPress={onBack} />
      <Card>
        <View style={{ gap: tokens.spacing.sm }}>
          <Badge label={CHAT_SOURCE_LABELS[conversation.source]} tone="primary" />
          <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
            {conversationTitle(conversation)}
          </Text>
          <Text style={{ ...tokens.typography.body, color: tokens.color.textSecondary }}>
            {CONVERSATION_STATUS_LABELS[conversation.status]} · {assigneeName(conversation)}
          </Text>
        </View>
      </Card>
      <EmptyState
        title="صفحه گفتگو"
        description="نمای کامل پیام، ارسال متن و Real-Time در استپ STEP-09 اضافه می‌شود."
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
  },
  content: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', textAlign: 'right' },
  aside: {
    minWidth: 42,
    alignItems: 'flex-end',
    gap: 5,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 2 },
  assignee: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: 130 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterButton: {
    minHeight: 42,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 14,
  },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listTools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  refreshButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  filtersPanel: {
    gap: 10,
    padding: 14,
    borderRadius: 18,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  chips: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  unreadDot: { width: 7, height: 7, borderRadius: 4 },
})
