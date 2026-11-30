import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useTheme } from '@superapp/theme'
import type { BottomSheetProps, ConfirmDialogProps, ModalProps } from '../src/types'
import { Button } from './primitives'

const focusableSelector = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]',
].join(',')

const openOverlays: Array<{ dialog: HTMLDivElement }> = []

function getFocusableElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
    (element) => {
      if (
        element.tabIndex < 0 ||
        element.matches(':disabled') ||
        element.closest('[hidden], [inert], [aria-hidden="true"]')
      ) {
        return false
      }

      for (
        let current: HTMLElement | null = element;
        current && current !== container.parentElement;
        current = current.parentElement
      ) {
        const { display, visibility } = window.getComputedStyle(current)
        if (display === 'none' || visibility === 'hidden' || visibility === 'collapse') return false
      }

      return true
    },
  )
}

function makeBackgroundInert(dialog: HTMLDivElement) {
  const inertElements = new Map<Element, boolean>()

  let current: Element | null = dialog
  while (current) {
    const parent: HTMLElement | null = current.parentElement
    if (!parent) break

    for (const sibling of Array.from(parent.children)) {
      if (sibling === current || inertElements.has(sibling)) continue
      inertElements.set(sibling, sibling.hasAttribute('inert'))
      sibling.setAttribute('inert', '')
    }

    if (parent === document.body) break
    current = parent
  }

  return () => {
    for (const [element, wasInert] of inertElements) {
      if (wasInert) element.setAttribute('inert', '')
      else element.removeAttribute('inert')
    }
  }
}

function Overlay({
  children,
  onClose,
  label,
  descriptionId,
  initialFocusRef,
  sheet = false,
}: {
  children: ReactNode
  onClose: () => void
  label: string
  descriptionId?: string
  initialFocusRef?: RefObject<HTMLElement | null>
  sheet?: boolean
}) {
  const { tokens } = useTheme()
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)

  useLayoutEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const returnFocusTarget =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const entry = { dialog }
    openOverlays.push(entry)
    const restoreBackground = makeBackgroundInert(dialog)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openOverlays[openOverlays.length - 1] !== entry) return

      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = getFocusableElements(dialog)
      const first = focusableElements[0]
      const last = focusableElements[focusableElements.length - 1]

      if (!first || !last) {
        event.preventDefault()
        dialog.focus({ preventScroll: true })
        return
      }

      const activeElement = document.activeElement
      const activeIndex =
        activeElement instanceof HTMLElement ? focusableElements.indexOf(activeElement) : -1
      const nextIndex = event.shiftKey
        ? activeIndex <= 0
          ? focusableElements.length - 1
          : activeIndex - 1
        : activeIndex < 0 || activeIndex === focusableElements.length - 1
          ? 0
          : activeIndex + 1
      const nextElement = focusableElements[nextIndex]

      if (nextElement) {
        event.preventDefault()
        nextElement.focus({ preventScroll: true })
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)

    const initialFocusContainer = initialFocusRef?.current
    const initialFocus = initialFocusContainer
      ? getFocusableElements(initialFocusContainer)[0]
      : getFocusableElements(dialog)[0]
    ;(initialFocus ?? dialog).focus({ preventScroll: true })

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      const overlayIndex = openOverlays.indexOf(entry)
      if (overlayIndex >= 0) openOverlays.splice(overlayIndex, 1)
      restoreBackground()

      if (
        returnFocusTarget?.isConnected &&
        !returnFocusTarget.closest('[inert], [aria-hidden="true"]')
      ) {
        returnFocusTarget.focus({ preventScroll: true })
      }
    }
  }, [initialFocusRef])

  return (
    <div
      className="ui-overlay"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      style={{ background: tokens.color.overlay }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="ui-dialog"
        style={{ background: tokens.color.surface, borderRadius: tokens.radius.xl }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {sheet ? <div className="ui-sheet-handle" aria-hidden="true" /> : null}
        <div className="ui-dialog-header">
          <strong id={titleId}>{label}</strong>
          <button type="button" aria-label="بستن" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="ui-dialog-content">{children}</div>
      </div>
    </div>
  )
}

export function ModalView({ visible, onClose, title, children }: ModalProps) {
  if (!visible) return null
  return (
    <Overlay onClose={onClose} label={title}>
      {children}
    </Overlay>
  )
}

export function BottomSheet({ visible, onClose, title, children }: BottomSheetProps) {
  if (!visible) return null
  return (
    <Overlay onClose={onClose} label={title} sheet>
      {children}
    </Overlay>
  )
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  onConfirm,
  onCancel,
  destructive,
}: ConfirmDialogProps) {
  const descriptionId = useId()
  const cancelRef = useRef<HTMLSpanElement>(null)

  if (!visible) return null

  return (
    <Overlay
      onClose={onCancel}
      label={title}
      descriptionId={descriptionId}
      initialFocusRef={destructive ? cancelRef : undefined}
    >
      <p id={descriptionId}>{message}</p>
      <div className="ui-dialog-actions">
        <span ref={cancelRef}>
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
        </span>
        <Button
          label={confirmLabel}
          variant={destructive ? 'danger' : 'primary'}
          onPress={onConfirm}
        />
      </div>
    </Overlay>
  )
}
