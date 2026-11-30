import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native'
import type { ConversationApi } from '@superapp/api-client'
import type {
  Attachment,
  CanonicalMessage,
  Conversation,
  DeliveryStatus,
  OperatorSummary,
  SupportLevel,
} from '@superapp/chat-contracts'
import { type MessageCache, useChat, useConversationActions } from '@superapp/chat'
import { assigneeName, conversationTitle, SUPPORT_LEVEL_LABELS } from '@superapp/conversation-inbox'
import {
  canSendVoice,
  createMediaCacheKey,
  formatFileSize,
  useMediaUpload,
  type MediaFile,
} from '@superapp/media'
import { useTheme } from '@superapp/theme'
import { Badge, Button } from './primitives'
import { AttachmentPicker, FileBubble, UploadProgress, VoiceRecorder } from './media'
import {
  AssignmentSheet,
  ConversationActionsBar,
  ConversationStatusSheet,
  EscalationSheet,
} from './conversation-actions'
import { SupportLevelBadge } from './conversations'
import { EmptyState, ErrorState, OfflineBanner, Skeleton, SyncStatusBar } from './feedback'

export interface ChatScreenProps {
  conversation: Conversation
  api: ConversationApi
  ownerId: string
  operatorId: string
  accessToken?: string
  cache?: MessageCache
  isOnline?: boolean
  sendTimeoutMs?: number
  operators?: OperatorSummary[]
  permissions?: string[]
  operatorLevel?: SupportLevel
  onConversationChange?: (conversation: Conversation) => void
  onBack: () => void
}

const statusLabels: Record<DeliveryStatus, string> = {
  pending: 'در حال ارسال',
  sent: 'ارسال‌شده',
  failed: 'خطا',
  unknown: 'نامشخص',
}

export function StaleDataBadge({ stale }: { stale: boolean }) {
  if (!stale) return null
  return <Badge label="داده قدیمی" tone="warning" />
}

export function MessageStatus({
  status,
  inverse = false,
}: {
  status: DeliveryStatus
  inverse?: boolean
}) {
  const { tokens } = useTheme()
  const color = inverse
    ? tokens.color.onPrimary
    : status === 'sent'
      ? tokens.color.success
      : status === 'failed'
        ? tokens.color.danger
        : tokens.color.textTertiary
  return (
    <Text
      style={{
        ...tokens.typography.caption,
        color,
      }}
    >
      {statusLabels[status]}
    </Text>
  )
}

export function EmojiButton({ onSelect }: { onSelect: (emoji: string) => void }) {
  const { tokens } = useTheme()
  const [open, setOpen] = useState(false)
  const emojis = ['😀', '😊', '👍', '❤️', '🙏']

  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <Button
        label="ایموجی"
        variant="ghost"
        size="sm"
        accessibilityLabel="افزودن ایموجی"
        onPress={() => setOpen((value) => !value)}
      />
      {open ? (
        <View style={styles.emojiRow}>
          {emojis.map((emoji) => (
            <Button
              key={emoji}
              label={emoji}
              variant="secondary"
              size="sm"
              accessibilityLabel={`ایموجی ${emoji}`}
              onPress={() => {
                onSelect(emoji)
                setOpen(false)
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}

export function MessageComposer({
  value,
  onChangeText,
  onSend,
  disabled,
  sending,
  allowEmpty = false,
}: {
  value: string
  onChangeText: (value: string) => void
  onSend: () => void
  disabled: boolean
  sending: boolean
  allowEmpty?: boolean
}) {
  const { tokens } = useTheme()
  const tooLong = value.length > 4000
  const lengthError = 'حداکثر ۴۰۰۰ کاراکتر مجاز است.'
  const sendDisabled = disabled || sending || (!allowEmpty && !value.trim()) || tooLong

  return (
    <View style={[styles.composer, { borderTopColor: tokens.color.border }]}>
      <View style={styles.composerRow}>
        <EmojiButton onSelect={(emoji) => onChangeText(`${value}${emoji}`)} />
        <TextInput
          accessibilityLabel="متن پیام"
          accessibilityHint={tooLong ? lengthError : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder="پیام خود را بنویسید..."
          placeholderTextColor={tokens.color.textTertiary}
          multiline
          maxLength={5000}
          editable={!disabled}
          style={[
            styles.input,
            {
              backgroundColor: tokens.color.surfaceMuted,
              borderColor: tooLong ? tokens.color.danger : tokens.color.border,
              borderRadius: tokens.radius.md,
              color: tokens.color.textPrimary,
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="ارسال"
          accessibilityState={{ disabled: sendDisabled || sending, busy: sending }}
          disabled={sendDisabled || sending}
          onPress={onSend}
          style={[
            styles.sendButton,
            {
              backgroundColor: tokens.color.primary,
              borderRadius: tokens.radius.md,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          {sending ? (
            <ActivityIndicator
              size="small"
              color={tokens.color.onPrimary}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          ) : null}
          <Text style={[styles.sendButtonText, { color: tokens.color.onPrimary }]}>ارسال</Text>
        </Pressable>
      </View>
      {tooLong ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{ ...tokens.typography.caption, color: tokens.color.danger }}
        >
          {lengthError}
        </Text>
      ) : value.length > 3500 ? (
        <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
          {value.length.toLocaleString('fa-IR')} / ۴۰۰۰
        </Text>
      ) : null}
    </View>
  )
}

export function ChatBubble({
  message,
  media,
}: {
  message: CanonicalMessage
  media?: {
    api: ConversationApi
    conversationId: string
    accessToken?: string
    isOnline: boolean
    cacheKey: string
  }
}) {
  const { tokens } = useTheme()
  const own = message.sender === 'operator'
  const contentLabel = message.text || message.attachment?.file_name || 'پیام'
  const hasMediaControls = Boolean(message.attachment && media)
  const time = new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(message.sent_at))
  const bubbleLabel = `${own ? 'شما' : 'مشتری'}: ${contentLabel}، ${time}${
    own ? `، ${statusLabels[message.delivery_status]}` : ''
  }`

  return (
    <View
      {...(hasMediaControls
        ? {}
        : {
            accessible: true,
            accessibilityLabel: bubbleLabel,
          })}
      style={[
        styles.bubble,
        {
          alignSelf: own ? 'flex-end' : 'flex-start',
          backgroundColor: own ? tokens.color.primary : tokens.color.surfaceMuted,
          borderRadius: tokens.radius.lg,
        },
      ]}
    >
      {message.attachment && media ? (
        <FileBubble
          key={message.attachment.id}
          attachment={message.attachment}
          api={media.api}
          conversationId={media.conversationId}
          accessToken={media.accessToken}
          isOnline={media.isOnline}
          cacheKey={media.cacheKey}
        />
      ) : message.text ? (
        <Text
          style={{
            ...tokens.typography.body,
            color: own ? tokens.color.onPrimary : tokens.color.textPrimary,
          }}
        >
          {message.text}
        </Text>
      ) : null}
      <View style={styles.bubbleMeta}>
        <Text
          style={{
            ...tokens.typography.caption,
            color: own ? tokens.color.onPrimary : tokens.color.textTertiary,
          }}
        >
          {time}
        </Text>
        {own ? <MessageStatus status={message.delivery_status} inverse /> : null}
      </View>
    </View>
  )
}

function LoadingMessages() {
  return (
    <View
      accessible
      accessibilityLabel="در حال بارگذاری پیام‌ها"
      accessibilityState={{ busy: true }}
      style={{ gap: 12 }}
    >
      {[0, 1, 2].map((item) => (
        <Skeleton key={item} width={item % 2 ? '70%' : '85%'} height={52} rounded={16} />
      ))}
    </View>
  )
}

export function ChatScreen({
  conversation,
  api,
  ownerId,
  operatorId,
  accessToken,
  cache,
  isOnline = true,
  sendTimeoutMs,
  operators = [],
  permissions = [],
  operatorLevel,
  onConversationChange,
  onBack,
}: ChatScreenProps) {
  const { tokens } = useTheme()
  const chat = useChat({
    conversation,
    api,
    ownerId,
    operatorId,
    accessToken,
    cache,
    isOnline,
    sendTimeoutMs,
  })
  const actions = useConversationActions({
    api,
    conversation,
    accessToken,
    permissions,
    operatorLevel,
    onConversationChange,
  })
  const [actionSheet, setActionSheet] = useState<'assign' | 'escalate' | 'status' | null>(null)
  const [text, setText] = useState('')
  const [pendingFile, setPendingFile] = useState<MediaFile | null>(null)
  const [readyAttachment, setReadyAttachment] = useState<Attachment | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [sendingMutationId, setSendingMutationId] = useState<string | null>(null)
  const submittedTextRef = useRef('')
  const upload = useMediaUpload({
    api,
    conversationId: conversation.id,
    ownerId,
    accessToken,
    isOnline,
    source: conversation.source,
    onUploaded: setReadyAttachment,
  })
  const resetUpload = upload.reset
  const canWrite = permissions.includes('chat.write')
  const canWriteRef = useRef(canWrite)

  useLayoutEffect(() => {
    if (canWriteRef.current && !canWrite) resetUpload()
    canWriteRef.current = canWrite
  }, [canWrite, resetUpload])
  const selectPendingFile = (file: MediaFile) => {
    if (!canWriteRef.current) return
    setPendingFile(file)
    setReadyAttachment(null)
    setSendingMutationId(null)
    setMediaError(null)
    resetUpload()
  }
  const scrollRef = useRef<ScrollViewInstance>(null)
  const nearBottomRef = useRef(true)
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null)
  const mediaCacheKey = createMediaCacheKey(ownerId, operatorId, conversation.id)

  useEffect(() => {
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled)
      })
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (active) setReduceMotion(enabled)
    })
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  useEffect(() => {
    nearBottomRef.current = true
  }, [conversation.id, ownerId])

  useEffect(() => {
    if (nearBottomRef.current) scrollRef.current?.scrollToEnd({ animated: reduceMotion === false })
  }, [chat.messages.length, chat.isSending, reduceMotion])

  useEffect(() => {
    if (!sendingMutationId || chat.lastDeliveredMutationId !== sendingMutationId) return
    setText((current) => (current === submittedTextRef.current ? '' : current))
    setPendingFile(null)
    setReadyAttachment(null)
    setSendingMutationId(null)
    resetUpload()
  }, [chat.lastDeliveredMutationId, sendingMutationId, resetUpload])

  const submit = async () => {
    if (!canWrite || !canWriteRef.current) return
    let attachment = readyAttachment
    if (pendingFile && !attachment) {
      const uploaded = await upload.upload(pendingFile)
      if (!canWriteRef.current || !uploaded.ok || !uploaded.attachment) return
      attachment = uploaded.attachment
      setReadyAttachment(attachment)
    }
    if (!canWriteRef.current) return
    submittedTextRef.current = text
    const result = await chat.send(text, attachment || undefined)
    if (result.ok && result.clientMutationId) setSendingMutationId(result.clientMutationId)
    if (result.ok && result.deliveryStatus === 'sent') {
      setText('')
      setPendingFile(null)
      setReadyAttachment(null)
      setSendingMutationId(null)
      resetUpload()
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { borderBottomColor: tokens.color.border }]}>
        <Button label="بازگشت" variant="secondary" size="sm" onPress={onBack} />
        <View style={styles.headerContent}>
          <Text
            numberOfLines={1}
            style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}
          >
            {conversationTitle(conversation)}
          </Text>
          <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
            {SUPPORT_LEVEL_LABELS[actions.conversation.support_level]} ·{' '}
            {assigneeName(actions.conversation)}
          </Text>
          <SupportLevelBadge level={actions.conversation.support_level} />
        </View>
        <Badge
          label={chat.isOffline ? 'قطع' : 'متصل'}
          tone={chat.isOffline ? 'warning' : 'success'}
        />
        <StaleDataBadge stale={chat.isStale} />
      </View>
      <SyncStatusBar
        status={chat.syncStatus}
        lastSyncedAt={chat.lastSyncedAt || undefined}
        onPress={() => void chat.retry()}
      />
      <ConversationActionsBar
        conversation={actions.conversation}
        canAssign={actions.canAssign}
        canEscalate={actions.canEscalate}
        canChangeStatus={actions.canChangeStatus}
        loading={actions.status === 'saving'}
        onAssign={() => setActionSheet('assign')}
        onEscalate={() => setActionSheet('escalate')}
        onStatusChange={() => setActionSheet('status')}
      />

      <ScrollView
        ref={scrollRef}
        accessibilityRole="log"
        accessibilityLabel="تاریخچه پیام‌ها"
        accessibilityState={{ busy: chat.status === 'loading' }}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
          const threshold = Math.max(96, layoutMeasurement.height * 0.2)
          nearBottomRef.current =
            contentOffset.y + layoutMeasurement.height >= contentSize.height - threshold
        }}
        onContentSizeChange={() => {
          if (nearBottomRef.current) {
            scrollRef.current?.scrollToEnd({ animated: reduceMotion === false })
          }
        }}
      >
        <OfflineBanner visible={chat.dataSource === 'cache'} onRetry={() => void chat.retry()} />
        {chat.hasMore ? (
          <Button
            label="پیام‌های قدیمی‌تر"
            variant="ghost"
            size="sm"
            loading={chat.isLoadingMore}
            onPress={() => void chat.loadMore()}
          />
        ) : null}
        {chat.status === 'loading' && chat.messages.length === 0 ? (
          <LoadingMessages />
        ) : chat.status === 'error' && chat.messages.length === 0 ? (
          <ErrorState
            message={chat.error || 'دریافت پیام‌ها ناموفق شد.'}
            onRetry={() => void chat.retry()}
          />
        ) : chat.messages.length === 0 ? (
          <EmptyState title="هنوز پیامی نیست" description="اولین پیام این گفتگو را ارسال کنید." />
        ) : (
          chat.messages.map((message) => (
            <ChatBubble
              key={message.id}
              message={message}
              media={{
                api,
                conversationId: conversation.id,
                accessToken,
                isOnline,
                cacheKey: mediaCacheKey,
              }}
            />
          ))
        )}
        {chat.error && chat.messages.length > 0 ? (
          <ErrorState message={chat.error} onRetry={() => void chat.retry()} />
        ) : null}
      </ScrollView>

      {canWrite ? (
        <>
          <View style={{ gap: tokens.spacing.xs }}>
            <View style={styles.mediaControls}>
              <AttachmentPicker
                disabled={chat.isOffline || upload.status === 'uploading'}
                onSelect={selectPendingFile}
                onError={(error) => setMediaError(error.message)}
              />
              {canSendVoice(conversation.source) ? (
                <VoiceRecorder
                  disabled={chat.isOffline || upload.status === 'uploading'}
                  onRecorded={selectPendingFile}
                  onError={(error) => setMediaError(error.message)}
                />
              ) : null}
            </View>
            <UploadProgress
              status={upload.status}
              progress={upload.progress}
              error={upload.error || mediaError || undefined}
              onCancel={upload.cancel}
              onRetry={() => {
                if (canWriteRef.current) void upload.retry()
              }}
            />
            {pendingFile ? (
              <View style={[styles.pendingFile, { borderColor: tokens.color.border }]}>
                <Text
                  style={{
                    ...tokens.typography.caption,
                    color: tokens.color.textSecondary,
                    flex: 1,
                  }}
                >
                  {pendingFile.name} · {formatFileSize(pendingFile.size)}
                </Text>
                <Button
                  label="حذف"
                  variant="ghost"
                  size="sm"
                  disabled={upload.status === 'uploading'}
                  onPress={() => {
                    setPendingFile(null)
                    setReadyAttachment(null)
                    setSendingMutationId(null)
                    resetUpload()
                  }}
                />
              </View>
            ) : null}
          </View>

          <MessageComposer
            value={text}
            onChangeText={setText}
            onSend={() => void submit()}
            disabled={chat.isOffline}
            sending={chat.isSending || upload.status === 'uploading'}
            allowEmpty={Boolean(pendingFile)}
          />
        </>
      ) : (
        <Text style={{ color: tokens.color.textSecondary }}>اجازه ارسال پیام ندارید.</Text>
      )}

      <AssignmentSheet
        key={`assign-${actions.conversation.id}-${actions.conversation.status}-${actions.conversation.assignee?.id || ''}`}
        visible={actionSheet === 'assign'}
        conversation={actions.conversation}
        operators={operators}
        currentOperatorId={actions.conversation.assignee?.id}
        loading={actions.status === 'saving'}
        error={actions.error || undefined}
        onClose={() => setActionSheet(null)}
        onAssign={(operatorId) => {
          void actions.assign(operatorId).then((ok) => {
            if (ok) setActionSheet(null)
          })
        }}
      />
      <EscalationSheet
        key={`escalate-${actions.conversation.id}-${actions.conversation.support_level}`}
        visible={actionSheet === 'escalate'}
        conversation={actions.conversation}
        loading={actions.status === 'saving'}
        error={actions.error || undefined}
        onClose={() => setActionSheet(null)}
        onEscalate={(level, reason) => {
          void actions.escalate(level, reason).then((ok) => {
            if (ok) setActionSheet(null)
          })
        }}
      />
      <ConversationStatusSheet
        key={`status-${actions.conversation.id}-${actions.conversation.status}`}
        visible={actionSheet === 'status'}
        conversation={actions.conversation}
        loading={actions.status === 'saving'}
        error={actions.error || undefined}
        onClose={() => setActionSheet(null)}
        onStatusChange={(status) => {
          void actions.setStatus(status).then((ok) => {
            if (ok) setActionSheet(null)
          })
        }}
      />
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerContent: { flex: 1, gap: 2 },
  messages: { padding: 16, gap: 10, paddingBottom: 24 },
  composer: { padding: 10, borderTopWidth: StyleSheet.hairlineWidth },
  composerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  sendButton: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 18,
  },
  sendButtonText: { fontWeight: '700', textAlign: 'center' },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  mediaControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pendingFile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
  },
  bubble: { maxWidth: '85%', padding: 12, gap: 6 },
  bubbleMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
})
