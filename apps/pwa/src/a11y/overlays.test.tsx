import { useState, type ReactNode } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@superapp/theme'
import { BottomSheet, ConfirmDialog, ModalView } from '../../../../packages/ui/web/overlays'

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

function TestTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {children}
    </ThemeProvider>
  )
}

function OverlayHarness({ sheet = false, onClose = () => undefined }) {
  const [visible, setVisible] = useState(false)
  const close = () => {
    onClose()
    setVisible(false)
  }
  const content = (
    <>
      <label>
        Name
        <input />
      </label>
      <button type="button" hidden>
        Hidden action
      </button>
      <button type="button">Last action</button>
      <button type="button" disabled>
        Disabled action
      </button>
    </>
  )

  return (
    <>
      <button type="button" onClick={() => setVisible(true)}>
        Open dialog
      </button>
      <button type="button">Background action</button>
      {sheet ? (
        <BottomSheet visible={visible} onClose={close} title="Dialog title">
          {content}
        </BottomSheet>
      ) : (
        <ModalView visible={visible} onClose={close} title="Dialog title">
          {content}
        </ModalView>
      )}
    </>
  )
}

describe.each([
  ['ModalView', false],
  ['BottomSheet', true],
] as const)('%s accessibility', (_name, sheet) => {
  it('moves focus into the named dialog and restores the invoker after close', () => {
    const onClose = vi.fn()
    render(
      <TestTheme>
        <OverlayHarness sheet={sheet} onClose={onClose} />
      </TestTheme>,
    )

    const invoker = screen.getByRole('button', { name: 'Open dialog' })
    invoker.focus()
    fireEvent.click(invoker)

    const dialog = screen.getByRole('dialog', { name: 'Dialog title' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(invoker).toHaveAttribute('inert')
    expect(screen.getByRole('button', { name: 'بستن' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'بستن' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(invoker).not.toHaveAttribute('inert')
    expect(invoker).toHaveFocus()
  })

  it('keeps Tab and Shift+Tab inside visible, enabled controls', () => {
    render(
      <TestTheme>
        <OverlayHarness sheet={sheet} />
      </TestTheme>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))

    const dialog = screen.getByRole('dialog', { name: 'Dialog title' })
    const closeButton = within(dialog).getByRole('button', { name: 'بستن' })
    const nameInput = within(dialog).getByRole('textbox', { name: 'Name' })
    const lastAction = within(dialog).getByRole('button', { name: 'Last action' })
    const hiddenAction = within(dialog).getByText('Hidden action')

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(nameInput).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(lastAction).toHaveFocus()
    expect(hiddenAction).not.toHaveFocus()

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(closeButton).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(lastAction).toHaveFocus()
    expect(hiddenAction).not.toHaveFocus()

    screen.getByText('Background action').focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(closeButton).toHaveFocus()
  })

  it('closes on Escape and restores focus and background interactivity', () => {
    const onClose = vi.fn()
    render(
      <TestTheme>
        <OverlayHarness sheet={sheet} onClose={onClose} />
      </TestTheme>,
    )

    const invoker = screen.getByRole('button', { name: 'Open dialog' })
    const backgroundAction = screen.getByText('Background action')
    invoker.focus()
    fireEvent.click(invoker)
    expect(backgroundAction).toHaveAttribute('inert')

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(backgroundAction).not.toHaveAttribute('inert')
    expect(invoker).toHaveFocus()
  })

  it('preserves mouse backdrop dismissal without dismissing from dialog content', () => {
    const onClose = vi.fn()
    render(
      <TestTheme>
        <OverlayHarness sheet={sheet} onClose={onClose} />
      </TestTheme>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))

    const dialog = screen.getByRole('dialog', { name: 'Dialog title' })
    fireEvent.mouseDown(dialog)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.mouseDown(dialog.parentElement!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('ConfirmDialog accessibility', () => {
  it('names and describes the dialog, initially focusing Cancel when destructive', () => {
    function DestructiveConfirm() {
      const [visible, setVisible] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setVisible(true)}>
            Delete item
          </button>
          <ConfirmDialog
            visible={visible}
            title="Delete this item?"
            message="This action cannot be undone."
            destructive
            onConfirm={() => setVisible(false)}
            onCancel={() => setVisible(false)}
          />
        </>
      )
    }

    render(
      <TestTheme>
        <DestructiveConfirm />
      </TestTheme>,
    )
    const invoker = screen.getByRole('button', { name: 'Delete item' })
    invoker.focus()
    fireEvent.click(invoker)

    const dialog = screen.getByRole('dialog', { name: 'Delete this item?' })
    expect(dialog).toHaveAccessibleDescription('This action cannot be undone.')
    expect(screen.getByRole('button', { name: 'انصراف' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'تأیید' })).not.toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(invoker).toHaveFocus()
  })

  it('uses a safe initial focus for non-destructive confirmation', () => {
    render(
      <TestTheme>
        <ConfirmDialog
          visible
          title="Save changes?"
          message="Save your latest changes."
          onConfirm={() => undefined}
          onCancel={() => undefined}
        />
      </TestTheme>,
    )

    expect(screen.getByRole('button', { name: 'بستن' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'تأیید' })).not.toHaveFocus()
  })
})

describe('modal background and hidden content', () => {
  it('does not mount focusable content while closed', () => {
    render(
      <TestTheme>
        <ModalView visible={false} onClose={() => undefined} title="Closed dialog">
          <button type="button">Hidden dialog action</button>
        </ModalView>
      </TestTheme>,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Hidden dialog action')).not.toBeInTheDocument()
  })

  it('restores pre-existing inert state instead of removing it', () => {
    render(
      <TestTheme>
        <div>
          <div inert data-testid="already-inert">
            <button type="button">Unavailable action</button>
          </div>
          <OverlayHarness />
        </div>
      </TestTheme>,
    )

    const invoker = screen.getByRole('button', { name: 'Open dialog' })
    invoker.focus()
    fireEvent.click(invoker)
    expect(screen.getByTestId('already-inert')).toHaveAttribute('inert')

    fireEvent.click(screen.getByRole('button', { name: 'بستن' }))
    expect(screen.getByTestId('already-inert')).toHaveAttribute('inert')
    expect(invoker).not.toHaveAttribute('inert')
  })
})
