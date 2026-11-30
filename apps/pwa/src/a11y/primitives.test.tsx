import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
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
  AccountingDocumentCard,
  Avatar,
  Badge,
  Card,
  ConversationListItem,
  ListItem,
  MoneyText,
  OrderCard,
  ProductCard,
  Select,
  TextField,
  TransactionList,
} from '@superapp/ui/web'
import { formatMoney, formatPersianDate } from '../../../../packages/ui/src/format'

const storage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}

function renderWithTheme(ui: ReactNode) {
  return render(
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {ui}
    </ThemeProvider>,
  )
}

function expectNameToContain(element: HTMLElement, value: string) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  expect(element).toHaveAccessibleName(new RegExp(escaped))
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

describe('web form accessibility', () => {
  it('uses stable unique TextField IDs and associates labels and hints', () => {
    const fields = (value: string) => (
      <>
        <TextField label="نام" value={value} onChangeText={vi.fn()} hint="نام نمایشی" />
        <TextField label="شماره" value="" onChangeText={vi.fn()} keyboardType="numeric" />
      </>
    )
    const { rerender } = renderWithTheme(fields(''))
    const [nameInput, numberInput] = screen.getAllByRole('textbox')

    expect(nameInput).toHaveAttribute('id')
    expect(numberInput).toHaveAttribute('id')
    expect(nameInput?.id).not.toBe(numberInput?.id)
    expect(screen.getByText('نام')).toHaveAttribute('for', nameInput?.id)
    expect(screen.getByText('شماره')).toHaveAttribute('for', numberInput?.id)
    expect(screen.getByText('نام نمایشی')).toHaveAttribute('id', `${nameInput?.id}-hint`)
    expect(nameInput).toHaveAttribute('aria-describedby', `${nameInput?.id}-hint`)
    expect(nameInput).toHaveAttribute('aria-invalid', 'false')

    const initialId = nameInput?.id
    rerender(
      <ThemeProvider systemColorScheme="light" storage={storage}>
        {fields('سارا')}
      </ThemeProvider>,
    )
    expect(screen.getByRole('textbox', { name: 'نام' })).toHaveAttribute('id', initialId)
  })

  it('associates both error and hint with an invalid TextField', () => {
    renderWithTheme(
      <TextField
        label="ایمیل"
        value="invalid"
        onChangeText={vi.fn()}
        error="ایمیل معتبر نیست"
        hint="example@example.com"
      />,
    )

    const input = screen.getByRole('textbox', { name: 'ایمیل' })
    const error = screen.getByRole('alert')
    const hint = screen.getByText('example@example.com')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-errormessage', error.id)
    expect(input).toHaveAttribute('aria-describedby', `${error.id} ${hint.id}`)
    expect(input).toHaveAccessibleDescription('ایمیل معتبر نیست example@example.com')
  })

  it('associates Select labels and errors and exposes its selected option', () => {
    const onChange = vi.fn()
    const { rerender } = renderWithTheme(
      <Select
        label="وضعیت سفارش"
        value=""
        options={[
          { label: 'پرداخت شده', value: 'paid' },
          { label: 'در انتظار', value: 'pending' },
        ]}
        placeholder="همه وضعیت‌ها"
        error="وضعیت را انتخاب کنید"
        onChange={onChange}
      />,
    )

    const select = screen.getByRole('combobox', { name: 'وضعیت سفارش' })
    const error = screen.getByRole('alert')
    expect(screen.getByText('وضعیت سفارش')).toHaveAttribute('for', select.id)
    expect(select).toHaveAttribute('aria-invalid', 'true')
    expect(select).toHaveAttribute('aria-describedby', error.id)
    expect(select).toHaveAttribute('aria-errormessage', error.id)
    fireEvent.change(select, { target: { value: 'paid' } })
    expect(onChange).toHaveBeenCalledWith('paid')

    rerender(
      <ThemeProvider systemColorScheme="light" storage={storage}>
        <Select
          label="وضعیت سفارش"
          value="paid"
          options={[
            { label: 'پرداخت شده', value: 'paid' },
            { label: 'در انتظار', value: 'pending' },
          ]}
          onChange={onChange}
        />
      </ThemeProvider>,
    )
    const selectedSelect = screen.getByRole('combobox', { name: 'وضعیت سفارش' })
    expect(selectedSelect).toHaveValue('paid')
    expect(selectedSelect).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByRole('option', { name: 'پرداخت شده' })).toHaveProperty('selected', true)
  })
})

describe('visible card and list names', () => {
  it('keeps order status, customer, amount, payment status, and date in the Card name', () => {
    renderWithTheme(<OrderCard order={order} onPress={vi.fn()} />)

    const card = screen.getByRole('button', { name: /ORD-1/ })
    expectNameToContain(card, ORDER_STATUS_LABELS[order.status])
    expectNameToContain(card, order.customer_name)
    expectNameToContain(card, formatMoney(order.total.amount))
    expectNameToContain(card, PAYMENT_STATUS_LABELS[order.payment_status])
    expectNameToContain(card, formatPersianDate(order.created_at))
  })

  it('keeps product status, inventory, and price in the Card name', () => {
    renderWithTheme(<ProductCard product={product} onPress={vi.fn()} />)

    const card = screen.getByRole('button', { name: /هدفون بی‌سیم/ })
    expectNameToContain(card, PRODUCT_STATUS_LABELS[product.status])
    expectNameToContain(card, `موجودی: ${product.inventory_quantity.toLocaleString('fa-IR')}`)
    expectNameToContain(card, formatMoney(product.price.amount))
  })

  it('keeps accounting status, counterparty, type, amount, and date in the Card name', () => {
    renderWithTheme(<AccountingDocumentCard document={document} onPress={vi.fn()} />)

    const card = screen.getByRole('button', { name: /INV-2026-1108/ })
    expectNameToContain(card, DOCUMENT_STATUS_LABELS[document.status])
    expectNameToContain(card, document.counterparty_name)
    expectNameToContain(card, DOCUMENT_TYPE_LABELS[document.type])
    expectNameToContain(card, formatMoney(document.total.amount))
    expectNameToContain(card, formatPersianDate(document.issued_at))
  })

  it('keeps counterparty, type, amount, and date in the transaction Card name', () => {
    renderWithTheme(<TransactionList documents={[document]} onPress={vi.fn()} />)

    const card = screen.getByRole('button', { name: /INV-2026-1108/ })
    expectNameToContain(card, document.counterparty_name)
    expectNameToContain(card, DOCUMENT_TYPE_LABELS[document.type])
    expectNameToContain(card, formatMoney(document.total.amount))
    expectNameToContain(card, formatPersianDate(document.issued_at))
  })

  it('keeps unread, message, channel, support, and assignee data in the conversation Card name', () => {
    renderWithTheme(<ConversationListItem conversation={conversation} onPress={vi.fn()} />)

    const card = screen.getByRole('button', { name: /سارا احمدی/ })
    expectNameToContain(card, '۳ خوانده‌نشده')
    expectNameToContain(card, conversation.last_message)
    expectNameToContain(card, CHAT_SOURCE_LABELS[conversation.source])
    expectNameToContain(card, SUPPORT_LEVEL_LABELS[conversation.support_level])
    expectNameToContain(card, assigneeName(conversation))
    expect(card).not.toHaveAccessibleName(/س ا/)
  })

  it('uses all visible ListItem content and hides decorative avatars', () => {
    const { container } = renderWithTheme(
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
        onPress={vi.fn()}
      />,
    )

    const item = screen.getByRole('button', { name: /سارا احمدی/ })
    expectNameToContain(item, 'مشتری وفادار')
    expectNameToContain(item, 'فعال')
    expectNameToContain(item, formatMoney(12989000))
    expect(item).not.toHaveAccessibleName(/س ا/)
    expect(container.querySelector('.ui-avatar')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.ui-avatar')).toHaveTextContent('س')
  })

  it('preserves an explicitly complete Card accessible name', () => {
    const label = 'سفارش ORD-1، پرداخت شده، ۱۲٬۹۸۹٬۰۰۰ تومان'
    renderWithTheme(
      <Card accessibilityLabel={label} onPress={vi.fn()}>
        <MoneyText amount={12989000} />
      </Card>,
    )

    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })
})
