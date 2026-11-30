import { describe, expect, it } from 'vitest'
import {
  BUILD_ASSET_MARKER,
  DEFAULT_CACHE_VERSION,
  injectBuildAssets,
  injectCacheVersion,
} from './precache'

describe('built static-shell precache', () => {
  it('injects unique sorted build assets at the worker marker', () => {
    const source = `const assets = [\n  ${BUILD_ASSET_MARKER}\n]`
    expect(injectBuildAssets(source, ['/assets/z.css', '/assets/a.js', '/assets/a.js'])).toBe(
      `const assets = [\n  "/assets/a.js",\n  "/assets/z.css",\n]`,
    )
  })

  it('ignores invalid or non-asset URLs', () => {
    const source = BUILD_ASSET_MARKER
    expect(
      injectBuildAssets(source, ['/api/messages', 'https://cdn.test/a.js', '/assets/a.js']),
    ).toBe('"/assets/a.js",')
  })

  it('fails the build when the worker marker is missing', () => {
    expect(() => injectBuildAssets('const assets = []', ['/assets/a.js'])).toThrow(
      'marker is missing',
    )
  })

  it('versions the built cache and rejects unsafe versions', () => {
    const source = `const CACHE_VERSION = '${DEFAULT_CACHE_VERSION}'`
    expect(injectCacheVersion(source, 'build-abc123')).toBe("const CACHE_VERSION = 'build-abc123'")
    expect(() => injectCacheVersion(source, '../unsafe')).toThrow('invalid')
    expect(() => injectCacheVersion('const CACHE_VERSION = "other"', 'safe')).toThrow('marker')
  })
})
