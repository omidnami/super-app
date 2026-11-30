import { useState } from 'react'
import { createConversationCacheScope } from '@superapp/conversation-inbox'
import { useServiceSession } from '@superapp/ui'
import { AccountingScreen, ShopScreen, Tabs } from '@superapp/ui/web'
import { accountingApi } from '../accounting/api'
import { shopApi } from '../shop/api'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

export function AccountShop() {
  const { session } = useServiceSession()
  const [section, setSection] = useState<'shop' | 'accounting'>('shop')
  const isOnline = useOnlineStatus()

  if (!session) return null
  const scope = createConversationCacheScope(session.context.operatorId, session.context.projectId)
  return (
    <>
      <Tabs
        items={[
          { value: 'shop', label: 'فروشگاه' },
          { value: 'accounting', label: 'حسابداری' },
        ]}
        value={section}
        onChange={setSection}
      />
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
