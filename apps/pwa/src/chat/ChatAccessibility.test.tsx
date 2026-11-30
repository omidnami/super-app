import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CanonicalMessage, Conversation } from '@superapp/chat-contracts'
import type { ConversationApi } from '@superapp/api-client'
import { useChat, useConversationActions, type UseChatResult } from '@superapp/chat'
import { ChatScreen } from '@superapp/ui/web'
import { AppThemeProvider } from '../theme/AppThemeProvider'

const stylesSource = readFileSync(
  resolve(process.cwd(), '../../packages/ui/web/styles.css'),
  'utf8',
)

vi.mock('@superapp/chat', () => ({
  useChat: vi.fn(),
  useConversationActions: vi.fn(),
}))

const conversation: Conversation = {
  id: 'conv_1',
  project_id: 'prj_12',
  source: 'bale',
  robot_id: 'robot_1',
  chat_id: 'chat_1',
  customer: { id: 'customer_1', display_name: 'مشتری', initials: 'م' },
  support_level: 'level_1',
  status: 'open',
  assignee: null,
  last_message: '',
  last_message_at: null,
  unread_count: 0,
  created_at: '2026-11-25T09:00:00.000Z',
  updated_at: '2026-11-25T09:00:00.000Z',
  deleted_at: null,
}

function message(id: string, text: string): CanonicalMessage {
  return {
    id,
    conversation_id: conversation.id,
    client_mutation_id: null,
    sender: 'client',
    sender_id: 'customer_1',
    text,
    attachment: null,
    sent_at: '2026-11-25T10:00:00.000Z',
    created_at: '2026-11-25T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    deleted_at: null,
    delivery_status: 'sent',
  }
}

const api = {} as ConversationApi
let chatState: UseChatResult

function chatScreen(permissions: string[] = ['chat.write']) {
  return (
    <AppThemeProvider>
      <ChatScreen
        conversation={conversation}
        api={api}
        ownerId="scope_1"
        operatorId="op_42"
        permissions={permissions}
        onBack={() => undefined}
      />
    </AppThemeProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  chatState = {
    messages: [message('msg_1', 'پیام اول')],
    status: 'ready',
    error: null,
    dataSource: 'remote',
    nextCursor: null,
    hasMore: false,
    isLoadingMore: false,
    isSending: false,
    isOffline: false,
    lastDeliveredMutationId: null,
    syncStatus: 'idle',
    lastSyncedAt: null,
    isStale: false,
    loadMore: vi.fn(async () => undefined),
    retry: vi.fn(async () => undefined),
    send: vi.fn(async () => ({ ok: true })),
    clearError: vi.fn(),
  }
  vi.mocked(useChat).mockImplementation(() => chatState)
  vi.mocked(useConversationActions).mockReturnValue({
    conversation,
    activeAction: null,
    status: 'idle',
    error: null,
    canAssign: false,
    canEscalate: false,
    canChangeStatus: false,
    assign: vi.fn(async () => true),
    escalate: vi.fn(async () => true),
    setStatus: vi.fn(async () => true),
    clearError: vi.fn(),
  })
})

describe('ChatScreen accessibility', () => {
  it('keeps chat history readable while denying all write controls without chat.write', () => {
    const { rerender } = render(chatScreen(['chat.read']))
    expect(screen.getByRole('log', { name: 'تاریخچه پیام‌ها' })).toBeInTheDocument()
    expect(screen.getByText('اجازه ارسال پیام ندارید.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'متن پیام' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'انتخاب فایل برای ارسال' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'ضبط پیام صوتی' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ارسال' })).not.toBeInTheDocument()
    expect(chatState.send).not.toHaveBeenCalled()

    rerender(chatScreen([]))
    expect(screen.queryByRole('textbox', { name: 'متن پیام' })).not.toBeInTheDocument()
    rerender(chatScreen(['chat.read', 'chat.write']))
    expect(screen.getByRole('textbox', { name: 'متن پیام' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'انتخاب فایل برای ارسال' })).toBeInTheDocument()
    rerender(chatScreen(['chat.read']))
    expect(screen.queryByRole('textbox', { name: 'متن پیام' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'انتخاب فایل برای ارسال' })).not.toBeInTheDocument()
  })

  it('exposes a keyboard-focusable log with a busy loading region', () => {
    chatState = { ...chatState, messages: [], status: 'loading' }
    render(chatScreen())

    const history = screen.getByRole('log', { name: 'تاریخچه پیام‌ها' })
    expect(history).toHaveAttribute('tabindex', '0')
    expect(history).toHaveAttribute('aria-busy', 'true')
    history.focus()
    expect(document.activeElement).toBe(history)
    expect(screen.getByRole('status', { name: 'در حال بارگذاری پیام‌ها' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
  })

  it('announces history errors without removing the retry action', () => {
    chatState = { ...chatState, messages: [], status: 'error', error: 'خطای دریافت تاریخچه' }
    render(chatScreen())

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('خطای دریافت تاریخچه')
    expect(screen.getByRole('button', { name: 'تلاش دوباره' })).toBeInTheDocument()
  })

  it('auto-scrolls only while the reader is already near the bottom', () => {
    const { rerender } = render(chatScreen())
    const history = screen.getByRole('log', { name: 'تاریخچه پیام‌ها' })
    Object.defineProperties(history, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: 1000 },
      scrollTop: { configurable: true, writable: true, value: 520 },
    })
    const scrollTo = vi.fn()
    history.scrollTo = scrollTo

    fireEvent.scroll(history)
    chatState = { ...chatState, messages: [message('msg_1', 'پیام اول'), message('msg_2', 'جدید')] }
    rerender(chatScreen())
    expect(scrollTo).toHaveBeenCalledWith({ top: 1000 })

    history.scrollTop = 0
    fireEvent.scroll(history)
    scrollTo.mockClear()
    chatState = {
      ...chatState,
      messages: [...chatState.messages, message('msg_3', 'پیام بعدی')],
    }
    rerender(chatScreen())
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('disables chat motion and preserves wrapping for reduced motion and large text', () => {
    const reducedMotion = stylesSource.match(
      /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/,
    )?.[1]
    expect(reducedMotion).toContain('.chat-messages')
    expect(reducedMotion).toMatch(/\.chat-messages\s*\{[^}]*scroll-behavior:\s*auto/)
    expect(reducedMotion).toMatch(/\.chat-screen \.ui-spinner,\s*\.chat-recording-dot/)
    expect(reducedMotion).toMatch(/\.chat-screen \.ui-spinner,[\s\S]*?animation:\s*none/)
    expect(reducedMotion).toMatch(/\.chat-upload-progress-fill\s*\{[^}]*transition:\s*none/)
    expect(stylesSource).toMatch(/\.chat-bubble p\s*\{[^}]*white-space:\s*pre-wrap/)
    expect(stylesSource).not.toMatch(/\.chat-bubble p\s*\{[^}]*white-space:\s*nowrap/)
  })
})
