import { useCallback, useEffect, useRef, useState } from 'react'
import { PlanetApiError } from '@superapp/api-client'
import type { Conversation, ConversationStatus, SupportLevel } from '@superapp/chat-contracts'
import type {
  ConversationAction,
  UseConversationActionsOptions,
  UseConversationActionsResult,
} from './types'

const LEVEL_RANK: Record<SupportLevel, number> = { level_1: 1, level_2: 2, level_3: 3 }

function actionErrorMessage(error: unknown) {
  if (error instanceof PlanetApiError) {
    if (error.status === 403) return 'اجازه انجام این عملیات را ندارید. (403)'
    if (error.status === 409) return 'وضعیت گفتگو تغییر کرده است. صفحه را تازه کنید. (409)'
    if (error.status === 404) return 'گفتگو پیدا نشد. (404)'
    return error.message
  }
  return error instanceof Error ? error.message : 'انجام عملیات ناموفق بود.'
}

export function useConversationActions({
  api,
  conversation,
  accessToken,
  permissions = [],
  operatorLevel,
  onConversationChange,
}: UseConversationActionsOptions): UseConversationActionsResult {
  const [current, setCurrent] = useState(conversation)
  const [activeAction, setActiveAction] = useState<ConversationAction | null>(null)
  const [status, setActionStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const currentRef = useRef(conversation)
  const callbackRef = useRef(onConversationChange)
  const savingRef = useRef(false)
  const generationRef = useRef(0)
  const actionControllerRef = useRef<AbortController | null>(null)
  const scopeKey = JSON.stringify([conversation.id, conversation.project_id, accessToken ?? null])
  const scopeKeyRef = useRef(scopeKey)

  useEffect(() => {
    const scopeChanged = scopeKeyRef.current !== scopeKey
    scopeKeyRef.current = scopeKey
    currentRef.current = conversation
    // The server conversation prop is authoritative after an external refresh.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrent(conversation)

    if (scopeChanged) {
      generationRef.current += 1
      actionControllerRef.current?.abort()
      actionControllerRef.current = null
      savingRef.current = false
      // A response for the previous owner or conversation must not affect this scope.
      setActiveAction(null)
      setActionStatus('idle')
      setError(null)
    }
  }, [conversation, scopeKey])

  useEffect(() => {
    callbackRef.current = onConversationChange
  }, [onConversationChange])

  useEffect(
    () => () => {
      generationRef.current += 1
      actionControllerRef.current?.abort()
      actionControllerRef.current = null
      savingRef.current = false
    },
    [],
  )

  const levelAllowed =
    operatorLevel !== undefined &&
    LEVEL_RANK[conversation.support_level] <= LEVEL_RANK[operatorLevel]
  const canAssign =
    levelAllowed && permissions.includes('chat.assign') && current.status !== 'closed'
  const canEscalate =
    levelAllowed &&
    permissions.includes('chat.escalate') &&
    current.status !== 'closed' &&
    LEVEL_RANK[current.support_level] < LEVEL_RANK.level_3
  const canChangeStatus = levelAllowed && permissions.includes('chat.assign')

  const execute = useCallback(
    async (
      action: ConversationAction,
      optimistic: Conversation,
      request: (signal: AbortSignal) => Promise<Conversation>,
    ): Promise<boolean> => {
      if (savingRef.current) return false
      savingRef.current = true
      const generation = generationRef.current
      const requestScope = scopeKeyRef.current
      const controller = new AbortController()
      actionControllerRef.current = controller
      const previous = currentRef.current
      const isStale = () =>
        generation !== generationRef.current ||
        requestScope !== scopeKeyRef.current ||
        controller.signal.aborted
      setActiveAction(action)
      setActionStatus('saving')
      setError(null)
      currentRef.current = optimistic
      setCurrent(optimistic)
      callbackRef.current?.(optimistic)

      try {
        const serverConversation = await request(controller.signal)
        if (isStale()) return false
        if (
          serverConversation.id !== previous.id ||
          serverConversation.project_id !== previous.project_id
        ) {
          throw new Error('پاسخ عملیات به گفتگوی فعلی تعلق ندارد.')
        }
        currentRef.current = serverConversation
        setCurrent(serverConversation)
        callbackRef.current?.(serverConversation)
        setActionStatus('success')
        return true
      } catch (caught) {
        if (isStale()) return false
        currentRef.current = previous
        setCurrent(previous)
        callbackRef.current?.(previous)
        setError(actionErrorMessage(caught))
        setActionStatus('error')
        if (caught instanceof PlanetApiError && caught.status === 409 && api.get) {
          try {
            const refreshed = await api.get(previous.id, {
              accessToken,
              signal: controller.signal,
            })
            if (
              !isStale() &&
              refreshed &&
              refreshed.id === previous.id &&
              refreshed.project_id === previous.project_id
            ) {
              currentRef.current = refreshed
              setCurrent(refreshed)
              callbackRef.current?.(refreshed)
            }
          } catch {
            // The rolled-back conversation remains visible when refresh fails.
          }
        }
        return false
      } finally {
        if (actionControllerRef.current === controller) {
          actionControllerRef.current = null
          savingRef.current = false
          setActiveAction(null)
        }
      }
    },
    [accessToken, api],
  )

  const assign = useCallback(
    (operatorId: string) => {
      if (!canAssign || !operatorId.trim()) {
        setError('تخصیص این گفتگو برای شما مجاز نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      if (!api.assign) {
        setError('API تخصیص گفتگو در دسترس نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      const previous = currentRef.current
      const optimistic: Conversation = {
        ...previous,
        assignee:
          previous.assignee?.id === operatorId
            ? previous.assignee
            : { id: operatorId, name: operatorId },
        status: 'assigned',
        updated_at: new Date().toISOString(),
      }
      return execute('assign', optimistic, (signal) =>
        api.assign!(previous.id, { operator_id: operatorId }, { accessToken, signal }),
      )
    },
    [accessToken, api, canAssign, execute],
  )

  const escalate = useCallback(
    (level: SupportLevel, reason?: string) => {
      if (!canEscalate || LEVEL_RANK[level] <= LEVEL_RANK[currentRef.current.support_level]) {
        setError('ارجاع این گفتگو برای شما مجاز نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      if (!api.escalate) {
        setError('API ارجاع گفتگو در دسترس نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      const previous = currentRef.current
      const optimistic: Conversation = {
        ...previous,
        support_level: level,
        status: 'escalated',
        updated_at: new Date().toISOString(),
      }
      return execute('escalate', optimistic, (signal) =>
        api.escalate!(previous.id, { support_level: level, reason }, { accessToken, signal }),
      )
    },
    [accessToken, api, canEscalate, execute],
  )

  const setStatus = useCallback(
    (nextStatus: ConversationStatus) => {
      if (!canChangeStatus) {
        setError('تغییر وضعیت این گفتگو برای شما مجاز نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      if (!api.updateStatus) {
        setError('API تغییر وضعیت گفتگو در دسترس نیست.')
        setActionStatus('error')
        return Promise.resolve(false)
      }
      const previous = currentRef.current
      const optimistic: Conversation = {
        ...previous,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      }
      return execute('status', optimistic, (signal) =>
        api.updateStatus!(previous.id, { status: nextStatus }, { accessToken, signal }),
      )
    },
    [accessToken, api, canChangeStatus, execute],
  )

  return {
    conversation: current,
    activeAction,
    status,
    error,
    canAssign,
    canEscalate,
    canChangeStatus,
    assign,
    escalate,
    setStatus,
    clearError: () => setError(null),
  }
}
