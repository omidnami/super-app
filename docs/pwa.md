# PWA آنلاین سوپرآپ

STEP-16 نسخهٔ وب Progressive Web App سوپرآپ را با رابط مشترک، نصب‌پذیری و سیاست Cache محدود به Static Shell تکمیل می‌کند.

## محدوده

- App Shell واکنش‌گرا با Sidebar در دسکتاپ و Bottom Navigation در تبلت/موبایل
- سه محیط مستقل سوپرآپ، پیام‌رسان و مدیریت حساب
- Auth و Session مستقل Mock برای پیام‌رسان و مدیریت حساب؛ Auth سراسری وجود ندارد
- گفتگوی آنلاین، Ticket کوتاه‌عمر، Hub Mock، Backlog و اقدام‌های گفتگو
- فروشگاه و حسابداری فقط‌خواندنی با APIهای Mock/قابل‌تنظیم Planet
- تم روشن/تاریک/سیستم و رنگ برند
- Banner صریح حالت آفلاین PWA

CRM در این نسخه وب پیاده نشده است؛ CRM شخصی و آفلاین همان اپ موبایل باقی می‌ماند.

## نصب‌پذیری

- Manifest فارسی RTL با `display: standalone`، `start_url: '/'` و `scope: '/'`
- آیکن‌های PNG استاندارد و Maskable در اندازه‌های ۱۹۲ و ۵۱۲ پیکسل و آیکن Apple Touch
- Service Worker فقط در Production ثبت می‌شود؛ شکست ثبت، اجرای اپ را متوقف نمی‌کند.
- استقرار در ریشهٔ یک Origin پشتیبانی می‌شود؛ Manifest، آیکن‌ها و Service Worker از `/` سرو می‌شوند.
- Build نهایی با HTTPS ارائه شود تا Installability مرورگر فعال باشد.
- Splash اندروید از رنگ‌های Manifest و آیکن برنامه استفاده می‌کند؛ iOS آیکن Apple Touch و Metadata وضعیت Standalone دارد.

## سیاست Cache

Service Worker فقط این منابع را نگه می‌دارد:

- `/` و `/index.html`
- `/manifest.webmanifest`
- آیکن‌های `/icons/`
- همهٔ فایل‌های Static هش‌دار خروجی Vite در `/assets/`، از جمله JavaScript/CSS ورودی

Plugin Build فایل‌های واقعی `/assets/` را به Service Worker تزریق می‌کند تا اولین Load آنلاین، ورودی‌های لازم برای اجرای Shell آفلاین را نیز Precache کند.

Navigation با Network-First و Fallback به Index Cache اجرا می‌شود. فایل‌های Static با Cache-First بازگردانده می‌شوند. Cache با نسخه مدیریت می‌شود و Cacheهای قدیمی همان اپ هنگام Activation حذف می‌شوند.

Cacheهای زیر هرگز ذخیره نمی‌شوند:

- API، Auth، Hub، Socket و WebSocket
- محتوای گفتگو، سفارش، محصول، سند مالی و هر Response کسب‌وکار
- درخواست غیر GET، Range، Authorization، Cross-Origin و Responseهای `no-store`

در نتیجه دادهٔ کسب‌وکار پس از Refresh یا بستن مرورگر از Cache Service Worker بازیابی نمی‌شود. همهٔ Fetchهای API و رسانهٔ حساس نیز با `cache: 'no-store'` اجرا می‌شوند تا Cache HTTP مرورگر هم درگیر نشود.

## Session و Ticket

- Service Session موک در یک Map ماژولی و فقط برای عمر همان Page Runtime نگهداری می‌شود.
- جابه‌جایی بین مینی‌آپ‌ها Session همان سرویس را حفظ می‌کند، اما Refresh صفحه اتصال مجدد می‌خواهد.
- Session هر سرویس با کلید مستقل ذخیره می‌شود و خروج یک سرویس سرویس دیگر را تحت تأثیر قرار نمی‌دهد.
- Connection Ticket در State حافظه‌ای Hub Connection نگه داشته می‌شود و در Browser Storage نوشته نمی‌شود.
- Project Token Hub وارد PWA، Browser Storage یا Cache نمی‌شود.

## تنظیم API

در صورت آماده‌بودن Backend، آدرس Planet را در Environment تعیین کنید:

```bash
VITE_PLANET_API_URL=https://planet.example.test
```

در Development یا Build با `VITE_DEMO_MODE=true`، Adapterهای Mock استفاده می‌شوند. Production بدون این Flag یا Auth Adapter واقعی Fail-Closed است و صفحهٔ «Production پیکربندی نشده» را نشان می‌دهد. با تنظیم URL، PWA برای Hub از Socket.IO Transport و Ticket Adapter واقعی استفاده می‌کند:

- `POST /api/v1/chat/connection-ticket` با Bearer Token سرویس پیام‌رسان و `cache: 'no-store'`
- اعتبارسنجی HTTPS برای Planet و WSS برای Hub؛ HTTP/WS فقط در توسعهٔ localhost
- کنترل عمر کوتاه Ticket، تطبیق Project/Operator/Support Level و Sources مجاز
- رد Project Token و Ticket متعلق به نشست دیگر

پشتیبانی واقعی Ticket در Hub همچنان وابسته به Blocker Backend `BLK-02` است؛ در MVP حالت Mock Fallback حفظ شده است.

## اجرا و تست

```bash
npm run dev --workspace @superapp/pwa
npm run test --workspace @superapp/pwa
npm run build --workspace @superapp/pwa

# Build نمایشی با Mock صریح
VITE_DEMO_MODE=true npm run build:pwa
```

تست‌های این استپ شامل Manifest و آیکن‌ها، Registration تولیدی، تزریق Assetهای Build، سیاست Cache Service Worker، عدم ذخیرهٔ Ticket/Session، Banner آفلاین، ناوبری سه‌مقصدی و قرارداد Breakpointهای Responsive هستند.

برای Verify واقعی با Chrome Headless، ابتدا Build و Preview را اجرا کنید:

```bash
npm run build:pwa
npm run preview --workspace @superapp/pwa -- --port 4173 --host 127.0.0.1
node apps/pwa/scripts/verify-pwa.mjs http://127.0.0.1:4173/
```

این Verify نصب‌پذیری، Service Worker، Cache Entryها، Viewportهای Desktop/Tablet/Mobile، نبود Overflow افقی، نبود Auth Persistent و Load شدن Shell پس از Reload آفلاین را بررسی می‌کند. مسیر Chrome در صورت نیاز با `CHROME_PATH` قابل تنظیم است.
