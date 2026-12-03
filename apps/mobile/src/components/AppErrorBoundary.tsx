import { Component, Fragment, type ReactNode } from 'react'
import { View } from 'react-native'

import { Text } from '@superapp/ui/native'
import { useTheme } from '@superapp/theme'
import { Button } from '@superapp/ui/native'
import { AppThemeProvider } from '../theme/AppThemeProvider'

interface State {
  hasError: boolean
  generation: number
}

function ErrorContent({ onReset }: { onReset: () => void }) {
  const { tokens } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Text
        accessibilityRole="header"
        style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}
      >
        برنامه با خطا روبه‌رو شد
      </Text>
      <Text
        style={{
          ...tokens.typography.body,
          color: tokens.color.textSecondary,
          textAlign: 'center',
        }}
      >
        داده‌های محلی شما پاک نشده‌اند. دوباره تلاش کنید یا بین بخش‌های سوپرآپ جابه‌جا شوید.
      </Text>
      <Button label="تلاش دوباره" onPress={onReset} />
    </View>
  )
}

export class AppErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  override state: State = { hasError: false, generation: 0 }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  override componentDidUpdate(previousProps: { resetKey?: string }) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState((current) => ({ hasError: false, generation: current.generation + 1 }))
    }
  }

  private reset = () => {
    this.setState((current) => ({ hasError: false, generation: current.generation + 1 }))
  }

  render() {
    return this.state.hasError ? (
      <AppThemeProvider>
        <ErrorContent onReset={this.reset} />
      </AppThemeProvider>
    ) : (
      <Fragment key={this.state.generation}>{this.props.children}</Fragment>
    )
  }
}
