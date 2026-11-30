import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Conversation } from '@superapp/chat-contracts'
import { PlanetApiError, type ConversationApi } from '@superapp/api-client'
import { useConversationActions } from '@superapp/chat'

const conversation: Conversation = {
  id: 'conv_1',
  project_id: 'prj_12',
  source: 'bale',
  robot_id: 'robot_1',
  chat_id: 'chat_1',
  customer: { id: 'customer_1', display_name: 'مشتری', initials: 'م' },
  support_level: 'level_1',
  status: 'open',
  assignee: { id: 'op_1', name: 'اپراتور اول' },
  last_message: 'سلام',
  last_message_at: '2026-11-25T10:00:00.000Z',
  unread_count: 0,
  created_at: '2026-11-25T09:00:00.000Z',
  updated_at: '2026-11-25T10:00:00.000Z',
  deleted_at: null,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function apiWithPendingAssignment(): ConversationApi {
  return {
    async list() {
      throw new Error('Not used')
    },
    get: vi.fn(async () => conversation),
    async listMessages() {
      throw new Error('Not used')
    },
    assign: vi.fn(),
    escalate: vi.fn(),
    updateStatus: vi.fn(),
  }
}

describe('conversation action lifecycle', () => {
  it.each(['conversation', 'owner'] as const)(
    'ignores a stale action response after the %s changes',
    async (changedScope) => {
      const pending = deferred<Conversation>()
      const api = apiWithPendingAssignment()
      vi.mocked(api.assign!).mockReturnValue(pending.promise)
      const onConversationChange = vi.fn()
      const nextConversation =
        changedScope === 'conversation'
          ? { ...conversation, id: 'conv_2', chat_id: 'chat_2' }
          : conversation
      const nextAccessToken = changedScope === 'owner' ? 'next_owner_token' : 'first_owner_token'
      const { result, rerender } = renderHook(
        ({ currentConversation, accessToken }) =>
          useConversationActions({
            api,
            conversation: currentConversation,
            accessToken,
            permissions: ['chat.assign'],
            operatorLevel: 'level_1',
            onConversationChange,
          }),
        {
          initialProps: {
            currentConversation: conversation,
            accessToken: 'first_owner_token',
          },
        },
      )

      let request!: Promise<boolean>
      act(() => {
        request = result.current.assign('op_2')
      })
      const requestSignal = vi.mocked(api.assign!).mock.calls[0]?.[2]?.signal
      expect(requestSignal?.aborted).toBe(false)

      rerender({ currentConversation: nextConversation, accessToken: nextAccessToken })
      expect(requestSignal?.aborted).toBe(true)
      onConversationChange.mockClear()

      const staleResponse = {
        ...conversation,
        assignee: { id: 'op_2', name: 'اپراتور دوم' },
        status: 'assigned' as const,
      }
      await act(async () => {
        pending.resolve(staleResponse)
        expect(await request).toBe(false)
      })

      expect(result.current.conversation).toEqual(nextConversation)
      expect(result.current.status).toBe('idle')
      expect(onConversationChange).not.toHaveBeenCalled()
    },
  )

  it('does not refresh or roll back a new scope after a stale conflict', async () => {
    const pending = deferred<Conversation>()
    const api = apiWithPendingAssignment()
    vi.mocked(api.assign!).mockReturnValue(pending.promise)
    const { result, rerender } = renderHook(
      ({ currentConversation }) =>
        useConversationActions({
          api,
          conversation: currentConversation,
          permissions: ['chat.assign'],
          operatorLevel: 'level_1',
        }),
      { initialProps: { currentConversation: conversation } },
    )
    let request!: Promise<boolean>
    act(() => {
      request = result.current.assign('op_2')
    })
    const nextConversation = { ...conversation, id: 'conv_2' }
    rerender({ currentConversation: nextConversation })

    await act(async () => {
      pending.reject(new PlanetApiError('conflict', 409))
      expect(await request).toBe(false)
    })

    expect(api.get).not.toHaveBeenCalled()
    expect(result.current.conversation).toEqual(nextConversation)
    expect(result.current.error).toBeNull()
  })

  it('denies conversation actions when the operator level is missing', async () => {
    const api = apiWithPendingAssignment()
    const { result } = renderHook(() =>
      useConversationActions({
        api,
        conversation,
        permissions: ['chat.assign', 'chat.escalate'],
      }),
    )

    expect(result.current.canAssign).toBe(false)
    expect(result.current.canEscalate).toBe(false)
    expect(result.current.canChangeStatus).toBe(false)
    await act(async () => {
      expect(await result.current.assign('op_2')).toBe(false)
      expect(await result.current.escalate('level_2')).toBe(false)
      expect(await result.current.setStatus('closed')).toBe(false)
    })
    expect(api.assign).not.toHaveBeenCalled()
    expect(api.escalate).not.toHaveBeenCalled()
    expect(api.updateStatus).not.toHaveBeenCalled()
  })
})
