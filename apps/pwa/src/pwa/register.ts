type RegisterPwaOptions = {
  production?: boolean
}

export async function registerPwa({
  production = import.meta.env.PROD,
}: RegisterPwaOptions = {}): Promise<void> {
  if (!production || !('serviceWorker' in navigator)) return

  try {
    await navigator.serviceWorker.register(new URL('/sw.js', window.location.origin).href)
  } catch {
    // PWA support is an enhancement; registration failures must not break the app.
  }
}
