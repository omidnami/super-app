import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { View } from 'react-native'

import MessageCircle from 'lucide-react-native/icons/message-circle'
import { Text } from '@superapp/ui/native'
import type { Conversation, OperatorSummary } from '@superapp/chat-contracts'
import {
  createConversationCacheScope,
  INBOX_PAGE_SIZE,
  useConversationInbox,
} from '@superapp/conversation-inbox'
import {
  createMockHubTransport,
  createMockTicketAdapter,
  HubConnectionProvider,
  useHubConnection,
} from '@superapp/hub-client'
import { useServiceSession } from '@superapp/ui'
import { useTheme } from '@superapp/theme'
import {
  Badge,
  Button,
  ChatScreen,
  ConversationList,
  ModuleAppBar,
  ModulePanel,
  StatusPill,
  Tabs,
} from '@superapp/ui/native'
import { conversationApi } from '../conversations/api'
import { createMobileConversationCache } from '../conversations/cache'
import { useNetworkStatus } from '../conversations/useNetworkStatus'

const ticketAdapter = createMockTicketAdapter()
const mockHub = createMockHubTransport()

const stateLabels = {
  disconnected: 'قطع',
  connecting: 'در حال اتصال',
  connected: 'متصل',
  reconnecting: 'اتصال مجدد',
  expired: 'Ticket منقضی',
  error: 'خطا',
}

function HubDemo({ mode }: { mode: 'mock' | 'planet' }) {
  const modeLabel = mode === 'mock' ? 'Mock' : 'Planet'
  const { tokens } = useTheme()
  const { state, error, ticketExpiresAt, bufferedCount, retry, disconnect, subscribe } =
    useHubConnection()
  const [lastMessage, setLastMessage] = useState('')

  useEffect(
    () => subscribe((message) => setLastMessage(message.text || 'پیوست دریافت شد')),
    [subscribe],
  )

  return (
    <View style={{ gap: tokens.spacing.md }}>
      <ModulePanel
        title="اتصال Real-Time"
        caption="جزئیات ارتباط زندهٔ تیم"
        action={<Badge label={modeLabel} tone="primary" />}
      >
        <View style={{ gap: tokens.spacing.sm }}>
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
          {error ? (
            <Text style={{ ...tokens.typography.caption, color: tokens.color.danger }}>
              {error}
            </Text>
          ) : null}
          {ticketExpiresAt ? (
            <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
              انقضای Ticket: {new Date(ticketExpiresAt).toLocaleTimeString('fa-IR')}
            </Text>
          ) : null}
          {bufferedCount > 0 ? (
            <Text style={{ ...tokens.typography.caption, color: tokens.color.info }}>
              {bufferedCount} رویداد در Buffer
            </Text>
          ) : null}
          {lastMessage ? (
            <Text style={{ ...tokens.typography.body, color: tokens.color.success }}>
              آخرین پیام: {lastMessage}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
            {state === 'connected' ? (
              <Button label="قطع اتصال" variant="secondary" onPress={disconnect} />
            ) : (
              <Button label="تلاش دوباره" onPress={() => void retry()} />
            )}
          </View>
        </View>
      </ModulePanel>
    </View>
  )
}

function MessagingInbox({
  onOpenConversation,
  onOperatorsChange,
  cache,
}: {
  onOpenConversation: (conversation: Conversation) => void
  onOperatorsChange: (operators: OperatorSummary[]) => void
  cache: ReturnType<typeof createMobileConversationCache> | undefined
}) {
  const { session } = useServiceSession()
  const scope = session
    ? createConversationCacheScope(session.context.operatorId, session.context.projectId)
    : ''
  const inbox = useConversationInbox({
    api: conversationApi,
    ownerId: scope,
    accessToken: session?.accessToken,
    cache,
    pageSize: INBOX_PAGE_SIZE,
  })

  useEffect(() => {
    onOperatorsChange(inbox.operators)
  }, [inbox.operators, onOperatorsChange])

  if (!session) return null
  return <ConversationList inbox={inbox} onOpenConversation={onOpenConversation} />
}

export function MessagingHub({
  trailing,
  onChatOpenChange,
}: {
  trailing?: ReactNode
  onChatOpenChange?: (open: boolean) => void
} = {}) {
  const { tokens } = useTheme()
  const { session } = useServiceSession()
  const [activeTab, setActiveTab] = useState('inbox')
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [operators, setOperators] = useState<OperatorSummary[]>([])
  const scope = session
    ? createConversationCacheScope(session.context.operatorId, session.context.projectId)
    : ''
  const cache = useMemo(() => (scope ? createMobileConversationCache(scope) : undefined), [scope])
  const isOnline = useNetworkStatus()

  useEffect(() => {
    onChatOpenChange?.(Boolean(conversation))
    return () => onChatOpenChange?.(false)
  }, [conversation, onChatOpenChange])

  if (!session) return null

  return (
    <HubConnectionProvider
      session={session}
      ticketAdapter={ticketAdapter}
      transport={mockHub.transport}
    >
      <View style={{ flex: 1 }}>
        {conversation ? (
          <ChatScreen
            conversation={conversation}
            api={conversationApi}
            ownerId={scope}
            operatorId={session.context.operatorId}
            accessToken={session.accessToken}
            cache={cache}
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
              icon={<MessageCircle color={tokens.color.primary} size={20} />}
              actions={trailing}
            />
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
            {activeTab === 'inbox' ? (
              <MessagingInbox
                onOpenConversation={setConversation}
                onOperatorsChange={setOperators}
                cache={cache}
              />
            ) : (
              <HubDemo mode="mock" />
            )}
          </>
        )}
      </View>
    </HubConnectionProvider>
  )
}
