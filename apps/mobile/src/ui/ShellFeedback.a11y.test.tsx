import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, waitFor, type RenderResult } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { createThemeTokens } from '@superapp/design-tokens'
import { ThemeProvider } from '@superapp/theme'
import { moduleColor } from '../../../../packages/ui/src/module'
import {
  EmptyState,
  ErrorState,
  OfflineBanner,
  SyncStatusBar,
  Toast,
} from '../../../../packages/ui/native/feedback'
import {
  Header,
  MiniAppHeader,
  MiniAppShell,
  MobileNavigation,
} from '../../../../packages/ui/native/shell'

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

function withTheme(children: ReactNode) {
  return (
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {children}
    </ThemeProvider>
  )
}

function elementsWithRole(view: RenderResult, role: string) {
  return view.container.queryAll(
    (element) => (element.props.role ?? element.props.accessibilityRole) === role,
  )
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('native shell and feedback accessibility', () => {
  it('marks standard and mini-app headers as headers', async () => {
    const view = await render(
      withTheme(
        <>
          <Header title="صفحه" />
          <MiniAppHeader module="superapp" title="سوپرآپ" />
        </>,
      ),
    )

    expect(elementsWithRole(view, 'header')).toHaveLength(2)
  })

  it('uses primary foreground tokens for selected navigation labels while retaining module icon colors', async () => {
    const tokens = createThemeTokens('light')
    const view = await render(
      withTheme(<MobileNavigation activeModule="superapp" onModuleChange={jest.fn()} />),
    )

    expect(elementsWithRole(view, 'navigation')[0]?.props.accessibilityLabel).toBe('ناوبری اصلی')
    expect(StyleSheet.flatten(view.getByText('سوپرآپ').props.style)).toEqual(
      expect.objectContaining({ color: tokens.color.textPrimary, fontFamily: 'Vazirmatn' }),
    )
    const selectedIconBackground = moduleColor(tokens, 'superapp')
    const selectedIconContainer = view.container.queryAll((element) => {
      const style = StyleSheet.flatten(element.props.style || {})
      return style.backgroundColor === selectedIconBackground
    })
    expect(selectedIconContainer.length).toBeGreaterThan(0)
  })

  it('exposes empty and error feedback as polite status and assertive alert live regions', async () => {
    const view = await render(withTheme(<EmptyState title="موردی پیدا نشد" />))

    expect(elementsWithRole(view, 'status')[0]?.props.accessibilityLiveRegion).toBe('polite')
    expect(view.queryAllByRole('button')).toHaveLength(0)

    await view.rerender(withTheme(<ErrorState message="دریافت داده ناموفق بود" />))
    expect(elementsWithRole(view, 'alert')[0]?.props.accessibilityLiveRegion).toBe('assertive')
    expect(view.queryAllByRole('button')).toHaveLength(0)
  })

  it('keeps an offline status non-interactive unless a retry action is supplied', async () => {
    const onRetry = jest.fn()
    const view = await render(withTheme(<OfflineBanner visible />))

    expect(elementsWithRole(view, 'status')[0]?.props.accessibilityLiveRegion).toBe('polite')
    expect(view.queryAllByRole('button')).toHaveLength(0)

    await view.rerender(withTheme(<OfflineBanner visible onRetry={onRetry} />))
    await fireEvent.press(view.getByRole('button', { name: 'بازتلاش اتصال' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('marks a syncing status busy and only exposes an action when provided', async () => {
    const onPress = jest.fn()
    const view = await render(withTheme(<SyncStatusBar status="syncing" />))

    expect(elementsWithRole(view, 'status')[0]?.props.accessibilityState).toEqual(
      expect.objectContaining({ busy: true }),
    )
    expect(view.queryAllByRole('button')).toHaveLength(0)

    await view.rerender(withTheme(<SyncStatusBar status="success" onPress={onPress} />))
    expect(elementsWithRole(view, 'status')[0]?.props.accessibilityState).toEqual(
      expect.objectContaining({ busy: false }),
    )
    await fireEvent.press(view.getByRole('button', { name: 'نمایش جزئیات وضعیت سینک' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('uses status for neutral toasts and alert for errors with an explicit dismiss action', async () => {
    const onDismiss = jest.fn()
    const view = await render(withTheme(<Toast message="ذخیره شد" />))

    expect(elementsWithRole(view, 'status')[0]?.props.accessibilityLiveRegion).toBe('polite')
    expect(view.queryAllByRole('button')).toHaveLength(0)

    await view.rerender(
      withTheme(<Toast message="ذخیره ناموفق بود" tone="error" onDismiss={onDismiss} />),
    )
    expect(elementsWithRole(view, 'alert')[0]?.props.accessibilityLiveRegion).toBe('assertive')
    await fireEvent.press(view.getByRole('button', { name: 'بستن پیام' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('announces the native screen title when the module changes', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined)
    const shell = (module: 'superapp' | 'messaging', title: string, subtitle: string) =>
      withTheme(
        <MiniAppShell module={module} title={title} subtitle={subtitle}>
          <></>
        </MiniAppShell>,
      )

    const view = await render(shell('superapp', 'سوپرآپ', 'دسترسی سریع'))
    expect(announce).not.toHaveBeenCalled()

    await view.rerender(shell('messaging', 'پیام‌رسان', 'محیط مستقل پیام‌رسان'))
    await waitFor(() => expect(announce).toHaveBeenCalledWith('پیام‌رسان. محیط مستقل پیام‌رسان'))
  })
})
