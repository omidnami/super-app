import { describe, expect, it } from '@jest/globals'
import { resolveMobileReleaseMode } from './release'

describe('mobile release mode', () => {
  it('allows mocks in development and in an explicitly labelled demo build', () => {
    expect(resolveMobileReleaseMode(true, undefined)).toBe('demo')
    expect(resolveMobileReleaseMode(false, 'true')).toBe('demo')
  })

  it('fails closed in production without an explicit demo flag', () => {
    expect(resolveMobileReleaseMode(false, undefined)).toBe('blocked')
    expect(resolveMobileReleaseMode(false, 'false')).toBe('blocked')
  })
})
