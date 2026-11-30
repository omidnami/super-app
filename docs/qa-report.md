# گزارش QA و Hardening سوپرآپ

- استپ: STEP-17
- تاریخ: 2026-11-30
- وضعیت: تکمیل‌شده برای MVP؛ Production تا رفع Blockerهای Backend و Residualهای امنیتی NO-GO است.
- دامنه: موبایل Expo، PWA، Packageهای مشترک و Bundleهای Build
- مراجع فقط‌خواندایی: `planet/` و `support-hub/` بررسی یا تغییر نمی‌شوند.

## حکم Release

**نسخهٔ فعلی یک MVP/Demo است و برای Production بدون Backend واقعی NO-GO است.** Auth و API موک صریحاً فقط در Development یا Build با Flag رسمی Demo در دسترس هستند. مسیر Production بدون این Flag Fail-Closed است. Blockerهای Backend موجود، به‌ویژه Ticket واقعی Hub، Ingest کامل Planet، مجوز سطح‌بندی‌شده و Proxy امن رسانه، باقی می‌مانند.

## روش

- Scan Secret/Token، لاگ حساس، دسترسی‌ها، ذخیره‌سازی و Cache
- ممیزی دسترس‌پذیری Native/Web، RTL، کنتراست، Focus، Text Scaling و Screen Reader
- ممیزی لیست‌های بلند، SQLite، رسانه، Startup، Listener/Timer و خطاهای شبکه/ذخیره‌سازی
- اجرای Test Suite، Lint، TypeScript، Format و Build هر دو اپ
- Verify واقعی PWA با Chrome Headless در Desktop/Tablet/Mobile و حالت آفلاین

## یافته‌های امنیتی

| اولویت | یافته | اقدام |
|---|---|---|
| Critical | Entry Pointهای Production بدون جداکنندهٔ Demo به Mock Auth/API می‌رفتند | Release Guard و Flag صریح Demo؛ Production بدون Flag مسدود می‌شود |
| High | Access/Refresh Token موبایل در AsyncStorage ذخیره می‌شد | انتقال به SecureStore با `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` و Migration یک‌بارهٔ Legacy |
| High | خروج و انقضای Session در UI قابل‌دسترس نبود و Timer نداشت | دکمهٔ خروج در Shell متصل، Expiry/Proactive Refresh و Cleanup یکپارچه با Retry |
| High | Ticket/Connect می‌توانست بعد از Logout یا تعویض Session دیرگرا بماند | Abort/Generation، Socket محلی per-connect، Deduplicate reconnect و Backoff با Jitter |
| Medium | درخواست‌های Planet Deadline و Retry محدود نداشتند | Deadline ۳۰ ثانیه‌ای، Retry فقط GET، `Retry-After`، Abort و URL Validation |
| Medium | Crash رندر می‌توانست کل اپ را سفید کند | Error Boundary ریشه و ماژول با Retry/Reset و بدون نمایش خطای حساس |
| Medium | KDF Import می‌توانست تا ۱۰ میلیون تکرار بخواهد | سقف پذیرش ۱ میلیون تکرار؛ Backup پیش از خواندن Size Check و پاک‌سازی Copy موقت |
| Medium | CRM فقط با Lock دستی قفل می‌شد | Auto-lock هنگام Background/Inactive |
| Low | مجوز پیش‌فرض عملیات گفتگو Fail-open بود | نبودن `operatorLevel` به Deny تغییر کرد؛ Composer/File/Voice/Send فقط با `chat.write` فعال می‌شوند و با حذف مجوز Upload نیمه‌کاره پاک می‌شود |
| Low | پیام آزمایشی Hub به User/Robot ثابت ارسال می‌شد | Action حذف شد؛ ارسال فقط از گفتگوی انتخاب‌شده انجام می‌شود |

### رفع‌های تکمیل‌شده

- Release Guard، SecureStore، Logout/Expiry/Refresh، Hub Cancellation/Backoff و API Deadline/Retry.
- Error Boundary ریشه/ماژول، Malformed Message Validation، URL Validation و HTTP `no-store`.
- Indexهای Migration 5، فیلتر/صفحه‌بندی پیش از Decrypt، Shared Mobile DB و Cache Scope Recovery.
- PWA Cache نسخه‌دار بر پایهٔ Hash Build، حذف Cache قدیمی و پاک‌سازی Cache ناقص در Quota Error.
- Focus Trap دیالوگ‌ها، Form Error Association، Card/List Semantics، Chat Attachment Semantics، Contrast Tokenها، Live Regionها و Large Text.
- `chat.write` اکنون برای Composer، فایل، Voice و Send اجباری است؛ کاربر Read-only فقط تاریخچه را می‌بیند.
- CRM Auto-lock در Background، PIN Attempt Throttling و سقف Work Factor ورودی Backup.

### کنترل‌های تمیز

- Secret واقعی، Project Token، Source Token یا Token در URL پیدا نشد.
- لاگ/تحلیل محتوای پیام، سند مالی، CRM، PIN یا Token پیدا نشد.
- Queryهای SQLite Parameterized و Owner-scoped هستند.
- Cache حساب‌ها AES-256-GCM و Backup CRM با AES-256-GCM/PBKDF2 ساختار امن دارند.
- PWA فقط Theme Preference را در LocalStorage و Static Shell را در CacheStorage نگه می‌دارد.

## یافته‌های دسترس‌پذیری

- کنتراست Tertiary Text، Border کنترل، Primary روی Surface Muted و Label Navigation با AA سنجیده و اصلاح می‌شود.
- Focus Trap/Escape/Restore/Inert برای دیالوگ وب و Semantics مستقل کنترل‌ها برای Modal Native اصلاح می‌شود.
- فرم‌ها Error/Hint Association، Select Value/Expanded و Busy State دریافت می‌کنند.
- Card/ListItem نباید Status/Amount/Unread را از نام دسترس‌پذیر حذف کنند.
- Chat پیوست نباید Download/Share/Play را در یک Element TalkBack گروه کند.
- Navigation، Main/H1، Skip Link، Focus Route، Live Region و Reduced Motion اصلاح می‌شوند.
- Buttonهای Native با `minHeight` از clipping در Font Scale بالا جلوگیری می‌کنند.

## یافته‌های عملکرد و قابلیت‌اعتماد

- Hub: Race، Timer تکراری، توقف Retry پس از پنج خطا و Request معلق اصلاح می‌شود.
- Planet: Timeout، Retry/idempotency، Malformed Message Page و URL Validation اصلاح می‌شود.
- SQLite: Indexهای هم‌راستا با Sort/Filter، Pagination پیش از Decrypt و Shared Connection موبایل اصلاح می‌شوند.
- PWA: Cache Version berdasarkan Hash Asset، Pruning Cache قدیمی و حذف Partial Cache در Quota Error اصلاح می‌شود.
- Listهای بلند، Budget رسانه، Keyset Pagination و KDF خارج از Main Thread در صورت باقی‌ماندن به‌عنوان Residual Risk ثبت می‌شوند.

## اندازه‌گیری‌های اولیه

| Probe | نتیجه |
|---|---:|
| CRM PBKDF2 با ۲۴۰٬۰۰۰ تکرار | حدود ۸۱۸–۱۰۴۶ms در Node میزبان |
| خواندن ۳۰–۱۰۰ سند از Cache شامل ۲٬۰۰۰ سند رمزنگاری‌شده | حدود ۲۳۶–۲۳۹ms |
| Merge یک پیام با ۱۰٬۰۰۰ پیام | حدود ۵۹٫۹ms |
| Bundle فعلی PWA | حدود ۴۴۳KB JavaScript |
| Export فعلی Android | حدود ۱٫۶MB JavaScript |

این اعداد Benchmark دستگاه نیستند؛ برای Cold Start و Frame Budget به دستگاه/Simulator واقعی نیاز است.

## محدودیت‌های اندازه‌گیری

- Android Emulator و iOS Simulator در این محیط در دسترس نیستند؛ Cold Start و Profile Native باید روی دستگاه/Simulator واقعی تکرار شود.
- Screen Reader واقعی VoiceOver/TalkBack/NVDA در این محیط اجرا نشده است؛ تست‌های Semantics و Verify Chrome جایگزین آن نیستند.
- Bundle Export و Startup منطقی قابل بررسی است، اما زمان Cold Start فیزیکی دستگاه با آن قابل‌اثبات نیست.

## نتیجه تست و Build

- Lint: موفق با `--max-warnings=0`
- TypeScript: موفق در همهٔ Workspaceها
- Test: **۵۹۶ تست موفق** (۱۵ Package + ۴۹۰ PWA + ۹۱ Mobile)
- PWA Build با Demo صریح: موفق؛ JavaScript حدود ۴۶۷KB و CSS حدود ۲۱KB
- Expo Export Android/iOS: موفق؛ Bundle JavaScript هر پلتفرم حدود ۱٫۶MB
- Chrome Verify: Manifest/Service Worker/Icons/Precache/No Sensitive Cache/No Persistent Auth/Responsive/Offline Shell همگی موفق
- Cache Build واقعی: `superapp-static-64c3380db9b9` شامل Entryهای هش‌دار JS/CSS

## Blockerها و Issues باقی‌مانده

- `BLK-02`: Hub واقعی Ticket را نمی‌پذیرد؛ Client پیاده شد اما Backend لازم است.
- `BLK-03` و `BLK-05`: Ingest و Message ID canonical در Planet تأیید نشده است.
- `BLK-04`: مجوز سطح‌بندی‌شده در Hub/Planet تأیید نشده است.
- `BLK-06`: Proxy امن Attachment/Voice در Production آماده نیست.
- `BLK-08`: Retention فروشگاه و تصمیم نهایی محصول/امنیت باقی است.
- `BLK-10`: `npm audit --omit=dev` سه Moderate در زنجیرهٔ Expo Fingerprint/Minimatch دارد؛ High/Critical گزارش نشد. Downgrade اجباری Expo انجام نمی‌شود.
- Residual Production: SQLite و Cache رسانه در سطح فایل کاملاً رمزنگاری نشده‌اند؛ SQLCipher/رمزنگاری Payload و سیاست پاک‌سازی Media باید پیش از Release نهایی شود.
- Residual Production: PBKDF2 CRM همچنان روی Main Thread اجرا می‌شود؛ نیاز به Native/Worker KDF و Device Benchmark دارد.
- Residual Production: Budget/Concurrency رسانه، Keyset Pagination در Insert/Delete هم‌زمان و Virtualization لیست‌های خیلی بلند باید در STEP-18 یا Iteration بعدی سنجیده شوند.
- VoiceOver/TalkBack/NVDA و Cold Start فیزیکی به‌دلیل نبود Simulator/Device در این محیط Verify نشده‌اند.
