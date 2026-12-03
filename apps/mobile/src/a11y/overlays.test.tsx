import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, waitFor, within } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet, TextInput } from 'react-native'
import type { ReactNode } from 'react'
import type { TestInstance } from 'test-renderer'
import { ThemeProvider } from '@superapp/theme'
import { Button } from '../../../../packages/ui/native/primitives'
import { BottomSheet, ConfirmDialog, ModalView } from '../../../../packages/ui/native/overlays'

jest.mock('react-native/Libraries/Modal/Modal', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    default: function MockModal({
      visible = true,
      children,
      ...props
    }: {
      visible?: boolean
      children?: ReactNode
    }) {
      return visible ? React.createElement('Modal', props, children) : null
    },
  }
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}
let reduceMotionEnabled = false

beforeEach(() => {
  reduceMotionEnabled = false
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockImplementation(async () => reduceMotionEnabled)
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() })
})

function TestTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {children}
    </ThemeProvider>
  )
}

async function renderOverlay(sheet: boolean, onClose: () => void, children?: ReactNode) {
  const view = await render(
    <TestTheme>
      {sheet ? (
        <BottomSheet visible onClose={onClose} title="Dialog title">
          {children}
        </BottomSheet>
      ) : (
        <ModalView visible onClose={onClose} title="Dialog title">
          {children}
        </ModalView>
      )}
    </TestTheme>,
  )
  return view
}

function getRoot(view: Awaited<ReturnType<typeof renderOverlay>>) {
  if (!view.root) throw new Error('Overlay root was not rendered.')
  return view.root
}

function getModal(view: Awaited<ReturnType<typeof renderOverlay>>) {
  const modal = getRoot(view).queryAll((element) => element.type === 'Modal', {
    includeSelf: true,
  })[0]
  if (!modal) throw new Error('Native modal was not rendered.')
  return modal
}

function findBackdrop(view: Awaited<ReturnType<typeof renderOverlay>>) {
  const backdrop = getRoot(view).queryAll(
    (element) => element.type === 'View' && element.props.accessible === false,
  )[0]
  if (!backdrop) throw new Error('Non-accessible backdrop was not rendered.')
  return backdrop
}

function expectCloseTarget(closeButton: TestInstance) {
  expect(closeButton.props.accessibilityRole).toBe('button')
  expect(closeButton.props.accessibilityLabel).toBe('بستن')
  expect(StyleSheet.flatten(closeButton.props.style)).toMatchObject({ width: 44, height: 44 })
}

describe.each([
  { name: 'ModalView', sheet: false, animationType: 'fade' },
  { name: 'BottomSheet', sheet: true, animationType: 'slide' },
])('$name accessibility', ({ sheet, animationType }) => {
  it('uses a separate non-accessible backdrop and an ungrouped modal dialog', async () => {
    const view = await renderOverlay(
      sheet,
      jest.fn(),
      <>
        <TextInput accessibilityLabel="Name" value="" onChangeText={() => undefined} />
        <Button label="Save action" onPress={() => undefined} />
      </>,
    )

    const dialog = view.getByLabelText('Dialog title')
    const backdrop = findBackdrop(view)
    expect(backdrop.parent).toBe(dialog.parent)
    expect(dialog.props.accessibilityRole).toBe('dialog')
    expect(dialog.props.accessibilityViewIsModal).toBe(true)
    expect(dialog.props.accessibilityLabel).toBe('Dialog title')
    expect(dialog.props.accessible).not.toBe(true)
    expect(within(dialog).getByLabelText('Name')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Save action' })).toBeTruthy()
  }, 20000)

  it('provides a labelled 44x44 close target and keeps backdrop dismissal', async () => {
    const onClose = jest.fn()
    const view = await renderOverlay(sheet, onClose)
    const dialog = view.getByLabelText('Dialog title')
    const closeButton = within(dialog).getByRole('button', { name: 'بستن' })

    expectCloseTarget(closeButton)
    await fireEvent.press(closeButton)
    expect(onClose).toHaveBeenCalledTimes(1)

    await fireEvent.press(findBackdrop(view))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('handles native close and accessibility escape requests', async () => {
    const onClose = jest.fn()
    const view = await renderOverlay(sheet, onClose)
    const modal = getModal(view)

    await fireEvent(modal, 'requestClose')
    await fireEvent(modal, 'accessibilityEscape')

    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('disables animation when reduced motion is enabled', async () => {
    reduceMotionEnabled = true
    const view = await renderOverlay(sheet, jest.fn())

    await waitFor(() => {
      expect(getModal(view).props.animationType).toBe('none')
    })
  })

  it('uses the intended animation when reduced motion is disabled', async () => {
    const view = await renderOverlay(sheet, jest.fn())
    expect(getModal(view).props.animationType).toBe(animationType)
  })
})

describe('native ConfirmDialog accessibility', () => {
  it('exposes its message and actions independently inside the named dialog', async () => {
    const onCancel = jest.fn()
    const onConfirm = jest.fn()
    const view = await render(
      <TestTheme>
        <ConfirmDialog
          visible
          title="Delete this item?"
          message="This action cannot be undone."
          destructive
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </TestTheme>,
    )

    const dialog = view.getByLabelText('Delete this item?')
    expect(within(dialog).getByText('This action cannot be undone.')).toBeTruthy()
    await fireEvent.press(within(dialog).getByRole('button', { name: 'انصراف' }))
    await fireEvent.press(within(dialog).getByRole('button', { name: 'تأیید' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
