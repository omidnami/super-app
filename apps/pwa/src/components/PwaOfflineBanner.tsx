import { useTheme } from '@superapp/theme'

export function PwaOfflineBanner({ isOnline }: { isOnline: boolean }) {
  const { tokens } = useTheme()
  return (
    <div
      role="status"
      aria-label="وضعیت اتصال"
      aria-live="polite"
      aria-atomic="true"
      className={isOnline ? 'pwa-connection-status pwa-visually-hidden' : 'pwa-offline-banner'}
      data-online={isOnline}
      style={{
        background: tokens.color.surfaceMuted,
        color: tokens.color.textSecondary,
        borderColor: tokens.color.warning,
        borderRadius: tokens.radius.md,
      }}
    >
      {isOnline
        ? 'اتصال اینترنت برقرار شد.'
        : 'حالت آفلاین: فقط پوستهٔ برنامه در دسترس است؛ دادهٔ گفتگو، فروشگاه و حسابداری در مرورگر ذخیره نمی‌شود.'}
    </div>
  )
}
