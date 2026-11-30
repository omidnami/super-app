import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { ReactNode } from 'react'
import { AccessibilityInfo, type ScrollViewProps } from 'react-native'
import { act, fireEvent, render } from '@testing-library/react-native'
import type { Attachment, CanonicalMessage, Conversation } from '@superapp/chat-contracts'
import type { ConversationApi } from '@superapp/api-client'
import type { UseChatResult, UseConversationActionsResult } from '@superapp/chat'
import { ThemeProvider } from '@superapp/theme'
import { ChatBubble, ChatScreen, MessageComposer } from '../../../../packages/ui/native/chat'
import {
  FileBubble,
  UploadProgress,
  VoicePlayer,
  VoiceRecorder,
} from '../../../../packages/ui/native/media'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mockScrollToEnd = jest.fn<(options?: { animated?: boolean }) => void>()
const mockGetInfoAsync = jest.fn<(...args: unknown[]) => Promise<unknown>>()
const mockDownloadAsync = jest.fn<(...args: unknown[]) => Promise<unknown>>()
const mockMakeDirectoryAsync = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockMoveAsync = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockDeleteAsync = jest.fn<(...args: unknown[]) => Promise<void>>()
const mockGetAttachmentContent = jest.fn<(...args: unknown[]) => Promise<unknown>>()
const mockUseChat = jest.fn<() => UseChatResult>()
const mockUseConversationActions = jest.fn<() => UseConversationActionsResult>()
const mockPlayer = { play: jest.fn(), pause: jest.fn() }
const mockAudioPlayerStatus = jest.fn<
  () => {
    currentTime: number
    duration: number
    playing: boolean
    didJustFinish: boolean
    error: string | null
  }
>()
const mockRecorderState = jest.fn<() => { durationMillis: number; isRecording: boolean }>()
const mockRecorder = {
  isRecording: false,
  uri: null as string | null,
  prepareToRecordAsync: jest.fn(async () => undefined),
  record: jest.fn(),
  stop: jest.fn(async () => undefined),
  getStatus: jest.fn(() => ({ durationMillis: 0 })),
}

jest.mock('react-native/Libraries/Components/ScrollView/ScrollView', () => {
  const actual = jest.requireActual('react-native/Libraries/Components/ScrollView/ScrollView') as {
    default: React.ComponentType<ScrollViewProps>
  }
  const React = jest.requireActual<typeof import('react')>('react')
  class MockScrollView extends React.Component<ScrollViewProps> {
    scrollToEnd = mockScrollToEnd

    render() {
      return React.createElement(actual.default, this.props)
    }
  }
  return { __esModule: true, default: MockScrollView }
})

jest.mock('@superapp/chat', () => ({
  useChat: () => mockUseChat(),
  useConversationActions: () => mockUseConversationActions(),
}))

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  useAudioPlayer: () => mockPlayer,
  useAudioPlayerStatus: () => mockAudioPlayerStatus(),
  useAudioRecorder: () => mockRecorder,
  useAudioRecorderState: () => mockRecorderState(),
}))

jest.mock('expo-file-system', () => ({
  File: class {
    create() {}
    write() {}
  },
  Paths: { cache: { uri: 'file:///cache/' } },
}))

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: (...args: unknown[]) => mockGetInfoAsync(...args),
  downloadAsync: (...args: unknown[]) => mockDownloadAsync(...args),
  makeDirectoryAsync: (...args: unknown[]) => mockMakeDirectoryAsync(...args),
  moveAsync: (...args: unknown[]) => mockMoveAsync(...args),
  deleteAsync: (...args: unknown[]) => mockDeleteAsync(...args),
}))

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}))

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}))

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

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

const voiceAttachment: Attachment = {
  id: 'att_voice_1',
  provider: 'planet',
  type: 'voice',
  file_name: 'voice.ogg',
  mime_type: 'audio/ogg',
  file_size: 2048,
  duration: 65,
  url: null,
  created_at: '2026-11-25T10:00:00.000Z',
}

function message(id: string, text: string): CanonicalMessage {
  return {
    id,
    conversation_id: conversation.id,
    client_mutation_id: null,
    sender: 'operator',
    sender_id: 'op_42',
    text,
    attachment: null,
    sent_at: '2026-11-25T10:00:00.000Z',
    created_at: '2026-11-25T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    deleted_at: null,
    delivery_status: 'sent',
  }
}

const api = {
  media: { getAttachmentContent: mockGetAttachmentContent },
} as unknown as ConversationApi
let chatState: UseChatResult

function withTheme(children: ReactNode) {
  return (
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {children}
    </ThemeProvider>
  )
}

function chatScreen(permissions: string[] = ['chat.write']) {
  return withTheme(
    <ChatScreen
      conversation={conversation}
      api={api}
      ownerId="scope_1"
      operatorId="op_42"
      permissions={permissions}
      onBack={() => undefined}
    />,
  )
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() })
  mockGetInfoAsync.mockResolvedValue({
    exists: true,
    isDirectory: false,
    size: 2048,
    uri: 'file:///cache/superapp-media/voice.ogg',
  })
  mockDownloadAsync.mockResolvedValue({ status: 200 })
  mockMakeDirectoryAsync.mockResolvedValue(undefined)
  mockMoveAsync.mockResolvedValue(undefined)
  mockDeleteAsync.mockResolvedValue(undefined)
  mockGetAttachmentContent.mockResolvedValue({
    blob: new Blob(['voice'], { type: 'audio/ogg' }),
  })
  mockAudioPlayerStatus.mockReturnValue({
    currentTime: 25,
    duration: 65,
    playing: false,
    didJustFinish: false,
    error: null,
  })
  mockRecorderState.mockReturnValue({ durationMillis: 0, isRecording: false })
  mockRecorder.isRecording = false
  mockRecorder.uri = null
  mockRecorder.getStatus.mockReturnValue({ durationMillis: 0 })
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
    loadMore: jest.fn(async () => undefined),
    retry: jest.fn(async () => undefined),
    send: jest.fn(async () => ({ ok: true })),
    clearError: jest.fn(),
  }
  mockUseChat.mockImplementation(() => chatState)
  mockUseConversationActions.mockReturnValue({
    conversation,
    activeAction: null,
    status: 'idle',
    error: null,
    canAssign: false,
    canEscalate: false,
    canChangeStatus: false,
    assign: jest.fn(async () => true),
    escalate: jest.fn(async () => true),
    setStatus: jest.fn(async () => true),
    clearError: jest.fn(),
  })
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('native chat and media accessibility', () => {
  it('keeps chat history readable while denying all write controls without chat.write', async () => {
    const view = await render(chatScreen(['chat.read']))
    expect(view.getByLabelText('تاریخچه پیام‌ها')).toBeTruthy()
    expect(view.getByText('اجازه ارسال پیام ندارید.')).toBeTruthy()
    expect(view.queryByLabelText('متن پیام')).toBeNull()
    expect(view.queryByLabelText('انتخاب فایل پیوست')).toBeNull()
    expect(view.queryByLabelText('ضبط پیام صوتی')).toBeNull()
    expect(view.queryByRole('button', { name: 'ارسال' })).toBeNull()
    expect(chatState.send).not.toHaveBeenCalled()
  })

  it('shows write controls only when chat.write is present', async () => {
    const view = await render(chatScreen(['chat.read', 'chat.write']))
    expect(view.getByLabelText('متن پیام')).toBeTruthy()
    expect(view.getByLabelText('انتخاب فایل پیوست')).toBeTruthy()
    expect(view.getByLabelText('ضبط پیام صوتی')).toBeTruthy()
    expect(view.getByRole('button', { name: 'ارسال' })).toBeTruthy()
  })

  it('exposes busy history and loading regions', async () => {
    chatState = { ...chatState, messages: [], status: 'loading' }
    const view = await render(chatScreen())

    const history = view.getByLabelText('تاریخچه پیام‌ها')
    expect(history.props.accessibilityRole).toBe('log')
    expect(history.props.accessibilityState).toEqual({ busy: true })
    expect(view.getByLabelText('در حال بارگذاری پیام‌ها').props.accessibilityState).toEqual({
      busy: true,
    })
  })

  it('groups text-only bubbles with sender, time and delivery status', async () => {
    const view = await render(withTheme(<ChatBubble message={message('msg_1', 'متن پیام')} />))

    const bubble = view.getByLabelText(/شما: متن پیام، .*، ارسال‌شده/)
    expect(bubble.props.accessible).toBe(true)
    expect(bubble.props.accessibilityLabel).toContain('شما: متن پیام')
  })

  it('keeps attachment and nested voice controls independently accessible', async () => {
    const attachmentMessage = { ...message('msg_voice', ''), attachment: voiceAttachment }
    const view = await render(
      withTheme(
        <ChatBubble
          message={attachmentMessage}
          media={{
            api,
            conversationId: conversation.id,
            isOnline: true,
            cacheKey: 'scope_1',
          }}
        />,
      ),
    )

    expect(await view.findByRole('button', { name: 'پخش پیام صوتی' })).toBeTruthy()
    expect(view.getByRole('button', { name: 'اشتراک‌گذاری فایل voice.ogg' })).toBeTruthy()
    expect(view.queryByLabelText(/شما: voice\.ogg/)).toBeNull()
  })

  it('associates the composer length error with its hint and exposes send busy state', async () => {
    const view = await render(
      withTheme(
        <MessageComposer
          value={'a'.repeat(4001)}
          onChangeText={jest.fn()}
          onSend={jest.fn()}
          disabled={false}
          sending
        />,
      ),
    )

    expect(view.getByLabelText('متن پیام').props.accessibilityHint).toBe(
      'حداکثر ۴۰۰۰ کاراکتر مجاز است.',
    )
    expect(view.getByRole('alert').props.children).toBe('حداکثر ۴۰۰۰ کاراکتر مجاز است.')
    expect(view.getByRole('button', { name: 'ارسال' }).props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    })
  })

  it('keeps upload announcements on status text instead of the changing percentage', async () => {
    const view = await render(
      withTheme(<UploadProgress status="uploading" progress={0.45} onCancel={jest.fn()} />),
    )

    const progress = view.getByLabelText('وضعیت ارسال فایل')
    expect(progress.props.accessibilityState).toEqual({ busy: true })
    expect(progress.props.accessibilityLiveRegion).toBeUndefined()
    expect(view.getByText('در حال ارسال…').props.accessibilityLiveRegion).toBe('polite')
    expect(view.getByText('۴۵٪').parent?.props.accessibilityLiveRegion).toBeUndefined()

    await view.rerender(
      withTheme(<UploadProgress status="idle" progress={0} error="جزئیات خطای انتخاب فایل" />),
    )
    expect(progress.props.accessibilityState).toEqual({ busy: false })
    expect(view.getByRole('alert').props.children).toBe('جزئیات خطای انتخاب فایل')

    await view.rerender(withTheme(<UploadProgress status="success" progress={1} />))
    expect(view.getByText('ارسال شد').props.accessibilityLiveRegion).toBe('polite')
  })

  it('marks downloads busy and preserves detailed native download errors', async () => {
    let rejectDownload!: (error: Error) => void
    mockGetInfoAsync.mockResolvedValue({ exists: false, isDirectory: false, size: 0 })
    mockGetAttachmentContent.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectDownload = reject
      }),
    )
    const view = await render(
      withTheme(<FileBubble attachment={voiceAttachment} api={api} conversationId="conv_1" />),
    )

    const file = view.getByLabelText('پیام صوتی: voice.ogg')
    expect(file.props.accessibilityState).toEqual({ busy: false })
    const download = await view.findByRole('button', { name: 'دانلود امن فایل' })
    await fireEvent.press(download)
    expect(file.props.accessibilityState).toEqual({ busy: true })
    await act(async () => rejectDownload(new Error('جزئیات فنی خطای دانلود')))
    expect((await view.findByRole('alert')).props.children).toBe('جزئیات فنی خطای دانلود')
    expect(file.props.accessibilityState).toEqual({ busy: false })
  })

  it('uses Persian voice duration digits without a live region on the timer', async () => {
    mockRecorder.isRecording = true
    mockRecorderState.mockReturnValue({ durationMillis: 65000, isRecording: true })
    const view = await render(
      withTheme(<VoiceRecorder onRecorded={jest.fn()} onError={jest.fn()} />),
    )

    const duration = view.getByLabelText('مدت ضبط: ۰۱:۰۵')
    expect(duration.props.children).toBe('۰۱:۰۵')
    expect(duration.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ direction: 'ltr', writingDirection: 'ltr' }),
      ]),
    )
    expect(duration.parent?.props.accessibilityLiveRegion).toBeUndefined()
    expect(view.getByText('در حال ضبط…').props.accessibilityLiveRegion).toBe('polite')
  })

  it('isolates voice playback metadata and announces status rather than progress', async () => {
    const view = await render(
      withTheme(
        <VoicePlayer
          attachment={voiceAttachment}
          source="file:///cache/superapp-media/voice.ogg"
        />,
      ),
    )

    const duration = view.getByText('۰۰:۲۵ / ۰۱:۰۵')
    expect(duration.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ direction: 'ltr', writingDirection: 'ltr' }),
      ]),
    )
    expect(view.getByText('آماده پخش').props.accessibilityLiveRegion).toBe('polite')
    const progress = view.getByLabelText('پیشرفت پخش پیام صوتی')
    expect(progress.props.accessibilityValue.text).toBe('۰۰:۲۵ از ۰۱:۰۵')
    expect(progress.props.accessibilityLiveRegion).toBeUndefined()
  })

  it('does not yank history readers and disables animated scrolling with reduced motion', async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true)
    const view = await render(chatScreen())
    const history = view.getByLabelText('تاریخچه پیام‌ها')
    await act(async () => undefined)
    mockScrollToEnd.mockClear()

    await act(async () => {
      history.props.onScroll({
        nativeEvent: {
          contentOffset: { y: 0 },
          layoutMeasurement: { height: 400 },
          contentSize: { height: 1000 },
        },
      })
    })
    chatState = { ...chatState, messages: [...chatState.messages, message('msg_2', 'پیام دوم')] }
    await view.rerender(chatScreen())
    expect(mockScrollToEnd).not.toHaveBeenCalled()

    await act(async () => {
      history.props.onScroll({
        nativeEvent: {
          contentOffset: { y: 520 },
          layoutMeasurement: { height: 400 },
          contentSize: { height: 1000 },
        },
      })
    })
    chatState = { ...chatState, messages: [...chatState.messages, message('msg_3', 'پیام سوم')] }
    await view.rerender(chatScreen())
    expect(mockScrollToEnd).toHaveBeenCalledWith({ animated: false })
  })
})
