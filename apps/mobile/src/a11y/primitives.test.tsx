import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'
import type { ReactNode } from 'react'
import type { AccountingDocument, Conversation, Order, Product } from '@superapp/chat-contracts'
import {
  assigneeName,
  CHAT_SOURCE_LABELS,
  SUPPORT_LEVEL_LABELS,
} from '@superapp/conversation-inbox'
import { DOCUMENT_STATUS_LABELS, DOCUMENT_TYPE_LABELS } from '@superapp/accounting'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, PRODUCT_STATUS_LABELS } from '@superapp/shop'
import { ThemeProvider } from '@superapp/theme'
import {
  Avatar,
  Badge,
  Button,
  Card,
  ListItem,
  MoneyText,
  Select,
  TextField,
} from '../../../../packages/ui/native/primitives'
import { AccountingDocumentCard, TransactionList } from '../../../../packages/ui/native/accounting'
import { ConversationListItem } from '../../../../packages/ui/native/conversations'
import { OrderCard, ProductCard } from '../../../../packages/ui/native/shop'
import { formatMoney, formatPersianDate } from '../../../../packages/ui/src/format'

declare module 'expect' {
  interface Matchers<R extends void | Promise<void>> {
    toHaveAccessibleName(expected: string | RegExp): R
    toHaveTextContent(expected: string): R
    toBeOnTheScreen(): R
  }
}

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: async () => ({ granted: true }),
  useAudioRecorder: () => ({
    isRecording: false,
    uri: null,
    prepareToRecordAsync: async () => undefined,
    record: () => undefined,
    stop: async () => undefined,
    getStatus: () => ({ durationMillis: 0 }),
  }),
  useAudioRecorderState: () => ({ durationMillis: 0, isRecording: false, hasError: false }),
  useAudioPlayer: () => ({
    play: () => undefined,
    pause: () => undefined,
    seekTo: () => undefined,
  }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0 }),
}))

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

async function renderNative(ui: ReactNode) {
  return render(
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {ui}
    </ThemeProvider>,
  )
}

const order: Order = {
  id: 'order_1',
  code: 'ORD-1',
  customer_name: 'سارا احمدی',
  status: 'paid',
  payment_status: 'paid',
  total: { amount: 12989000, currency: 'IRR' },
  created_at: '2026-11-24T08:25:00.000Z',
  updated_at: '2026-11-24T10:45:00.000Z',
  deleted_at: null,
  lines: [],
}

const product: Product = {
  id: 'product_1',
  title: 'هدفون بی‌سیم',
  slug: 'wireless-headphones',
  status: 'active',
  price: { amount: 2490000, currency: 'IRR' },
  inventory_quantity: 2,
  variants: [],
  updated_at: '2026-11-24T10:45:00.000Z',
  deleted_at: null,
}

const document: AccountingDocument = {
  id: 'document_1',
  code: 'INV-2026-1108',
  type: 'invoice',
  status: 'confirmed',
  counterparty_name: 'علی محمدی',
  total: { amount: 4500000, currency: 'IRR' },
  issued_at: '2026-11-24T08:25:00.000Z',
  updated_at: '2026-11-24T10:45:00.000Z',
  deleted_at: null,
  description: 'فاکتور فروش',
}

const conversation: Conversation = {
  id: 'conversation_1',
  project_id: 'project_1',
  source: 'bale',
  robot_id: 'robot_1',
  chat_id: 'chat_1',
  customer: { id: 'customer_1', display_name: 'سارا احمدی', initials: 'س ا' },
  support_level: 'level_2',
  status: 'open',
  assignee: { id: 'operator_1', name: 'اپراتور اول' },
  last_message: 'لطفاً وضعیت سفارش را بررسی کنید',
  last_message_at: '2026-11-25T10:00:00.000Z',
  unread_count: 3,
  created_at: '2026-11-25T09:00:00.000Z',
  updated_at: '2026-11-25T10:00:00.000Z',
  deleted_at: null,
}

const selectOptions = [
  { label: 'پرداخت شده', value: 'paid' },
  { label: 'در انتظار', value: 'pending' },
]

function nameContaining(value: string) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(escaped)
}

describe('native primitive accessibility', () => {
  it.each([
    { size: 'sm' as const, minHeight: 36 },
    { size: 'md' as const, minHeight: 44 },
    { size: 'lg' as const, minHeight: 52 },
  ])(
    'keeps the $size Button scalable with a minimum height and vertical padding',
    async ({ size, minHeight }) => {
      const { getByRole, getByText } = await renderNative(<Button label="ذخیره" size={size} />)
      const button = getByRole('button', { name: 'ذخیره' })
      const style = StyleSheet.flatten(button.props.style) as ViewStyle

      expect(style.minHeight).toBe(minHeight)
      expect(style.paddingVertical).toBe(8)
      expect(style).not.toHaveProperty('height')
      expect(getByText('ذخیره').props.allowFontScaling).not.toBe(false)
    },
  )

  it('exposes TextField hints and invalid error state to accessibility services', async () => {
    const { getByLabelText, getByRole, getByText, rerender } = await renderNative(
      <TextField label="ایمیل" value="" onChangeText={jest.fn()} hint="example@example.com" />,
    )

    expect(getByLabelText('ایمیل').props.accessibilityHint).toBe('example@example.com')
    expect(getByLabelText('ایمیل').props.accessibilityState).toEqual({ invalid: false })

    await rerender(
      <ThemeProvider systemColorScheme="light" storage={storage}>
        <TextField
          label="ایمیل"
          value="invalid"
          onChangeText={jest.fn()}
          error="ایمیل معتبر نیست"
          hint="example@example.com"
        />
      </ThemeProvider>,
    )

    expect(getByLabelText('ایمیل').props.accessibilityHint).toBe(
      'ورودی نامعتبر است. ایمیل معتبر نیست example@example.com',
    )
    expect(getByLabelText('ایمیل').props.accessibilityState).toEqual({ invalid: true })
    expect(getByLabelText('ایمیل').props['aria-invalid']).toBe(true)
    expect(getByRole('alert')).toHaveTextContent('ایمیل معتبر نیست')
    expect(getByText('example@example.com')).toBeOnTheScreen()
  })

  it('announces Select value and expansion, and exposes options independently of the backdrop', async () => {
    const onChange = jest.fn()
    const { container, getByRole, queryByRole } = await renderNative(
      <Select
        label="وضعیت سفارش"
        value="paid"
        options={selectOptions}
        error="وضعیت را بررسی کنید"
        onChange={onChange}
      />,
    )

    const closedTrigger = getByRole('combobox', { name: 'وضعیت سفارش، پرداخت شده' })
    expect(closedTrigger.props.accessibilityValue).toEqual({ text: 'پرداخت شده' })
    expect(closedTrigger.props.accessibilityState).toMatchObject({ expanded: false })
    expect(closedTrigger.props['aria-invalid']).toBe(true)
    expect(closedTrigger.props.accessibilityHint).toBe('ورودی نامعتبر است. وضعیت را بررسی کنید')

    await fireEvent.press(closedTrigger)
    const openTrigger = getByRole('combobox', { name: 'وضعیت سفارش، پرداخت شده' })
    expect(openTrigger.props.accessibilityState).toMatchObject({ expanded: true })
    expect(openTrigger.props['aria-invalid']).toBe(true)

    const selectedOption = getByRole('button', { name: 'پرداخت شده' })
    const otherOption = getByRole('button', { name: 'در انتظار' })
    expect(selectedOption.props.accessible).toBe(true)
    expect(selectedOption.props.accessibilityState).toMatchObject({ selected: true })
    expect(otherOption.props.accessible).toBe(true)
    expect(otherOption.props.accessibilityState).toMatchObject({ selected: false })

    const backdrop = container.queryAll(
      (node) =>
        node.props.accessible === false &&
        StyleSheet.flatten(node.props.style)?.position === 'absolute',
    )[0]
    expect(backdrop).toBeDefined()
    expect(backdrop?.props.accessibilityElementsHidden).toBe(true)
    expect(backdrop?.props.importantForAccessibility).toBe('no')
    expect(
      backdrop?.queryAll((node) => node.props.accessibilityLabel === 'در انتظار'),
    ).toHaveLength(0)

    await fireEvent.press(otherOption)
    expect(onChange).toHaveBeenCalledWith('pending')
    expect(queryByRole('button', { name: 'در انتظار' })).toBeNull()
    const closedAgain = getByRole('combobox', { name: 'وضعیت سفارش، پرداخت شده' })
    expect(closedAgain.props.accessibilityState).toMatchObject({ expanded: false })
    expect(closedAgain.props['aria-invalid']).toBe(true)
  })

  it('keeps order status, customer, amount, payment status, and date in the Card name', async () => {
    const { getByRole } = await renderNative(<OrderCard order={order} onPress={jest.fn()} />)
    const card = getByRole('button', { name: /ORD-1/ })

    expect(card).toHaveAccessibleName(nameContaining(ORDER_STATUS_LABELS[order.status]))
    expect(card).toHaveAccessibleName(nameContaining(order.customer_name))
    expect(card).toHaveAccessibleName(nameContaining(formatMoney(order.total.amount)))
    expect(card).toHaveAccessibleName(nameContaining(PAYMENT_STATUS_LABELS[order.payment_status]))
    expect(card).toHaveAccessibleName(nameContaining(formatPersianDate(order.created_at)))
  })

  it('keeps product status, inventory, and price in the Card name', async () => {
    const { getByRole } = await renderNative(<ProductCard product={product} onPress={jest.fn()} />)
    const card = getByRole('button', { name: /هدفون بی‌سیم/ })

    expect(card).toHaveAccessibleName(nameContaining(PRODUCT_STATUS_LABELS[product.status]))
    expect(card).toHaveAccessibleName(
      nameContaining(`موجودی: ${product.inventory_quantity.toLocaleString('fa-IR')}`),
    )
    expect(card).toHaveAccessibleName(nameContaining(formatMoney(product.price.amount)))
  })

  it('keeps accounting status, counterparty, type, amount, and date in the Card name', async () => {
    const { getByRole } = await renderNative(
      <AccountingDocumentCard document={document} onPress={jest.fn()} />,
    )
    const card = getByRole('button', { name: /INV-2026-1108/ })

    expect(card).toHaveAccessibleName(nameContaining(DOCUMENT_STATUS_LABELS[document.status]))
    expect(card).toHaveAccessibleName(nameContaining(document.counterparty_name))
    expect(card).toHaveAccessibleName(nameContaining(DOCUMENT_TYPE_LABELS[document.type]))
    expect(card).toHaveAccessibleName(nameContaining(formatMoney(document.total.amount)))
    expect(card).toHaveAccessibleName(nameContaining(formatPersianDate(document.issued_at)))
  })

  it('keeps counterparty, type, amount, and date in the transaction Card name', async () => {
    const { getByRole } = await renderNative(
      <TransactionList documents={[document]} onPress={jest.fn()} />,
    )
    const card = getByRole('button', { name: /INV-2026-1108/ })

    expect(card).toHaveAccessibleName(nameContaining(document.counterparty_name))
    expect(card).toHaveAccessibleName(nameContaining(DOCUMENT_TYPE_LABELS[document.type]))
    expect(card).toHaveAccessibleName(nameContaining(formatMoney(document.total.amount)))
    expect(card).toHaveAccessibleName(nameContaining(formatPersianDate(document.issued_at)))
  })

  it('keeps unread, message, channel, support, and assignee data in the conversation Card name', async () => {
    const { getByRole } = await renderNative(
      <ConversationListItem conversation={conversation} onPress={jest.fn()} />,
    )
    const card = getByRole('button', { name: /سارا احمدی/ })

    expect(card).toHaveAccessibleName(nameContaining('۳ خوانده‌نشده'))
    expect(card).toHaveAccessibleName(nameContaining(conversation.last_message))
    expect(card).toHaveAccessibleName(nameContaining(CHAT_SOURCE_LABELS[conversation.source]))
    expect(card).toHaveAccessibleName(
      nameContaining(SUPPORT_LEVEL_LABELS[conversation.support_level]),
    )
    expect(card).toHaveAccessibleName(nameContaining(assigneeName(conversation)))
  })

  it('uses all visible ListItem content and hides decorative avatars', async () => {
    const { container, getByRole } = await renderNative(
      <ListItem
        title="سارا احمدی"
        subtitle="مشتری وفادار"
        leading={<Avatar label="س ا" />}
        trailing={
          <>
            <Badge label="فعال" tone="success" />
            <MoneyText amount={12989000} />
          </>
        }
        onPress={jest.fn()}
      />,
    )

    const item = getByRole('button', { name: /سارا احمدی/ })
    expect(item).toHaveAccessibleName(nameContaining('مشتری وفادار'))
    expect(item).toHaveAccessibleName(nameContaining('فعال'))
    expect(item).toHaveAccessibleName(nameContaining(formatMoney(12989000)))
    const avatar = container.queryAll(
      (node) => node.props.importantForAccessibility === 'no-hide-descendants',
    )[0]
    expect(avatar?.props.accessible).toBe(false)
    expect(avatar?.props['aria-hidden']).toBe(true)
    expect(avatar?.props.accessibilityElementsHidden).toBe(true)
  })

  it('preserves an explicitly complete Card accessible name', async () => {
    const label = 'سفارش ORD-1، پرداخت شده، ۱۲٬۹۸۹٬۰۰۰ تومان'
    const { getByRole } = await renderNative(
      <Card accessibilityLabel={label} onPress={jest.fn()}>
        <MoneyText amount={12989000} />
      </Card>,
    )

    expect(getByRole('button', { name: label })).toBeOnTheScreen()
  })
})
