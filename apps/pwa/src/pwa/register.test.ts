import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerPwa } from './register'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('registerPwa', () => {
  it('does not register outside production', async () => {
    const register = vi.fn()
    vi.stubGlobal('navigator', { serviceWorker: { register } })

    await registerPwa({ production: false })

    expect(register).not.toHaveBeenCalled()
  })

  it('does nothing when service workers are unsupported', async () => {
    vi.stubGlobal('navigator', {})

    await expect(registerPwa({ production: true })).resolves.toBeUndefined()
  })

  it('registers the worker at the origin root required by the manifest', async () => {
    const register = vi.fn().mockResolvedValue({})
    vi.stubGlobal('navigator', { serviceWorker: { register } })

    await registerPwa({ production: true })

    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith(new URL('/sw.js', window.location.origin).href)
  })

  it('handles asynchronous registration failures', async () => {
    const register = vi.fn().mockRejectedValue(new Error('worker installation failed'))
    vi.stubGlobal('navigator', { serviceWorker: { register } })

    await expect(registerPwa({ production: true })).resolves.toBeUndefined()
    expect(register).toHaveBeenCalledOnce()
  })
})
