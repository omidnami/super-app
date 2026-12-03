import { View } from 'react-native'

import LockKeyhole from 'lucide-react-native/icons/lock-keyhole'
import MessageCircle from 'lucide-react-native/icons/message-circle'
import Store from 'lucide-react-native/icons/store'
import { Text } from '@superapp/ui/native'
import { useTheme } from '@superapp/theme'
import { useServiceSession } from '@superapp/ui'
import { Badge, Button, Card, ModuleAppBar, StatusPill } from '@superapp/ui/native'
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
    <View style={{ flex: 1, gap: tokens.spacing.md }}>
      <ModuleAppBar
        title={`اتصال به ${label}`}
        subtitle="دسترسی مستقل و امن به سرویس"
        icon={<ServiceIcon color={tokens.color.primary} size={20} />}
      />
      <Card>
        <View style={{ gap: tokens.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 46,
                height: 46,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 15,
                backgroundColor: tokens.color.surfaceMuted,
              }}
            >
              <LockKeyhole color={tokens.color.primary} size={22} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
                {status === 'connected' ? 'نشست فعال است' : `ورود به ${label}`}
              </Text>
              <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
                هر سرویس Session جداگانه دارد و مجوزها همان لحظه اعمال می‌شوند.
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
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
          </View>
          {error ? (
            <Text
              accessibilityRole="alert"
              style={{ ...tokens.typography.caption, color: tokens.color.danger }}
            >
              {error.message}
            </Text>
          ) : null}
          {status === 'connected' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
              <Button
                label="شبیه‌سازی انقضای نشست"
                variant="secondary"
                onPress={() => void expire()}
              />
              <ServiceLogoutButton />
            </View>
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
        </View>
      </Card>
    </View>
  )
}
