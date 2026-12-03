import { View } from 'react-native'

import { Text } from '@superapp/ui/native'
import { useTheme } from '@superapp/theme'
import { Card } from '@superapp/ui/native'

export function ReleaseModeNotice() {
  const { tokens } = useTheme()
  return (
    <View accessibilityRole="alert" style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Card>
        <Text
          accessibilityRole="header"
          style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}
        >
          نسخهٔ Production پیکربندی نشده است
        </Text>
        <Text
          style={{ ...tokens.typography.body, color: tokens.color.textSecondary, marginTop: 12 }}
        >
          این Build به Auth Adapter واقعی و API تأییدشده نیاز دارد. برای اجرای نمایشی، Demo را صریحاً
          فعال کنید؛ در غیر این صورت دادهٔ Mock در دسترس نیست.
        </Text>
      </Card>
    </View>
  )
}
