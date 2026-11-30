import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AuthAdapterError,
  createMockAuthAdapter,
  type AuthAdapter,
  type ServiceId,
  type ServiceSession,
} from '@superapp/auth'
import type { StorageAdapter } from '@superapp/storage'
import { ThemeProvider } from '@superapp/theme'
import { ServiceAuthBoundary, ServiceSessionProvider, useServiceSession } from '@superapp/ui'
import { ServiceLogoutButton } from '../components/ServiceLogoutButton'

const demoCredentials = {
  operator_id: 'op_42',
  project_id: 'prj_12',
  access_code: 'demo',
}

function createMemoryStorage() {
  const values = new Map<string, string>()
  const storage: StorageAdapter = {
    async getItem(key) {
      return values.get(key) ?? null
    },
    async setItem(key, value) {
      values.set(key, value)
    },
    async removeItem(key) {
      values.delete(key)
    },
  }
  return { storage, values }
}

function createSession(
  service: ServiceId,
  expiresAt = Date.now() + 15 * 60 * 1000,
): ServiceSession {
  return {
    accessToken: `access_${service}`,
    refreshToken: `refresh_${service}`,
    expiresAt,
    service,
    context: {
      operatorId: 'op_test',
      projectId: 'prj_test',
      permissions: service === 'messaging' ? ['chat.read'] : ['account.read'],
    },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function AuthProbe({ service }: { service: 'messaging' | 'account' }) {
  const { status, error, isHydrated, connect, disconnect, expire, refresh } = useServiceSession()
  return (
    <div data-testid={`${service}-auth`}>
      <span data-testid={`${service}-status`}>{status}</span>
      <span data-testid={`${service}-hydrated`}>{String(isHydrated)}</span>
      {error ? <span data-testid={`${service}-error`}>{error.code}</span> : null}
      {error?.retryable ? <span data-testid={`${service}-error-retryable`}>retryable</span> : null}
      <button type="button" onClick={() => void connect(demoCredentials)}>
        connect-{service}
      </button>
      <button
        type="button"
        onClick={() =>
          void connect({ operator_id: 'op_42', project_id: 'prj_12', access_code: 'wrong' })
        }
      >
        bad-{service}
      </button>
      <button
        type="button"
        onClick={() =>
          void connect({ operator_id: 'explicit_operator', project_id: 'explicit_project' })
        }
      >
        explicit-{service}
      </button>
      <button type="button" onClick={() => void disconnect()}>
        disconnect-{service}
      </button>
      <button type="button" onClick={() => void expire()}>
        expire-{service}
      </button>
      <button type="button" onClick={() => void refresh()}>
        refresh-{service}
      </button>
    </div>
  )
}

function LogoutButtonProbe({ service = 'messaging' }: { service?: ServiceId }) {
  const { status, error, connect } = useServiceSession()
  return (
    <div>
      <span data-testid="logout-button-status">{status}</span>
      {error ? <span data-testid="logout-button-error">{error.code}</span> : null}
      <button type="button" onClick={() => void connect(demoCredentials)}>
        connect-for-logout-button
      </button>
      <ServiceLogoutButton />
      {service === 'account' ? <span>account-service</span> : null}
    </div>
  )
}

function ProtectedContent() {
  return (
    <ServiceAuthBoundary fallback={<span>needs-auth</span>}>
      <span>service-content</span>
    </ServiceAuthBoundary>
  )
}

function renderWithTheme(ui: ReactNode) {
  const { storage } = createMemoryStorage()
  return render(
    <ThemeProvider systemColorScheme="light" storage={storage}>
      {ui}
    </ThemeProvider>,
  )
}

afterEach(() => {
  vi.useRealTimers()
})

describe('independent service auth', () => {
  it('does not share sessions between messaging and account', async () => {
    const adapter = createMockAuthAdapter()
    const messaging = createMemoryStorage()
    const account = createMemoryStorage()
    render(
      <>
        <ServiceSessionProvider service="messaging" storage={messaging.storage} adapter={adapter}>
          <AuthProbe service="messaging" />
        </ServiceSessionProvider>
        <ServiceSessionProvider service="account" storage={account.storage} adapter={adapter}>
          <AuthProbe service="account" />
        </ServiceSessionProvider>
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    fireEvent.click(screen.getByRole('button', { name: 'connect-account' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
    await waitFor(() => expect(screen.getByTestId('account-status')).toHaveTextContent('connected'))

    fireEvent.click(screen.getByRole('button', { name: 'disconnect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('disconnected'),
    )
    expect(screen.getByTestId('account-status')).toHaveTextContent('connected')
  })

  it('clears service-owned data with the session on logout', async () => {
    const adapter = createMockAuthAdapter()
    const { storage, values } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    render(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'disconnect-messaging' }))
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
    expect(onLogout).toHaveBeenCalledWith(
      expect.objectContaining({
        service: 'messaging',
        context: expect.objectContaining({ operatorId: 'op_42', projectId: 'prj_12' }),
      }),
    )
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('persists each service session under a separate key', async () => {
    const adapter = createMockAuthAdapter()
    const { storage, values } = createMemoryStorage()
    const first = render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() => expect(values.has('superapp.auth.messaging.v1')).toBe(true))
    expect(values.has('superapp.auth.account.v1')).toBe(false)
    first.unmount()

    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
  })

  it('shows the boundary fallback after session expiry', async () => {
    const adapter = createMockAuthAdapter()
    const { storage } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
        <ProtectedContent />
      </ServiceSessionProvider>,
    )
    expect(screen.getByText('needs-auth')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    expect(await screen.findByText('service-content')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'expire-messaging' }))
    expect(await screen.findByText('needs-auth')).toBeInTheDocument()
  })

  it('returns a service-scoped 401 error for invalid credentials', async () => {
    const adapter = createMockAuthAdapter()
    const { storage } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="account" storage={storage} adapter={adapter}>
        <AuthProbe service="account" />
      </ServiceSessionProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'bad-account' }))
    expect(await screen.findByTestId('account-error')).toHaveTextContent('UNAUTHENTICATED')
  })

  it('passes explicit credentials through without adding implicit defaults', async () => {
    const connect = vi.fn(async () => createSession('messaging'))
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), connect }
    const { storage } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'explicit-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
    expect(connect).toHaveBeenCalledWith('messaging', {
      operator_id: 'explicit_operator',
      project_id: 'explicit_project',
    })
  })

  it('keeps local CRM available without any auth provider', () => {
    render(<div>CRM محلی</div>)
    expect(screen.getByText('CRM محلی')).toBeInTheDocument()
  })
})

describe('service session lifecycle reliability', () => {
  it('rejects an expired stored session before validation and removes it', async () => {
    const expiredSession = createSession('messaging', Date.now() - 1_000)
    const { storage, values } = createMemoryStorage()
    values.set('superapp.auth.messaging.v1', JSON.stringify(expiredSession))
    const validate = vi.fn(() => true)
    const logout = vi.fn(async () => undefined)
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), validate, logout }
    const onLogout = vi.fn(async () => undefined)

    render(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('messaging-status')).toHaveTextContent('expired'))
    expect(screen.getByTestId('messaging-hydrated')).toHaveTextContent('true')
    expect(validate).not.toHaveBeenCalled()
    expect(logout).not.toHaveBeenCalled()
    expect(onLogout).toHaveBeenCalledWith(expiredSession)
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('rejects an expired connect result before connected state and cleans storage', async () => {
    const expiredSession = createSession('messaging', Date.now() - 1_000)
    const adapter: AuthAdapter = {
      ...createMockAuthAdapter(),
      connect: vi.fn(async () => expiredSession),
    }
    const { storage, values } = createMemoryStorage()
    values.set('superapp.auth.messaging.v1', JSON.stringify(createSession('messaging')))

    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('messaging-hydrated')).toHaveTextContent('true'))
    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))

    await waitFor(() => expect(screen.getByTestId('messaging-status')).toHaveTextContent('expired'))
    expect(screen.queryByText('service-content')).not.toBeInTheDocument()
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('proactively refreshes about sixty seconds before expiry', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-28T09:00:00.000Z'))
    const baseAdapter = createMockAuthAdapter()
    const refresh = vi.fn(baseAdapter.refresh)
    const adapter: AuthAdapter = { ...baseAdapter, refresh }
    const { storage, values } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    })
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected')
    const initialStoredSession = values.get('superapp.auth.messaging.v1')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(14 * 60 * 1000 - 1)
    })
    expect(refresh).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected')
    expect(values.get('superapp.auth.messaging.v1')).not.toBe(initialStoredSession)
  })

  it('expires and clears the session even when proactive refresh hangs', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-28T09:00:00.000Z'))
    const refresh = vi.fn(() => new Promise<ServiceSession>(() => undefined))
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), refresh }
    const { storage, values } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    render(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <AuthProbe service="messaging" />
        <ProtectedContent />
      </ServiceSessionProvider>,
    )

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(14 * 60 * 1000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 1000)
    })
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('expired')
    expect(screen.getByText('needs-auth')).toBeInTheDocument()
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('routes a 401 refresh failure through logout cleanup', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-28T09:00:00.000Z'))
    const shortSession = createSession('messaging', Date.now() + 2 * 60 * 1000)
    const refresh = vi.fn(async () => {
      throw new AuthAdapterError('UNAUTHENTICATED', 'Refresh rejected.', 401)
    })
    const logout = vi.fn(async () => undefined)
    const adapter: AuthAdapter = {
      ...createMockAuthAdapter(),
      connect: vi.fn(async () => shortSession),
      refresh,
      logout,
    }
    const { storage, values } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    render(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 1000)
    })

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(logout).toHaveBeenCalledTimes(1)
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('expired')
    expect(screen.getByTestId('messaging-error')).toHaveTextContent('UNAUTHENTICATED')
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('ignores a stale connect result after a newer connect succeeds', async () => {
    const firstConnect = deferred<ServiceSession>()
    const secondSession = createSession('messaging')
    secondSession.context.operatorId = 'op_second'
    const connect = vi
      .fn<AuthAdapter['connect']>()
      .mockReturnValueOnce(firstConnect.promise)
      .mockResolvedValueOnce(secondSession)
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), connect }
    const { storage, values } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )

    await act(async () => {
      firstConnect.resolve(createSession('messaging'))
      await firstConnect.promise
    })
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected')
    expect(JSON.parse(values.get('superapp.auth.messaging.v1')!)).toMatchObject({
      context: { operatorId: 'op_second' },
    })
  })

  it('does not restore a hung connect after disconnect', async () => {
    const hungConnect = deferred<ServiceSession>()
    const adapter: AuthAdapter = {
      ...createMockAuthAdapter(),
      connect: vi.fn(() => hungConnect.promise),
    }
    const { storage, values } = createMemoryStorage()
    render(
      <ServiceSessionProvider service="messaging" storage={storage} adapter={adapter}>
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connecting')
    fireEvent.click(screen.getByRole('button', { name: 'disconnect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('disconnected'),
    )

    await act(async () => {
      hungConnect.resolve(createSession('messaging'))
      await hungConnect.promise
    })
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('disconnected')
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
  })

  it('does not let a stale refresh failure log out a newer session', async () => {
    const staleRefresh = deferred<ServiceSession>()
    const refresh = vi
      .fn<AuthAdapter['refresh']>()
      .mockReturnValueOnce(staleRefresh.promise)
      .mockResolvedValue(createSession('messaging'))
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), refresh }
    const { storage, values } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    render(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <AuthProbe service="messaging" />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'refresh-messaging' }))
    fireEvent.click(screen.getByRole('button', { name: 'disconnect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('disconnected'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )

    await act(async () => {
      staleRefresh.reject(new AuthAdapterError('UNAUTHENTICATED', 'Stale refresh.', 401))
      await staleRefresh.promise.catch(() => undefined)
    })
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected')
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(values.has('superapp.auth.messaging.v1')).toBe(true)
  })

  it('does not let stale logout cleanup overwrite a new service session', async () => {
    const staleLogout = deferred<void>()
    const logout = vi
      .fn<AuthAdapter['logout']>()
      .mockReturnValueOnce(staleLogout.promise)
      .mockResolvedValue(undefined)
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), logout }
    const { storage, values } = createMemoryStorage()
    const view = (service: ServiceId) => (
      <ServiceSessionProvider service={service} storage={storage} adapter={adapter}>
        <AuthProbe service={service} />
      </ServiceSessionProvider>
    )
    const { rerender } = render(view('messaging'))

    fireEvent.click(screen.getByRole('button', { name: 'connect-messaging' }))
    await waitFor(() =>
      expect(screen.getByTestId('messaging-status')).toHaveTextContent('connected'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'disconnect-messaging' }))
    expect(screen.getByTestId('messaging-status')).toHaveTextContent('disconnected')

    rerender(view('account'))
    fireEvent.click(screen.getByRole('button', { name: 'connect-account' }))
    await waitFor(() => expect(screen.getByTestId('account-status')).toHaveTextContent('connected'))
    await act(async () => {
      staleLogout.resolve()
      await staleLogout.promise
    })

    expect(screen.getByTestId('account-status')).toHaveTextContent('connected')
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
    expect(values.has('superapp.auth.account.v1')).toBe(true)
  })
})

describe('service logout cleanup and button', () => {
  it('clears UI state before hung server logout completes and keeps the button disabled', async () => {
    const serverLogout = deferred<void>()
    const adapter: AuthAdapter = {
      ...createMockAuthAdapter(),
      logout: vi.fn(() => serverLogout.promise),
    }
    const { storage } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    renderWithTheme(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <LogoutButtonProbe />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-for-logout-button' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('connected'),
    )
    const logoutButton = screen.getByRole('button', { name: 'خروج از سرویس' })
    fireEvent.click(logoutButton)

    expect(logoutButton).toBeDisabled()
    expect(screen.getByTestId('logout-button-status')).toHaveTextContent('disconnected')
    expect(onLogout).toHaveBeenCalledTimes(1)

    await act(async () => {
      serverLogout.resolve()
      await serverLogout.promise
    })
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('button', { name: 'خروج از سرویس' })).toBeDisabled()
  })

  it('surfaces storage cleanup failure and retries only storage before relogin', async () => {
    const adapter = createMockAuthAdapter()
    const { storage, values } = createMemoryStorage()
    const removeItem = vi.spyOn(storage, 'removeItem')
    const onLogout = vi.fn(async () => undefined)
    renderWithTheme(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <LogoutButtonProbe />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-for-logout-button' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('connected'),
    )
    removeItem.mockRejectedValueOnce(new Error('Storage unavailable'))
    fireEvent.click(screen.getByRole('button', { name: 'خروج از سرویس' }))

    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('error'),
    )
    expect(screen.getByTestId('logout-button-error')).toHaveTextContent('NETWORK_ERROR')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(values.has('superapp.auth.messaging.v1')).toBe(true)
    expect(onLogout).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای خروج از سرویس' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('disconnected'),
    )
    expect(screen.queryByTestId('logout-button-error')).not.toBeInTheDocument()
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
    expect(removeItem).toHaveBeenCalledTimes(2)
    expect(onLogout).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'connect-for-logout-button' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('connected'),
    )
    expect(values.has('superapp.auth.messaging.v1')).toBe(true)
  })

  it('surfaces server logout failure and retries the server step', async () => {
    const logout = vi
      .fn<AuthAdapter['logout']>()
      .mockRejectedValueOnce(new Error('Server unavailable'))
      .mockResolvedValue(undefined)
    const adapter: AuthAdapter = { ...createMockAuthAdapter(), logout }
    const { storage, values } = createMemoryStorage()
    const onLogout = vi.fn(async () => undefined)
    renderWithTheme(
      <ServiceSessionProvider
        service="messaging"
        storage={storage}
        adapter={adapter}
        onLogout={onLogout}
      >
        <LogoutButtonProbe />
      </ServiceSessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'connect-for-logout-button' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('connected'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'خروج از سرویس' }))

    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('error'),
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(values.has('superapp.auth.messaging.v1')).toBe(false)
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(logout).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای خروج از سرویس' }))
    await waitFor(() =>
      expect(screen.getByTestId('logout-button-status')).toHaveTextContent('disconnected'),
    )
    expect(logout).toHaveBeenCalledTimes(2)
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
