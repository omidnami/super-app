import { Card } from '@superapp/ui/web'

export function ReleaseModeNotice() {
  return (
    <main role="alert" className="release-mode-notice">
      <Card>
        <h1>نسخهٔ Production پیکربندی نشده است</h1>
        <p>
          این Build به Auth Adapter واقعی و API تأییدشده نیاز دارد. برای اجرای نمایشی، Demo را صریحاً
          فعال کنید؛ در غیر این صورت دادهٔ Mock در دسترس نیست.
        </p>
      </Card>
    </main>
  )
}
