import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { UseCrmResult } from '@superapp/crm'

export function useCrmAutoLock(crm: Pick<UseCrmResult, 'lock'>) {
  const { lock } = crm
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') lock()
    })
    return () => subscription.remove()
  }, [lock])
}
