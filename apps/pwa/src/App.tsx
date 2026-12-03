import { useEffect, useRef, useState } from 'react'
import { createMockAuthAdapter } from '@superapp/auth'
import { useAdminNotifications } from '@superapp/notification-inbox'
import { ServiceAuthBoundary, ServiceSessionProvider } from '@superapp/ui'
import { AppShell, DashboardHome } from '@superapp/ui/web'
import { pwaAuthStorage } from './auth/storage'
import { AuthDemo } from './components/AuthDemo'
import { MessagingHub } from './components/HubDemo'
import { AccountShop } from './components/ShopDemo'
import { AppThemeProvider } from './theme/AppThemeProvider'
import { PwaOfflineBanner } from './components/PwaOfflineBanner'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { ReleaseModeNotice } from './components/ReleaseModeNotice'
import { ServiceLogoutButton } from './components/ServiceLogoutButton'
import { pwaReleaseMode } from './config/release'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { notificationApi } from './notifications/api'

const authAdapter = createMockAuthAdapter()

const moduleMeta = {
  superapp: { title: 'سوپرآپ', subtitle: 'دسترسی سریع و ابزارهای مشترک' },
  messaging: { title: 'پیام‌رسان', subtitle: 'محیط مستقل پیام‌رسان' },
  account: { title: 'مدیریت حساب', subtitle: 'محیط مستقل مدیریت حساب' },
}

export default function App() {
  const [activeModule, setActiveModule] = useState<keyof typeof moduleMeta>('superapp')
  const isOnline = useOnlineStatus()
  const meta = moduleMeta[activeModule]
  const previousModule = useRef(activeModule)
  const mainContentRef = useRef<HTMLElement>(null)
  const notifications = useAdminNotifications({
    api: notificationApi,
    enabled: activeModule === 'superapp',
  })

  useEffect(() => {
    document.title = activeModule === 'superapp' ? 'سوپرآپ' : `${meta.title} | سوپرآپ`
    if (previousModule.current === activeModule) return
    previousModule.current = activeModule
    mainContentRef.current?.focus()
  }, [activeModule, meta.title])

  if (pwaReleaseMode === 'blocked') {
    return (
      <AppThemeProvider>
        <ReleaseModeNotice />
      </AppThemeProvider>
    )
  }

  const routeContent =
    activeModule === 'superapp' ? (
      <AppErrorBoundary resetKey="superapp">
        <DashboardHome
          onOpenShop={() => setActiveModule('account')}
          onOpenAccounting={() => setActiveModule('account')}
          onOpenSettings={() => setActiveModule('account')}
          onOpenMessaging={() => setActiveModule('messaging')}
          onOpenCrm={() => undefined}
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
      </AppErrorBoundary>
    ) : (
      <ServiceSessionProvider
        key={activeModule}
        service={activeModule}
        storage={pwaAuthStorage}
        adapter={authAdapter}
      >
        <ServiceAuthBoundary fallback={<AuthDemo />}>
          <AppErrorBoundary resetKey={activeModule}>
            {activeModule === 'messaging' ? (
              <MessagingHub trailing={<ServiceLogoutButton />} />
            ) : (
              <AccountShop trailing={<ServiceLogoutButton />} />
            )}
          </AppErrorBoundary>
        </ServiceAuthBoundary>
      </ServiceSessionProvider>
    )

  const focusRouteContent = () => {
    mainContentRef.current?.focus()
  }

  return (
    <AppThemeProvider>
      <a className="pwa-skip-link" href="#main-content" onClick={focusRouteContent}>
        رفتن به محتوای اصلی
      </a>
      <AppShell
        module={activeModule}
        activeModule={activeModule}
        onModuleChange={setActiveModule}
        title={meta.title}
        subtitle={meta.subtitle}
      >
        <PwaOfflineBanner isOnline={isOnline} />
        <main
          ref={mainContentRef}
          id="main-content"
          className="pwa-route-content"
          aria-label={meta.title}
          tabIndex={-1}
        >
          {activeModule !== 'superapp' ? (
            <h1 className="pwa-visually-hidden">{meta.title}</h1>
          ) : null}
          {routeContent}
        </main>
      </AppShell>
    </AppThemeProvider>
  )
}
