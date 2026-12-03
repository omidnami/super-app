import { useState } from 'react'
import { View } from 'react-native'

import { Text } from '@superapp/ui/native'
import { useTheme } from '@superapp/theme'
import { useServiceSession } from '@superapp/ui'
import { Button } from '@superapp/ui/native'

export interface ServiceLogoutButtonProps {
  label?: string
  disabled?: boolean
}

export function ServiceLogoutButton({
  label = 'خروج از سرویس',
  disabled = false,
}: ServiceLogoutButtonProps) {
  const { tokens } = useTheme()
  const { disconnect, session, error } = useServiceSession()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const canRetry = Boolean(error?.retryable)
  const canLogout = Boolean(session) || canRetry
  const buttonLabel = canRetry ? 'تلاش دوباره برای خروج از سرویس' : label
  const errorMessage = actionError ?? error?.message ?? null

  const handleLogout = async () => {
    if (disabled || isLoggingOut || !canLogout) return
    setIsLoggingOut(true)
    setActionError(null)
    try {
      await disconnect()
    } catch {
      setActionError('خروج از سرویس انجام نشد. دوباره تلاش کنید.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <Button
        label={buttonLabel}
        accessibilityLabel={buttonLabel}
        variant="secondary"
        loading={isLoggingOut}
        disabled={disabled || !canLogout}
        onPress={() => void handleLogout()}
      />
      {errorMessage ? (
        <Text
          accessibilityRole="alert"
          style={{ ...tokens.typography.caption, color: tokens.color.danger }}
        >
          {errorMessage}
        </Text>
      ) : null}
    </View>
  )
}
