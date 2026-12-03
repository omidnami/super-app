import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, useColorScheme, View } from 'react-native'
import { useFonts } from 'expo-font'

import { Text } from '@superapp/ui/native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { getRandomBytes } from 'expo-crypto'
import { createMockAuthAdapter, type ServiceSession } from '@superapp/auth'
import { type CrmRepository, useCrm } from '@superapp/crm'
import { useAdminNotifications } from '@superapp/notification-inbox'
import { useTheme } from '@superapp/theme'
import { ServiceAuthBoundary, ServiceSessionProvider } from '@superapp/ui'
import {
  ActionBar,
  Button,
  Card,
  CrmWorkspace,
  DashboardHome,
  MiniAppShell,
  MobileNavigation,
} from '@superapp/ui/native'
import { mobileAuthStorage } from './src/auth/storage'
import { AuthDemo } from './src/components/AuthDemo'
import { AppErrorBoundary } from './src/components/AppErrorBoundary'
import { clearConversationCacheForSession } from './src/conversations/cache'
import { clearMobileMediaCache } from './src/conversations/media-cache'
import { MessagingHub } from './src/components/HubDemo'
import { AccountShop } from './src/components/ShopDemo'
import { clearAccountingCacheForSession } from './src/accounting/cache'
import { clearShopCacheForSession } from './src/shop/cache'
import { AppThemeProvider } from './src/theme/AppThemeProvider'
import { ReleaseModeNotice } from './src/components/ReleaseModeNotice'
import { ServiceLogoutButton } from './src/components/ServiceLogoutButton'
import { mobileReleaseMode } from './src/config/release'
import { pickCrmBackup, shareCrmBackup } from './src/crm/backup'
import { getLocalCrmRepository, LOCAL_CRM_OWNER_ID, localCrmLock } from './src/crm/runtime'
import { useCrmAutoLock } from './src/crm/useCrmAutoLock'
import { fontAssets } from './src/fonts'
import { notificationApi } from './src/notifications/api'

const authAdapter = createMockAuthAdapter()

async function handleMessagingLogout(session: ServiceSession) {
  try {
    await clearConversationCacheForSession(session)
  } finally {
    await clearMobileMediaCache()
  }
}

async function handleAccountLogout(session: ServiceSession) {
  await Promise.all([clearShopCacheForSession(session), clearAccountingCacheForSession(session)])
}

const moduleMeta = {
  superapp: { title: 'سوپرآپ', subtitle: 'دسترسی سریع و ابزارهای مشترک' },
  messaging: { title: 'پیام‌رسان', subtitle: 'محیط مستقل پیام‌رسان' },
  account: { title: 'مدیریت حساب', subtitle: 'محیط مستقل مدیریت حساب' },
}

function ThemedStatusBar() {
  const { resolvedMode } = useTheme()
  return <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
}

function CrmSession({ repository }: { repository: CrmRepository }) {
  const crm = useCrm({
    repository,
    ownerId: LOCAL_CRM_OWNER_ID,
    lock: localCrmLock,
    randomBytes: getRandomBytes,
  })
  useCrmAutoLock(crm)
  return <CrmWorkspace crm={crm} onShareBackup={shareCrmBackup} onPickBackup={pickCrmBackup} />
}

function CrmLocal() {
  const { tokens } = useTheme()
  const [repository, setRepository] = useState<CrmRepository | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void getLocalCrmRepository()
      .then((nextRepository) => {
        if (active) setRepository(nextRepository)
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'باز کردن ذخیره‌سازی CRM ناموفق بود.')
        }
      })
    return () => {
      active = false
    }
  }, [])

  if (error) {
    return (
      <Card>
        <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
          CRM محلی
        </Text>
        <Text style={{ ...tokens.typography.body, color: tokens.color.danger, marginTop: 8 }}>
          {error}
        </Text>
      </Card>
    )
  }
  if (!repository) {
    return (
      <Card>
        <CrmLoading
          label="در حال باز کردن CRM محلی..."
          color={tokens.color.primary}
          textColor={tokens.color.textSecondary}
        />
      </Card>
    )
  }
  return <CrmSession repository={repository} />
}

function CrmLoading({
  label,
  color,
  textColor,
}: {
  label: string
  color: string
  textColor: string
}) {
  return (
    <>
      <ActivityIndicator color={color} />
      <Text style={{ marginTop: 8, color: textColor }}>{label}</Text>
    </>
  )
}

function AppContent() {
  const [activeModule, setActiveModule] = useState<keyof typeof moduleMeta>('superapp')
  const [showCrm, setShowCrm] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const meta = moduleMeta[activeModule]
  const notifications = useAdminNotifications({
    api: notificationApi,
    enabled: activeModule === 'superapp',
  })

  if (mobileReleaseMode === 'blocked') return <ReleaseModeNotice />

  const goHome = () => {
    setShowCrm(false)
    setActiveModule('superapp')
  }

  return (
    <>
      <AppErrorBoundary resetKey={activeModule}>
        <MiniAppShell
          module={activeModule}
          title={meta.title}
          subtitle={meta.subtitle}
          showHeader={false}
          appBar={
            activeModule === 'superapp' ? (
              <ActionBar
                brandName="سوپرآپ"
                brandTagline="SuperApp"
                profileName="کاربر مهمان"
                profileRole="مدیر سیستم"
                onBrandPress={goHome}
                onProfilePress={() => setActiveModule('account')}
              />
            ) : undefined
          }
        >
          {activeModule === 'superapp' ? (
            <>
              {showCrm ? (
                <>
                  <Button label="بازگشت به خانه" variant="secondary" onPress={goHome} />
                  <CrmLocal />
                </>
              ) : (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
                >
                  <DashboardHome
                    onOpenCrm={() => setShowCrm(true)}
                    onOpenShop={() => setActiveModule('account')}
                    onOpenAccounting={() => setActiveModule('account')}
                    onOpenSettings={() => setActiveModule('account')}
                    onOpenMessaging={() => setActiveModule('messaging')}
                    notifications={{
                      items: notifications.items,
                      status: notifications.status,
                      error: notifications.error,
                      unreadCount: notifications.unreadCount,
                      isRefreshing: notifications.isRefreshing,
                      onRefresh: notifications.refresh,
                      onOpen: (notification) => {
                        void notifications.markRead(notification.id)
                      },
                    }}
                  />
                </ScrollView>
              )}
            </>
          ) : (
            <ServiceSessionProvider
              key={activeModule}
              service={activeModule}
              storage={mobileAuthStorage}
              adapter={authAdapter}
              onLogout={
                activeModule === 'messaging'
                  ? handleMessagingLogout
                  : activeModule === 'account'
                    ? handleAccountLogout
                    : undefined
              }
            >
              <ServiceAuthBoundary fallback={<AuthDemo />}>
                {activeModule === 'messaging' ? (
                  <MessagingHub
                    trailing={<ServiceLogoutButton />}
                    onChatOpenChange={setIsChatOpen}
                  />
                ) : (
                  <AccountShop trailing={<ServiceLogoutButton />} />
                )}
              </ServiceAuthBoundary>
            </ServiceSessionProvider>
          )}
        </MiniAppShell>
      </AppErrorBoundary>
      {activeModule === 'messaging' && isChatOpen ? null : (
        <MobileNavigation
          activeModule={activeModule}
          onModuleChange={(module) => {
            if (module === 'superapp') setShowCrm(false)
            setActiveModule(module)
          }}
        />
      )}
    </>
  )
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontAssets)
  const scheme = useColorScheme()

  if (!fontsLoaded && !fontError) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: scheme === 'dark' ? '#0B1120' : '#F7F8FA',
        }}
      >
        <ActivityIndicator color="#16A866" />
      </View>
    )
  }

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AppThemeProvider>
          <ThemedStatusBar />
          <AppContent />
        </AppThemeProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  )
}
