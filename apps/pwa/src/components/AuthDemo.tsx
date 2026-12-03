import { LockKeyhole, MessageCircle, Store } from 'lucide-react'
import { useTheme } from '@superapp/theme'
import { useServiceSession } from '@superapp/ui'
import { Badge, Button, Card, ModuleAppBar, ModuleHero, StatusPill } from '@superapp/ui/web'
import { ServiceLogoutButton } from './ServiceLogoutButton'

const demoCredentials = {
  operator_id: 'op_42',
  project_id: 'prj_12',
  access_code: 'demo',
}

const serviceLabels = {
  messaging: 'پیام‌رسان',
  account: 'مدیریت حساب',
}

const statusLabels = {
  disconnected: 'متصل نیست',
  connecting: 'در حال اتصال...',
  connected: 'متصل است',
  expired: 'نشست منقضی شده',
  error: 'خطای اتصال',
}

export function AuthDemo() {
  const { tokens } = useTheme()
  const { service, status, error, connect, expire } = useServiceSession()
  const label = serviceLabels[service]
  const ServiceIcon = service === 'messaging' ? MessageCircle : Store

  const handleConnect = async () => {
    try {
      await connect(demoCredentials)
    } catch {
      // Connection failures are exposed through the provider error state.
    }
  }

  return (
    <section className="module-page auth-page" aria-label={`اتصال به ${label}`}>
      <ModuleAppBar
        title={`اتصال به ${label}`}
        subtitle="دسترسی مستقل و امن به سرویس"
        icon={<ServiceIcon size={20} />}
        mobileOnly
      />
      <ModuleHero
        label="دسترسی مستقل"
        title={status === 'connected' ? `${label} متصل است` : `اتصال به ${label}`}
        description={`ورود امن به ${label} با نشست مستقل؛ خروج از این سرویس روی سرویس دیگر یا CRM محلی تأثیر نمی‌گذارد.`}
        icon={<ServiceIcon />}
        stats={[{ label: 'وضعیت', value: statusLabels[status] }]}
      />
      <Card>
        <div className="auth-card">
          <div className="auth-card-heading">
            <span className="detail-summary-icon">
              <LockKeyhole size={22} />
            </span>
            <div>
              <h2 style={{ color: tokens.color.textPrimary }}>
                {status === 'connected' ? 'نشست فعال است' : `ورود به ${label}`}
              </h2>
              <p style={{ color: tokens.color.textTertiary }}>
                هر سرویس Session جداگانه دارد و مجوزها همان لحظه اعمال می‌شوند.
              </p>
            </div>
          </div>
          <div className="auth-card-status">
            <StatusPill
              label={statusLabels[status]}
              tone={
                status === 'connected'
                  ? 'success'
                  : status === 'error' || status === 'expired'
                    ? 'danger'
                    : 'warning'
              }
            />
            <Badge label={`اتصال مستقل ${label}`} tone="primary" />
          </div>
          {error ? (
            <p className="auth-error" style={{ color: tokens.color.danger }} role="alert">
              {error.message}
            </p>
          ) : null}
          {status === 'connected' ? (
            <div className="gallery-row">
              <Button
                label="شبیه‌سازی انقضای نشست"
                variant="secondary"
                onPress={() => void expire()}
              />
              <ServiceLogoutButton />
            </div>
          ) : (
            <>
              <Button
                label={`اتصال به ${label}`}
                loading={status === 'connecting'}
                onPress={() => void handleConnect()}
              />
              {error?.retryable ? <ServiceLogoutButton /> : null}
            </>
          )}
        </div>
      </Card>
    </section>
  )
}
