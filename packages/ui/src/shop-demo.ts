export interface ShopSalesPoint {
  label: string
  value: number
}

export interface ShopFunnelStep {
  label: string
  value: number
  percent: number
}

export interface ShopCartSummary {
  id: string
  customer: string
  items: number
  value: number
  updatedAt: string
  status: 'abandoned' | 'active'
}

export interface ShopCampaignSummary {
  id: string
  title: string
  channel: string
  status: 'active' | 'paused' | 'scheduled'
  reach: number
  conversions: number
  budget: number
  startsAt: string
  endsAt: string
}

export interface ShopTicketMessage {
  id: string
  author: string
  body: string
  at: string
  self?: boolean
}

export interface ShopTicketSummary {
  id: string
  subject: string
  customer: string
  priority: 'urgent' | 'important' | 'normal'
  status: 'open' | 'pending' | 'closed'
  updatedAt: string
  messages: ShopTicketMessage[]
}

export interface ShopQuestionSummary {
  id: string
  product: string
  customer: string
  question: string
  answer?: string
  status: 'open' | 'answered'
  createdAt: string
}

export interface ShopCommentSummary {
  id: string
  product: string
  customer: string
  body: string
  rating: number
  status: 'pending' | 'published' | 'hidden'
  createdAt: string
  reply?: string
}

export interface ShopRequestSummary {
  id: string
  customer: string
  orderCode: string
  amount: number
  installments: number
  paidCount: number
  status: 'pending' | 'approved' | 'rejected'
  dueAt: string
}

export const SHOP_DEMO_SALES_TREND: ShopSalesPoint[] = [
  { label: 'شنبه', value: 14_200_000 },
  { label: 'یکشنبه', value: 18_900_000 },
  { label: 'دوشنبه', value: 16_400_000 },
  { label: 'سه‌شنبه', value: 24_800_000 },
  { label: 'چهارشنبه', value: 21_300_000 },
  { label: 'پنجشنبه', value: 29_600_000 },
  { label: 'جمعه', value: 21_739_000 },
]

export const SHOP_DEMO_FUNNEL: ShopFunnelStep[] = [
  { label: 'بازدید فروشگاه', value: 1_840, percent: 100 },
  { label: 'مشاهدهٔ محصول', value: 920, percent: 50 },
  { label: 'افزودن به سبد', value: 310, percent: 17 },
  { label: 'شروع پرداخت', value: 120, percent: 6.5 },
  { label: 'خرید موفق', value: 72, percent: 3.9 },
]

export const SHOP_DEMO_CARTS: ShopCartSummary[] = [
  {
    id: 'cart_1',
    customer: 'سارا رضایی',
    items: 3,
    value: 4_860_000,
    updatedAt: '2026-12-03T09:20:00.000Z',
    status: 'abandoned',
  },
  {
    id: 'cart_2',
    customer: 'مهدی کریمی',
    items: 1,
    value: 1_250_000,
    updatedAt: '2026-12-03T08:05:00.000Z',
    status: 'abandoned',
  },
  {
    id: 'cart_3',
    customer: 'نگار احمدی',
    items: 2,
    value: 8_750_000,
    updatedAt: '2026-12-02T19:40:00.000Z',
    status: 'abandoned',
  },
  {
    id: 'cart_4',
    customer: 'علی محمدی',
    items: 1,
    value: 21_739_000,
    updatedAt: '2026-12-02T16:10:00.000Z',
    status: 'active',
  },
]

export const SHOP_DEMO_CAMPAIGNS: ShopCampaignSummary[] = [
  {
    id: 'camp_1',
    title: 'جشنوارهٔ پایان فصل',
    channel: 'اینستاگرام',
    status: 'active',
    reach: 42_800,
    conversions: 186,
    budget: 12_000_000,
    startsAt: '2026-11-28',
    endsAt: '2026-12-05',
  },
  {
    id: 'camp_2',
    title: 'پیامک مشتریان وفادار',
    channel: 'پیامک',
    status: 'scheduled',
    reach: 8_400,
    conversions: 0,
    budget: 3_500_000,
    startsAt: '2026-12-06',
    endsAt: '2026-12-08',
  },
  {
    id: 'camp_3',
    title: 'بازگشت سبدهای رهاشده',
    channel: 'پیام‌رسان',
    status: 'paused',
    reach: 12_100,
    conversions: 94,
    budget: 5_000_000,
    startsAt: '2026-11-20',
    endsAt: '2026-11-30',
  },
]

export const SHOP_DEMO_TICKETS: ShopTicketSummary[] = [
  {
    id: 'ticket_1',
    subject: 'تأخیر در ارسال سفارش TK-1008',
    customer: 'علی محمدی',
    priority: 'urgent',
    status: 'open',
    updatedAt: '2026-12-03T09:05:00.000Z',
    messages: [
      {
        id: 'msg_1',
        author: 'علی محمدی',
        body: 'سلام، سفارش TK-1008 قرار بود دیروز ارسال شود ولی وضعیت تغییر نکرده.',
        at: '2026-12-03T08:40:00.000Z',
      },
      {
        id: 'msg_2',
        author: 'پشتیبانی فروشگاه',
        body: 'سلام، سفارش شما در حال بسته‌بندی است. امروز کد رهگیری ارسال می‌شود.',
        at: '2026-12-03T09:05:00.000Z',
        self: true,
      },
    ],
  },
  {
    id: 'ticket_2',
    subject: 'درخواست تغییر آدرس تحویل',
    customer: 'نگار احمدی',
    priority: 'important',
    status: 'pending',
    updatedAt: '2026-12-02T17:25:00.000Z',
    messages: [
      {
        id: 'msg_3',
        author: 'نگار احمدی',
        body: 'امکان تغییر آدرس سفارش TK-1007 وجود دارد؟',
        at: '2026-12-02T17:00:00.000Z',
      },
    ],
  },
  {
    id: 'ticket_3',
    subject: 'سؤال دربارهٔ گارانتی محصول',
    customer: 'مهدی کریمی',
    priority: 'normal',
    status: 'closed',
    updatedAt: '2026-12-01T12:30:00.000Z',
    messages: [
      {
        id: 'msg_4',
        author: 'مهدی کریمی',
        body: 'گارانتی هدفون بی‌سیم چند ماه است؟',
        at: '2026-12-01T12:00:00.000Z',
      },
      {
        id: 'msg_5',
        author: 'پشتیبانی فروشگاه',
        body: 'گارانتی محصول ۱۸ ماه است و کارت گارانتی همراه سفارش ارسال شده.',
        at: '2026-12-01T12:30:00.000Z',
        self: true,
      },
    ],
  },
]

export const SHOP_DEMO_QUESTIONS: ShopQuestionSummary[] = [
  {
    id: 'question_1',
    product: 'هدفون بی‌سیم سونی WH-1000XM5',
    customer: 'سارا رضایی',
    question: 'کیفیت نویزکنسلینگ این مدل برای محیط اداری مناسب است؟',
    status: 'open',
    createdAt: '2026-12-03T08:15:00.000Z',
  },
  {
    id: 'question_2',
    product: 'اسپیکر بلوتوثی جی‌بی‌ال Charge 5',
    customer: 'علی محمدی',
    question: 'شارژدهی باتری در استفادهٔ روزانه چقدر است؟',
    answer: 'با استفادهٔ متعادل حدود ۱۸ تا ۲۰ ساعت شارژدهی دارد.',
    status: 'answered',
    createdAt: '2026-12-02T14:10:00.000Z',
  },
  {
    id: 'question_3',
    product: 'هدفون بی‌سیم سونی WH-1000XM5',
    customer: 'مهدی کریمی',
    question: 'آیا نسخهٔ رسمی همراه با گارانتی شرکتی است؟',
    status: 'open',
    createdAt: '2026-12-01T20:45:00.000Z',
  },
]

export const SHOP_DEMO_COMMENTS: ShopCommentSummary[] = [
  {
    id: 'comment_1',
    product: 'هدفون بی‌سیم سونی WH-1000XM5',
    customer: 'سارا رضایی',
    body: 'کیفیت صدا و نویزکنسلینگ فوق‌العاده است؛ برای تماس‌های کاری هم عالی جواب می‌دهد.',
    rating: 5,
    status: 'published',
    createdAt: '2026-12-03T07:40:00.000Z',
    reply: 'ممنون از بازخورد شما؛ خوشحالیم که راضی بوده‌اید.',
  },
  {
    id: 'comment_2',
    product: 'اسپیکر بلوتوثی جی‌بی‌ال Charge 5',
    customer: 'مهدی کریمی',
    body: 'باتری خوبه ولی بسته‌بندی کمی آسیب‌دیده به دستم رسید.',
    rating: 4,
    status: 'pending',
    createdAt: '2026-12-02T18:20:00.000Z',
  },
  {
    id: 'comment_3',
    product: 'اسپیکر بلوتوثی جی‌بی‌ال Charge 5',
    customer: 'نگار احمدی',
    body: 'صدای بم و شفاف، برای فضای باز عالیه. ارسال هم سریع بود.',
    rating: 5,
    status: 'published',
    createdAt: '2026-12-01T16:05:00.000Z',
  },
]

export const SHOP_DEMO_REQUESTS: ShopRequestSummary[] = [
  {
    id: 'request_1',
    customer: 'نگار احمدی',
    orderCode: 'TK-1007',
    amount: 8_750_000,
    installments: 4,
    paidCount: 1,
    status: 'pending',
    dueAt: '2026-12-10',
  },
  {
    id: 'request_2',
    customer: 'مهدی کریمی',
    orderCode: 'TK-1005',
    amount: 12_490_000,
    installments: 6,
    paidCount: 2,
    status: 'approved',
    dueAt: '2026-12-18',
  },
  {
    id: 'request_3',
    customer: 'سارا رضایی',
    orderCode: 'TK-1003',
    amount: 4_200_000,
    installments: 3,
    paidCount: 0,
    status: 'rejected',
    dueAt: '2026-11-29',
  },
]

export const SHOP_DEMO_KPI = {
  visits: 1_840,
  online: 37,
  abandonedCarts: 23,
  conversionRate: 3.9,
  salesGrowth: 12.4,
  visitsGrowth: 8.1,
} as const

export const SHOP_TICKET_STATUS_LABELS: Record<ShopTicketSummary['status'], string> = {
  open: 'باز',
  pending: 'در انتظار پاسخ',
  closed: 'بسته‌شده',
}

export const SHOP_TICKET_PRIORITY_LABELS: Record<ShopTicketSummary['priority'], string> = {
  urgent: 'فوری',
  important: 'مهم',
  normal: 'عادی',
}

export const SHOP_QUESTION_STATUS_LABELS: Record<ShopQuestionSummary['status'], string> = {
  open: 'بی‌پاسخ',
  answered: 'پاسخ داده‌شده',
}

export const SHOP_COMMENT_STATUS_LABELS: Record<ShopCommentSummary['status'], string> = {
  pending: 'در انتظار تأیید',
  published: 'منتشرشده',
  hidden: 'پنهان',
}

export const SHOP_REQUEST_STATUS_LABELS: Record<ShopRequestSummary['status'], string> = {
  pending: 'در انتظار',
  approved: 'تأییدشده',
  rejected: 'ردشده',
}

export const SHOP_CAMPAIGN_STATUS_LABELS: Record<ShopCampaignSummary['status'], string> = {
  active: 'فعال',
  paused: 'متوقف',
  scheduled: 'زمان‌بندی‌شده',
}

export const SHOP_CART_STATUS_LABELS: Record<ShopCartSummary['status'], string> = {
  abandoned: 'رهاشده',
  active: 'در جریان',
}
