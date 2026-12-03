import { useState, type ReactNode } from 'react'
import { Calculator, Store } from 'lucide-react'
import { createConversationCacheScope } from '@superapp/conversation-inbox'
import { useServiceSession } from '@superapp/ui'
import { AccountingScreen, Badge, ModuleAppBar, ShopScreen, Tabs } from '@superapp/ui/web'
import { accountingApi } from '../accounting/api'
import { shopApi } from '../shop/api'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

export function AccountShop({ trailing }: { trailing?: ReactNode } = {}) {
  const { session } = useServiceSession()
  const [section, setSection] = useState<'shop' | 'accounting'>('shop')
  const isOnline = useOnlineStatus()

  if (!session) return null
  const scope = createConversationCacheScope(session.context.operatorId, session.context.projectId)
  const SectionIcon = section === 'shop' ? Store : Calculator
  return (
    <>
      <ModuleAppBar
        title={section === 'shop' ? 'فروشگاه' : 'حسابداری'}
        subtitle="مدیریت فروش، سفارش‌ها و پشتیبانی"
        icon={<SectionIcon size={20} />}
        actions={<Badge label="پیش‌نمایش عملیات" tone="neutral" />}
        menu={trailing}
        menuLabel="گزینه‌های مدیریت حساب"
      />
      <div className="module-tabs-bar account-section-tabs">
        <Tabs
          items={[
            { value: 'shop', label: 'فروشگاه' },
            { value: 'accounting', label: 'حسابداری' },
          ]}
          value={section}
          onChange={setSection}
        />
        <span className="module-muted-note">
          فروشگاه در پیش‌نمایش عملیاتی است؛ داده‌های حسابداری فقط‌خواندنی هستند
        </span>
      </div>
      {section === 'shop' ? (
        <ShopScreen
          key={`shop:${scope}`}
          api={shopApi}
          ownerId={scope}
          accessToken={session.accessToken}
          isOnline={isOnline}
          canRead={session.context.permissions.includes('shop.read')}
        />
      ) : (
        <AccountingScreen
          key={`accounting:${scope}`}
          api={accountingApi}
          ownerId={scope}
          accessToken={session.accessToken}
          isOnline={isOnline}
          canRead={session.context.permissions.includes('accounting.read')}
        />
      )}
    </>
  )
}
