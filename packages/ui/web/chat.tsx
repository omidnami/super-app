import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, SendHorizontal } from 'lucide-react'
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
import { canSendVoice, formatFileSize, useMediaUpload, type MediaFile } from '@superapp/media'
import { useTheme } from '@superapp/theme'
import { Avatar, Badge, Button } from './primitives'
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
    <span
      style={{
        color,
        fontSize: 12,
      }}
    >
      {statusLabels[status]}
    </span>
  )
}

export function EmojiButton({ onSelect }: { onSelect: (emoji: string) => void }) {
  const { tokens } = useTheme()
  const [open, setOpen] = useState(false)
  const emojis = ['😀', '😊', '👍', '❤️', '🙏']

  return (
    <div className="chat-emoji">
      <Button
        label="ایموجی"
        variant="ghost"
        size="sm"
        accessibilityLabel="افزودن ایموجی"
        icon={<span aria-hidden="true">🙂</span>}
        onPress={() => setOpen((value) => !value)}
      />
      {open ? (
        <div
          className="chat-emoji-row"
          style={{ background: tokens.color.surface, borderColor: tokens.color.border }}
        >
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
        </div>
      ) : null}
    </div>
  )
}

export function MessageComposer({
  value,
  onChangeText,
  onSend,
  disabled,
  sending,
  allowEmpty = false,
  leading,
  trailing,
}: {
  value: string
  onChangeText: (value: string) => void
  onSend: () => void
  disabled: boolean
  sending: boolean
  allowEmpty?: boolean
  leading?: ReactNode
  trailing?: ReactNode
}) {
  const { tokens } = useTheme()
  const tooLong = value.length > 4000
  const composerId = useId()
  const errorId = `${composerId}-error`
  const sendDisabled = disabled || sending || (!allowEmpty && !value.trim()) || tooLong

  return (
    <div className="chat-composer" style={{ borderTopColor: tokens.color.border }}>
      <div className="chat-composer-row">
        {leading}
        <EmojiButton onSelect={(emoji) => onChangeText(`${value}${emoji}`)} />
        <textarea
          id={composerId}
          aria-label="متن پیام"
          aria-invalid={tooLong}
          aria-describedby={tooLong ? errorId : undefined}
          aria-errormessage={tooLong ? errorId : undefined}
          value={value}
          onChange={(event) => onChangeText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !sendDisabled) {
              event.preventDefault()
              onSend()
            }
          }}
          placeholder="پیام خود را بنویسید..."
          maxLength={5000}
          disabled={disabled}
          style={{
            background: tokens.color.surfaceMuted,
            borderColor: tooLong ? tokens.color.danger : tokens.color.border,
            borderRadius: tokens.radius.md,
            color: tokens.color.textPrimary,
          }}
        />
        {trailing}
        <button
          type="button"
          className="ui-button chat-send-button"
          aria-label="ارسال"
          aria-busy={sending}
          disabled={sendDisabled}
          onClick={onSend}
          style={{
            minHeight: 44,
            background: tokens.color.primary,
            color: tokens.color.onPrimary,
            borderColor: 'transparent',
            borderRadius: tokens.radius.md,
            opacity: disabled ? 0.5 : 1,
          }}
        >
          {sending ? (
            <span
              className="ui-spinner"
              aria-hidden="true"
              style={{ borderColor: tokens.color.onPrimary, borderTopColor: 'transparent' }}
            />
          ) : (
            <SendHorizontal size={18} aria-hidden="true" />
          )}
          <span>ارسال</span>
        </button>
      </div>
      {tooLong ? (
        <span
          id={errorId}
          className="chat-composer-hint"
          role="alert"
          style={{ color: tokens.color.danger }}
        >
          حداکثر ۴۰۰۰ کاراکتر مجاز است.
        </span>
      ) : value.length > 3500 ? (
        <span className="chat-composer-hint" style={{ color: tokens.color.textTertiary }}>
          {value.length.toLocaleString('fa-IR')} / ۴۰۰۰
        </span>
      ) : null}
    </div>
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
  }
}) {
  const { tokens } = useTheme()
  const own = message.sender === 'operator'
  const contentLabel = message.text || message.attachment?.file_name || 'پیام'
  const time = new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(message.sent_at))

  return (
    <article
      aria-label={`${own ? 'شما' : 'مشتری'}: ${contentLabel}`}
      className={`chat-bubble ${own ? 'chat-bubble-own' : ''}`}
      style={{
        background: own
          ? `color-mix(in srgb, ${tokens.color.primary} 16%, ${tokens.color.surface})`
          : tokens.color.surface,
        color: tokens.color.textPrimary,
        borderRadius: tokens.radius.lg,
      }}
    >
      {message.attachment && media ? (
        <FileBubble
          key={message.attachment.id}
          attachment={message.attachment}
          api={media.api}
          conversationId={media.conversationId}
          accessToken={media.accessToken}
          isOnline={media.isOnline}
        />
      ) : message.text ? (
        <p>{message.text}</p>
      ) : null}
      <div className="chat-bubble-meta">
        <span style={{ opacity: 0.8 }}>{time}</span>
        {own ? <MessageStatus status={message.delivery_status} /> : null}
      </div>
    </article>
  )
}

function LoadingMessages() {
  return (
    <div
      className="chat-loading"
      role="status"
      aria-label="در حال بارگذاری پیام‌ها"
      aria-busy="true"
    >
      {[0, 1, 2].map((item) => (
        <Skeleton key={item} width={item % 2 ? '70%' : '85%'} height={52} rounded={16} />
      ))}
    </div>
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
  const scrollRef = useRef<HTMLDivElement>(null)
  const nearBottomRef = useRef(true)

  useEffect(() => {
    nearBottomRef.current = true
  }, [conversation.id, ownerId])

  useEffect(() => {
    const element = scrollRef.current
    if (!element || !nearBottomRef.current) return
    if (typeof element.scrollTo === 'function') {
      element.scrollTo({ top: element.scrollHeight })
    } else {
      element.scrollTop = element.scrollHeight
    }
  }, [chat.messages.length, chat.isSending])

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
    <section className="chat-screen" aria-label="صفحه گفتگو">
      <header className="chat-header">
        <button type="button" className="chat-back" aria-label="بازگشت" onClick={onBack}>
          <ChevronRight size={23} />
        </button>
        <Avatar
          label={conversation.customer.initials || conversationTitle(conversation)}
          size="lg"
        />
        <div className="chat-heading">
          <h2>{conversationTitle(conversation)}</h2>
          <span style={{ color: tokens.color.textTertiary }}>
            {SUPPORT_LEVEL_LABELS[actions.conversation.support_level]} ·{' '}
            {assigneeName(actions.conversation)}
          </span>
          <div className="chat-heading-badges">
            <SupportLevelBadge level={actions.conversation.support_level} />
            <Badge
              label={chat.isOffline ? 'قطع' : 'متصل'}
              tone={chat.isOffline ? 'warning' : 'success'}
            />
            <StaleDataBadge stale={chat.isStale} />
          </div>
        </div>
      </header>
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

      <div
        ref={scrollRef}
        className="chat-messages"
        role="log"
        aria-label="تاریخچه پیام‌ها"
        aria-busy={chat.status === 'loading'}
        tabIndex={0}
        onScroll={(event) => {
          const { clientHeight, scrollHeight, scrollTop } = event.currentTarget
          nearBottomRef.current =
            scrollHeight - scrollTop - clientHeight <= Math.max(96, clientHeight * 0.2)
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
              media={{ api, conversationId: conversation.id, accessToken, isOnline }}
            />
          ))
        )}
        {chat.error && chat.messages.length > 0 ? (
          <ErrorState message={chat.error} onRetry={() => void chat.retry()} />
        ) : null}
      </div>

      {canWrite ? (
        <>
          {upload.status !== 'idle' || upload.error || mediaError || pendingFile ? (
            <div className="chat-media-controls">
              {upload.status !== 'idle' || upload.error || mediaError ? (
                <UploadProgress
                  status={upload.status}
                  progress={upload.progress}
                  error={upload.error || mediaError || undefined}
                  onCancel={upload.cancel}
                  onRetry={() => {
                    if (canWriteRef.current) void upload.retry()
                  }}
                />
              ) : null}
              {pendingFile ? (
                <div className="chat-pending-file" style={{ borderColor: tokens.color.border }}>
                  <span>
                    {pendingFile.name} · {formatFileSize(pendingFile.size)}
                  </span>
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
                </div>
              ) : null}
            </div>
          ) : null}

          <MessageComposer
            value={text}
            onChangeText={setText}
            onSend={() => void submit()}
            disabled={chat.isOffline}
            sending={chat.isSending || upload.status === 'uploading'}
            allowEmpty={Boolean(pendingFile)}
            leading={
              <AttachmentPicker
                disabled={chat.isOffline || upload.status === 'uploading'}
                onSelect={selectPendingFile}
                onError={(error) => setMediaError(error.message)}
              />
            }
            trailing={
              canSendVoice(conversation.source) ? (
                <VoiceRecorder
                  disabled={chat.isOffline || upload.status === 'uploading'}
                  onRecorded={selectPendingFile}
                />
              ) : null
            }
          />
        </>
      ) : (
        <p>اجازه ارسال پیام ندارید.</p>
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
    </section>
  )
}
