import { useEffect, useRef, useState } from 'react'
import { createMockAuthAdapter } from '@superapp/auth'
import { ServiceAuthBoundary, ServiceSessionProvider } from '@superapp/ui'
import { AppShell, Card } from '@superapp/ui/web'
import { pwaAuthStorage } from './auth/storage'
import { AuthDemo } from './components/AuthDemo'
import { MessagingHub } from './components/HubDemo'
import { AccountShop } from './components/ShopDemo'
import { AppThemeProvider } from './theme/AppThemeProvider'
import { ThemeGallery } from './components/ThemeGallery'
import { UiKitGallery } from './components/UiKitGallery'
import { PwaOfflineBanner } from './components/PwaOfflineBanner'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { ReleaseModeNotice } from './components/ReleaseModeNotice'
import { ServiceLogoutButton } from './components/ServiceLogoutButton'
import { pwaReleaseMode } from './config/release'
import { useOnlineStatus } from './hooks/useOnlineStatus'

const authAdapter = createMockAuthAdapter()

const moduleMeta = {
  superapp: { title: 'سوپرآپ', subtitle: 'دسترسی سریع و ابزارهای مشترک' },
  messaging: { title: 'پیام‌رسان', subtitle: 'محیط مستقل پیام‌رسان' },
  account: { title: 'مدیریت حساب', subtitle: 'محیط مستقل مدیریت حساب' },
}

function OnlinePwaOverview() {
  return (
    <Card>
      <h2>PWA آنلاین</h2>
      <p>
        گفتگو، فروشگاه و حسابداری فقط هنگام اتصال خوانده می‌شوند و دادهٔ کسب‌وکار در مرورگر Cache
        نمی‌شود. CRM شخصی و آفلاین در اپ موبایل باقی می‌ماند.
      </p>
    </Card>
  )
}

export default function App() {
  const [activeModule, setActiveModule] = useState<keyof typeof moduleMeta>('superapp')
  const [galleryTab, setGalleryTab] = useState('ui')
  const isOnline = useOnlineStatus()
  const meta = moduleMeta[activeModule]
  const previousModule = useRef(activeModule)
  const mainContentRef = useRef<HTMLElement>(null)
  const themeContentRef = useRef<HTMLDivElement>(null)
  const isThemeGallery = activeModule === 'superapp' && galleryTab === 'theme'

  useEffect(() => {
    document.title = activeModule === 'superapp' ? 'سوپرآپ' : `${meta.title} | سوپرآپ`
    if (previousModule.current === activeModule) return
    previousModule.current = activeModule
    const content = isThemeGallery ? themeContentRef.current : mainContentRef.current
    content?.focus()
  }, [activeModule, isThemeGallery, meta.title])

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
        <OnlinePwaOverview />
        <div className="pwa-view-switcher" role="group" aria-label="نمای گالری">
          {[
            { value: 'ui', label: 'UI Kit' },
            { value: 'theme', label: 'Theme' },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={galleryTab === item.value}
              onClick={() => setGalleryTab(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {galleryTab === 'ui' ? <UiKitGallery /> : <ThemeGallery />}
      </AppErrorBoundary>
    ) : (
      <ServiceSessionProvider
        key={activeModule}
        service={activeModule}
        storage={pwaAuthStorage}
        adapter={authAdapter}
      >
        <ServiceAuthBoundary fallback={<AuthDemo />}>
          <ServiceLogoutButton />
          <AppErrorBoundary resetKey={activeModule}>
            {activeModule === 'messaging' ? <MessagingHub /> : <AccountShop />}
          </AppErrorBoundary>
        </ServiceAuthBoundary>
      </ServiceSessionProvider>
    )

  const focusRouteContent = () => {
    const content = isThemeGallery ? themeContentRef.current : mainContentRef.current
    content?.focus()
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
        {isThemeGallery ? (
          <div
            ref={themeContentRef}
            id="main-content"
            className="pwa-route-content"
            role="region"
            aria-label={meta.title}
            tabIndex={-1}
          >
            {routeContent}
          </div>
        ) : (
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
        )}
      </AppShell>
    </AppThemeProvider>
  )
}
