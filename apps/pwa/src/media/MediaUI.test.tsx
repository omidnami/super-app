import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Attachment } from '@superapp/chat-contracts'
import type { ConversationApi } from '@superapp/api-client'
import { AttachmentPicker, FileBubble, UploadProgress, VoicePlayer } from '@superapp/ui/web'
import { AppThemeProvider } from '../theme/AppThemeProvider'

const attachment: Attachment = {
  id: 'att_1',
  provider: 'planet',
  type: 'photo',
  file_name: 'photo.png',
  mime_type: 'image/png',
  file_size: 1024,
  duration: null,
  url: null,
  created_at: '2026-11-25T10:00:00.000Z',
}

describe('media UI', () => {
  it('maps a picked file to validated media metadata', () => {
    const onSelect = vi.fn()
    render(
      <AppThemeProvider>
        <AttachmentPicker onSelect={onSelect} />
      </AppThemeProvider>,
    )

    fireEvent.change(screen.getByLabelText('انتخاب فایل'), {
      target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] },
    })

    expect(onSelect).toHaveBeenCalledWith({
      uri: '',
      name: 'photo.png',
      mimeType: 'image/png',
      size: 5,
      type: 'photo',
      blob: expect.any(File),
    })
  })

  it('does not request attachment content while offline', () => {
    const getAttachmentContent = vi.fn()
    const api = {
      media: { getAttachmentContent },
    } as unknown as ConversationApi
    render(
      <AppThemeProvider>
        <FileBubble attachment={attachment} api={api} conversationId="conv_1" isOnline={false} />
      </AppThemeProvider>,
    )

    expect(screen.getByText('نیاز به اینترنت')).toBeInTheDocument()
    expect(getAttachmentContent).not.toHaveBeenCalled()
  })

  it.each([
    ['download URL result', { downloadUrl: 'https://planet.example/secure-download' }],
    ['URL string result', 'https://planet.example/secure-download'],
  ])(
    'fetches a secure %s with no-store and does not persist the response',
    async (_label, content) => {
      const downloadUrl = 'https://planet.example/secure-download'
      const getAttachmentContent = vi.fn(async () => content)
      const api = { media: { getAttachmentContent } } as unknown as ConversationApi
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response('private-media', { headers: { 'Content-Type': 'image/png' } }),
        )
      const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:secure-media')
      const revokeObjectURL = vi.fn<(url: string) => void>(() => undefined)
      const OriginalURL = globalThis.URL
      class ObjectUrl extends OriginalURL {
        static override createObjectURL = createObjectURL
        static override revokeObjectURL = revokeObjectURL
      }
      const cacheOpen = vi.fn(async () => ({ put: vi.fn() }))
      const databaseOpen = vi.fn()
      const storageSetItem = vi.spyOn(Storage.prototype, 'setItem')

      vi.stubGlobal('fetch', fetchMock)
      vi.stubGlobal('URL', ObjectUrl)
      vi.stubGlobal('caches', { open: cacheOpen })
      vi.stubGlobal('indexedDB', { open: databaseOpen })

      const view = render(
        <AppThemeProvider>
          <FileBubble attachment={attachment} api={api} conversationId="conv_1" />
        </AppThemeProvider>,
      )

      try {
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
        expect(fetchMock).toHaveBeenCalledWith(downloadUrl, {
          signal: expect.any(AbortSignal),
          cache: 'no-store',
        })
        expect(getAttachmentContent).toHaveBeenCalledWith('att_1', {
          accessToken: undefined,
          conversationId: 'conv_1',
          signal: expect.any(AbortSignal),
        })
        expect(await screen.findByRole('img', { name: 'photo.png' })).toHaveAttribute(
          'src',
          'blob:secure-media',
        )
        const blob = createObjectURL.mock.calls[0]?.[0]
        expect(blob?.size).toBe(13)
        expect(blob?.type).toBe('image/png')
        expect(await blob?.text()).toBe('private-media')
        expect(cacheOpen).not.toHaveBeenCalled()
        expect(databaseOpen).not.toHaveBeenCalled()
        expect(
          storageSetItem.mock.calls.some(
            ([, value]) =>
              String(value).includes('private-media') || String(value).includes(downloadUrl),
          ),
        ).toBe(false)
      } finally {
        view.unmount()
        storageSetItem.mockRestore()
        vi.unstubAllGlobals()
      }

      expect(revokeObjectURL).toHaveBeenCalledWith('blob:secure-media')
    },
  )

  it('announces upload state changes without putting the percentage in a live region', () => {
    const onCancel = vi.fn()
    const onRetry = vi.fn()
    const { rerender } = render(
      <AppThemeProvider>
        <UploadProgress status="uploading" progress={0.45} onCancel={onCancel} />
      </AppThemeProvider>,
    )

    expect(screen.getByRole('group', { name: 'وضعیت ارسال فایل' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    const uploading = screen.getByRole('status')
    expect(uploading).toHaveTextContent('در حال ارسال')
    expect(within(uploading).queryByText(/٪/)).toBeNull()

    rerender(
      <AppThemeProvider>
        <UploadProgress
          status="idle"
          progress={0}
          error="جزئیات خطای انتخاب فایل"
          onRetry={onRetry}
        />
      </AppThemeProvider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('جزئیات خطای انتخاب فایل')
    expect(screen.getByRole('group', { name: 'وضعیت ارسال فایل' })).toHaveAttribute(
      'aria-busy',
      'false',
    )

    rerender(
      <AppThemeProvider>
        <UploadProgress status="success" progress={1} />
      </AppThemeProvider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('ارسال شد')
  })

  it('marks file loading busy and announces detailed errors and successful results', async () => {
    const getAttachmentContent = vi
      .fn()
      .mockRejectedValueOnce(new Error('جزئیات خطای دریافت فایل'))
      .mockResolvedValueOnce({ blob: new Blob(['image'], { type: 'image/png' }) })
    const api = { media: { getAttachmentContent } } as unknown as ConversationApi
    const OriginalURL = globalThis.URL
    class ObjectUrl extends OriginalURL {
      static override createObjectURL = vi.fn(() => 'blob:retried-media')
      static override revokeObjectURL = vi.fn()
    }
    vi.stubGlobal('URL', ObjectUrl)

    const view = render(
      <AppThemeProvider>
        <FileBubble attachment={attachment} api={api} conversationId="conv_1" />
      </AppThemeProvider>,
    )

    try {
      const file = screen.getByRole('article', { name: 'تصویر: photo.png' })
      expect(file).toHaveAttribute('aria-busy', 'true')
      expect(screen.getByRole('status')).toHaveTextContent('در حال دریافت فایل...')
      expect(await screen.findByRole('alert')).toHaveTextContent('جزئیات خطای دریافت فایل')
      expect(file).toHaveAttribute('aria-busy', 'false')

      fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }))
      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('آماده'))
      expect(file).toHaveAttribute('aria-busy', 'false')
      expect(screen.getByRole('link', { name: 'دریافت photo.png' })).toBeInTheDocument()
    } finally {
      view.unmount()
      vi.unstubAllGlobals()
    }
  })

  it('isolates Persian voice duration metadata from the surrounding RTL text', () => {
    const voice = { ...attachment, type: 'voice' as const, file_name: 'voice.ogg', duration: 65 }
    render(
      <AppThemeProvider>
        <VoicePlayer attachment={voice} isOnline={false} />
      </AppThemeProvider>,
    )

    const duration = screen.getByLabelText('مدت فایل صوتی')
    expect(duration).toHaveTextContent('۱:۰۵')
    expect(duration.querySelector('bdi')).toHaveAttribute('dir', 'ltr')
  })

  it('exposes cancel and retry actions for upload states', () => {
    const onCancel = vi.fn()
    const onRetry = vi.fn()
    const { rerender } = render(
      <AppThemeProvider>
        <UploadProgress status="uploading" progress={45} onCancel={onCancel} />
      </AppThemeProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'لغو ارسال' }))
    expect(onCancel).toHaveBeenCalledTimes(1)

    rerender(
      <AppThemeProvider>
        <UploadProgress status="error" progress={0} error="خطای آپلود" onRetry={onRetry} />
      </AppThemeProvider>,
    )
    expect(screen.getByText('خطای آپلود')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
