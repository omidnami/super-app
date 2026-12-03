import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { clearPwaAuthStorageForTests } from './auth/storage'

describe('App shell', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearPwaAuthStorageForTests()
  })

  it('renders the inbox, filters conversations and opens the conversation route', async () => {
    render(<App />)

    fireEvent.click(screen.getAllByLabelText('پیام‌رسان')[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'اتصال به پیام‌رسان' }))

    expect(
      await screen.findByRole('button', { name: /علی محمدی/ }, { timeout: 5000 }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'فیلتر خوانده‌نشده' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /مریم احمدی/ })).not.toBeInTheDocument(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'فیلتر همه' }))
    fireEvent.change(screen.getByLabelText('جستجو'), { target: { value: 'موردی وجود ندارد' } })
    expect(await screen.findByText('گفتگویی پیدا نشد')).toBeInTheDocument()
    expect(
      within(screen.getByLabelText('اپراتور')).getByRole('option', { name: 'سارا رضایی' }),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('جستجو'), { target: { value: '' } })
    fireEvent.click(await screen.findByRole('button', { name: /علی محمدی/ }))
    expect(await screen.findByRole('region', { name: 'صفحه گفتگو' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('متن پیام'), {
      target: { value: 'پاسخ آزمایشی اپراتور' },
    })
    await waitFor(() =>
      expect(screen.getByLabelText('متن پیام')).toHaveValue('پاسخ آزمایشی اپراتور'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'ارسال' }))
    await waitFor(() =>
      expect(screen.getByLabelText('شما: پاسخ آزمایشی اپراتور')).toHaveTextContent('ارسال‌شده'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'بازگشت' }))
    expect(
      await screen.findByRole('button', { name: /علی محمدی/ }, { timeout: 5000 }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'اتصال Real-Time' }))
    expect(await screen.findByRole('heading', { name: 'اتصال Real-Time' })).toBeInTheDocument()
  }, 20000)

  it('assigns, escalates, closes and reopens a conversation through the action sheets', async () => {
    render(<App />)
    fireEvent.click(screen.getAllByLabelText('پیام‌رسان')[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'اتصال به پیام‌رسان' }))
    fireEvent.click(await screen.findByRole('button', { name: /علی محمدی/ }, { timeout: 5000 }))

    fireEvent.click(screen.getByRole('button', { name: 'تغییر وضعیت' }))
    let dialog = await screen.findByRole('dialog', { name: 'تغییر وضعیت گفتگو' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'بسته' }))
    expect(await screen.findByRole('button', { name: 'باز کردن گفتگو' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'باز کردن گفتگو' }))
    dialog = await screen.findByRole('dialog', { name: 'تغییر وضعیت گفتگو' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'باز کردن مجدد گفتگو' }))
    expect(await screen.findByRole('button', { name: 'تغییر وضعیت' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'تغییر اپراتور' }))
    dialog = await screen.findByRole('dialog', { name: 'تخصیص اپراتور' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'انتخاب اپراتور امیر کریمی' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'واگذاری گفتگو' }))
    expect(await screen.findByText('سطح یک · امیر کریمی')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'ارجاع' }))
    dialog = await screen.findByRole('dialog', { name: 'ارجاع گفتگو' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'ارجاع' }))
    expect(await screen.findByText('سطح دو · امیر کریمی')).toBeInTheDocument()
  }, 20000)

  it('shows read-only shop dashboard, orders and product details', async () => {
    render(<App />)
    fireEvent.click(screen.getAllByLabelText('مدیریت حساب')[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'اتصال به مدیریت حساب' }))
    expect(await screen.findByText('فروش امروز')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'سفارش‌ها' }))
    fireEvent.change(screen.getByLabelText('جستجو'), { target: { value: 'TK-1007' } })
    await waitFor(() => {
      expect(screen.getByLabelText('جستجو')).toHaveValue('TK-1007')
      expect(screen.queryByRole('button', { name: /TK-1008/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /TK-1007/ })).toBeInTheDocument()
    })
    fireEvent.change(screen.getByLabelText('جستجو'), { target: { value: '' } })
    expect(await screen.findByRole('button', { name: /TK-1008/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('وضعیت سفارش'), { target: { value: 'processing' } })
    await waitFor(() => {
      expect(screen.getByLabelText('وضعیت سفارش')).toHaveValue('processing')
      expect(screen.queryByRole('button', { name: /TK-1007/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /TK-1008/ })).toBeInTheDocument()
    })
    fireEvent.change(screen.getByLabelText('وضعیت سفارش'), { target: { value: '' } })
    expect(await screen.findByRole('button', { name: /TK-1007/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /TK-1008/ }))
    expect(await screen.findByRole('button', { name: 'بازگشت به فروشگاه' })).toBeInTheDocument()
    expect(screen.getByText(/هدفون بی‌سیم سونی/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'بازگشت به فروشگاه' }))

    fireEvent.click(screen.getByRole('tab', { name: 'محصولات' }))
    fireEvent.click(await screen.findByRole('button', { name: /هدفون بی‌سیم/ }))
    expect(await screen.findByText(/XM5-BLK/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ویرایش محصول' })).not.toBeInTheDocument()
  }, 20000)

  it('shows read-only accounting dashboard, document details and financial report', async () => {
    render(<App />)
    fireEvent.click(screen.getAllByLabelText('مدیریت حساب')[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'اتصال به مدیریت حساب' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'حسابداری' }))
    expect(await screen.findByText('مبلغ قابل دریافت')).toBeInTheDocument()
    expect(screen.getByText('مانده فعلی')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'اسناد' }))
    fireEvent.change(screen.getByLabelText('از تاریخ'), { target: { value: '2026-11-24' } })
    fireEvent.change(screen.getByLabelText('تا تاریخ'), { target: { value: '2026-11-24' } })
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /PAY-2026-0311/ })).not.toBeInTheDocument(),
    )
    fireEvent.click(await screen.findByRole('button', { name: /INV-2026-1108/ }))
    expect(await screen.findByRole('button', { name: 'بازگشت به حسابداری' })).toBeInTheDocument()
    expect(screen.getByText('فاکتور فروش سفارش TK-1008')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ویرایش سند' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'بازگشت به حسابداری' }))

    fireEvent.click(screen.getByRole('tab', { name: 'گزارش' }))
    expect(
      await screen.findByRole('table', { name: 'گزارش تجمیعی اسناد مالی' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: 'فاکتور فروش' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /INV-2026-1108/ })).toBeInTheDocument()
  }, 20000)

  it('switches between independent mini apps', async () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'سلام، کاربر مهمان' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByLabelText('پیام‌رسان')[0]!)
    expect(await screen.findByRole('button', { name: 'اتصال به پیام‌رسان' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByLabelText('مدیریت حساب')[0]!)
    expect(await screen.findByRole('button', { name: 'اتصال به مدیریت حساب' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByLabelText('سوپرآپ')[0]!)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'سلام، کاربر مهمان' }),
    ).toBeInTheDocument()
  })

  it('shows the eight admin notifications and marks one read', async () => {
    render(<App />)

    expect(await screen.findByText('اعلان‌های مدیر')).toBeInTheDocument()
    expect(screen.getByText('۴ خوانده‌نشده')).toBeInTheDocument()
    const unread = await screen.findByRole('button', {
      name: /سفارش جدید ثبت شد، خوانده‌نشده/,
    })
    fireEvent.click(unread)

    expect(
      await screen.findByRole('button', { name: /سفارش جدید ثبت شد، خوانده‌شده/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('۳ خوانده‌نشده')).toBeInTheDocument()
  })

  it('keeps service auth in memory and explains the static-only offline shell', async () => {
    const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
    try {
      render(<App />)
      fireEvent.click(screen.getAllByLabelText('پیام‌رسان')[0]!)
      fireEvent.click(await screen.findByRole('button', { name: 'اتصال به پیام‌رسان' }))
      expect(
        await screen.findByRole('button', { name: /علی محمدی/ }, { timeout: 5000 }),
      ).toBeInTheDocument()
      expect(
        Object.keys(window.localStorage).filter((key) => key.startsWith('superapp.auth.')),
      ).toEqual([])
      expect(screen.queryByText(/حالت آفلاین/)).not.toBeInTheDocument()

      act(() => {
        Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false })
        window.dispatchEvent(new Event('offline'))
      })
      expect(await screen.findByText(/فقط پوستهٔ برنامه در دسترس است/)).toBeInTheDocument()

      act(() => {
        Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
        window.dispatchEvent(new Event('online'))
      })
      expect(screen.queryByText(/حالت آفلاین/)).not.toBeInTheDocument()
    } finally {
      if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
    }
  })

  it('exposes the same three destinations in desktop and mobile navigation', async () => {
    render(<App />)
    const sidebar = within(screen.getByLabelText('ناوبری جانبی'))
    const mobile = within(screen.getByLabelText('ناوبری اصلی'))
    for (const label of ['سوپرآپ', 'پیام‌رسان', 'مدیریت حساب']) {
      expect(sidebar.getByRole('button', { name: label })).toHaveAttribute('aria-pressed')
      expect(mobile.getByRole('button', { name: label })).toHaveAttribute('aria-pressed')
    }

    fireEvent.click(sidebar.getByRole('button', { name: 'مدیریت حساب' }))
    expect(await screen.findByRole('button', { name: 'اتصال به مدیریت حساب' })).toBeInTheDocument()
    expect(sidebar.getByRole('button', { name: 'مدیریت حساب' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
