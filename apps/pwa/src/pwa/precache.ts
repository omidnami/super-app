export const BUILD_ASSET_MARKER = '// __SUPERAPP_BUILD_ASSETS__'
export const DEFAULT_CACHE_VERSION = 'v1'

export function injectBuildAssets(
  serviceWorkerSource: string,
  assetUrls: readonly string[],
): string {
  if (!serviceWorkerSource.includes(BUILD_ASSET_MARKER)) {
    throw new Error('Service worker build-asset marker is missing.')
  }
  const urls = [...new Set(assetUrls)].filter((url) => /^\/assets\/[^\s'"]+$/.test(url)).sort()
  const entries = urls
    .map((url, index) => `${index === 0 ? '' : '  '}${JSON.stringify(url)},`)
    .join('\n')
  return serviceWorkerSource.replace(BUILD_ASSET_MARKER, entries)
}

export function injectCacheVersion(serviceWorkerSource: string, version: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(version)) throw new Error('PWA cache version is invalid.')
  const declaration = `const CACHE_VERSION = '${DEFAULT_CACHE_VERSION}'`
  if (!serviceWorkerSource.includes(declaration))
    throw new Error('PWA cache version marker is missing.')
  return serviceWorkerSource.replace(declaration, `const CACHE_VERSION = '${version}'`)
}
