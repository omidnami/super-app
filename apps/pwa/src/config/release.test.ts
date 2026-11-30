import { describe, expect, it } from 'vitest'
import { resolvePwaReleaseMode } from './release'

describe('PWA release mode', () => {
  it('allows mocks in development and in an explicitly labelled demo build', () => {
    expect(resolvePwaReleaseMode(true, undefined)).toBe('demo')
    expect(resolvePwaReleaseMode(false, 'true')).toBe('demo')
  })

  it('fails closed in production without an explicit demo flag', () => {
    expect(resolvePwaReleaseMode(false, undefined)).toBe('blocked')
    expect(resolvePwaReleaseMode(false, 'false')).toBe('blocked')
    expect(resolvePwaReleaseMode(false, 'TRUE')).toBe('blocked')
  })
})
