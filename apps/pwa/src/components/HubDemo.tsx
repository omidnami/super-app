import { useEffect, useState, type ReactNode } from 'react'
import { MessageCircle, RadioTower, RefreshCw } from 'lucide-react'
import type { Conversation, OperatorSummary } from '@superapp/chat-contracts'
import {
  createConversationCacheScope,
  INBOX_PAGE_SIZE,
  useConversationInbox,
} from '@superapp/conversation-inbox'
import { HubConnectionProvider, useHubConnection } from '@superapp/hub-client'
import { useServiceSession } from '@superapp/ui'
import { useTheme } from '@superapp/theme'
import {
  Badge,
  Button,
  Card,
  ChatScreen,
  ConversationList,
  ModuleAppBar,
  ModuleHero,
  StatusPill,
  Tabs,
} from '@superapp/ui/web'
import { conversationApi } from '../conversations/api'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { createHubRuntime, type HubRuntimeMode } from '../hub/runtime'

const hubRuntime = createHubRuntime()

const stateLabels = {
  disconnected: 'قطع',
  connecting: 'در حال اتصال',
  connected: 'متصل',
  reconnecting: 'اتصال مجدد',
  expired: 'Ticket منقضی',
  error: 'خطا',
}

function HubDemo({ mode }: { mode: HubRuntimeMode }) {
  const { tokens } = useTheme()
  const { state, error, ticketExpiresAt, bufferedCount, retry, disconnect, subscribe } =
    useHubConnection()
  const [lastMessage, setLastMessage] = useState('')

  useEffect(
    () => subscribe((message) => setLastMessage(message.text || 'پیوست دریافت شد')),
    [subscribe],
  )

  return (
    <>
      <ModuleHero
        label="ارتباط زنده"
        title="ارتباط زندهٔ تیم"
        description="Ticket کوتاه‌عمر، reconnect کنترل‌شده و Buffer رویدادها، آماده برای دریافت پیام‌های تیم."
        icon={<RadioTower />}
        stats={[
          { label: 'وضعیت', value: stateLabels[state] },
          { label: 'رویداد Buffer', value: bufferedCount.toLocaleString('fa-IR') },
        ]}
      />
      <Card>
        <div className="hub-status">
          <span className="hub-status-icon" style={{ background: tokens.color.surfaceMuted }}>
            <RadioTower size={22} color={tokens.color.primary} />
          </span>
          <div className="hub-status-copy">
            <span className="hub-status-kicker">ارتباط زنده</span>
            <h2 style={{ color: tokens.color.textPrimary }}>اتصال Real-Time</h2>
            <p style={{ color: tokens.color.textSecondary }}>
              Ticket کوتاه‌عمر، reconnect کنترل‌شده و Buffer رویدادها فعال هستند.
            </p>
            <div className="hub-status-meta">
              <StatusPill
                label={stateLabels[state]}
                tone={
                  state === 'connected'
                    ? 'success'
                    : state === 'error' || state === 'expired'
                      ? 'danger'
                      : 'warning'
                }
              />
              <Badge label={mode === 'mock' ? 'Mock' : 'Planet'} tone="primary" />
            </div>
          </div>
        </div>

        <div className="hub-status-details">
          {error ? (
            <p style={{ color: tokens.color.danger }} role="alert">
              {error}
            </p>
          ) : null}
          {ticketExpiresAt ? (
            <p style={{ color: tokens.color.textTertiary }}>
              انقضای Ticket: {new Date(ticketExpiresAt).toLocaleTimeString('fa-IR')}
            </p>
          ) : null}
          {bufferedCount > 0 ? (
            <p style={{ color: tokens.color.textTertiary }}>{bufferedCount} رویداد در Buffer</p>
          ) : null}
          {lastMessage ? (
            <p style={{ color: tokens.color.success }}>آخرین پیام: {lastMessage}</p>
          ) : null}
        </div>

        <div className="hub-status-actions">
          {state === 'connected' ? (
            <Button label="قطع اتصال" variant="secondary" onPress={disconnect} />
          ) : (
            <Button
              label="تلاش دوباره"
              icon={<RefreshCw size={15} />}
              onPress={() => void retry()}
            />
          )}
        </div>
      </Card>
    </>
  )
}

function MessagingInbox({
  onOpenConversation,
  onOperatorsChange,
}: {
  onOpenConversation: (conversation: Conversation) => void
  onOperatorsChange: (operators: OperatorSummary[]) => void
}) {
  const { session } = useServiceSession()
  const inbox = useConversationInbox({
    api: conversationApi,
    ownerId: session
      ? createConversationCacheScope(session.context.operatorId, session.context.projectId)
      : '',
    accessToken: session?.accessToken,
    pageSize: INBOX_PAGE_SIZE,
  })

  useEffect(() => {
    onOperatorsChange(inbox.operators)
  }, [inbox.operators, onOperatorsChange])

  if (!session) return null
  return <ConversationList inbox={inbox} onOpenConversation={onOpenConversation} />
}

export function MessagingHub({ trailing }: { trailing?: ReactNode } = {}) {
  const { session } = useServiceSession()
  const [activeTab, setActiveTab] = useState('inbox')
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [operators, setOperators] = useState<OperatorSummary[]>([])
  const isOnline = useOnlineStatus()
  if (!session) return null

  return (
    <HubConnectionProvider
      session={session}
      ticketAdapter={hubRuntime.ticketAdapter}
      transport={hubRuntime.transport}
    >
      <div className={conversation ? 'module-page is-chatting' : 'module-page messenger-page'}>
        {conversation ? (
          <ChatScreen
            conversation={conversation}
            api={conversationApi}
            ownerId={createConversationCacheScope(
              session.context.operatorId,
              session.context.projectId,
            )}
            operatorId={session.context.operatorId}
            accessToken={session.accessToken}
            isOnline={isOnline}
            operators={operators}
            permissions={session.context.permissions}
            operatorLevel={session.context.supportLevel}
            onConversationChange={setConversation}
            onBack={() => setConversation(null)}
          />
        ) : (
          <>
            <ModuleAppBar
              title="پیام‌رسان"
              subtitle="گفتگوها و ارتباط زندهٔ تیم پشتیبانی"
              icon={<MessageCircle size={20} />}
              actions={<Badge label="Real-Time" tone="success" />}
              menu={trailing}
              menuLabel="گزینه‌های پیام‌رسان"
            />

            <div className="module-tabs-bar messenger-tabs">
              <Tabs
                items={[
                  { value: 'inbox', label: 'گفتگوها' },
                  { value: 'hub', label: 'اتصال Real-Time' },
                ]}
                value={activeTab}
                onChange={(value) => {
                  setActiveTab(value)
                  setConversation(null)
                }}
              />
              <span className="module-muted-note">فضای کاری مستقل تیم پشتیبانی</span>
            </div>

            <div className="messenger-body">
              {activeTab === 'inbox' ? (
                <MessagingInbox
                  onOpenConversation={setConversation}
                  onOperatorsChange={setOperators}
                />
              ) : (
                <HubDemo mode={hubRuntime.mode} />
              )}
            </div>
          </>
        )}
      </div>
    </HubConnectionProvider>
  )
}
