export type PwaReleaseMode = 'demo' | 'blocked'

export function resolvePwaReleaseMode(
  isDevelopment: boolean,
  demoModeFlag: string | undefined,
): PwaReleaseMode {
  return isDevelopment || demoModeFlag === 'true' ? 'demo' : 'blocked'
}

export const pwaReleaseMode = resolvePwaReleaseMode(
  import.meta.env.DEV,
  import.meta.env.VITE_DEMO_MODE,
)
