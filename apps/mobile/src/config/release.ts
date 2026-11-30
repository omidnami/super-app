export type MobileReleaseMode = 'demo' | 'blocked'

export function resolveMobileReleaseMode(
  isDevelopment: boolean,
  demoModeFlag: string | undefined,
): MobileReleaseMode {
  return isDevelopment || demoModeFlag === 'true' ? 'demo' : 'blocked'
}

export const mobileReleaseMode = resolveMobileReleaseMode(
  typeof __DEV__ !== 'undefined' && __DEV__,
  process.env.EXPO_PUBLIC_DEMO_MODE,
)
