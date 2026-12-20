import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from 'firebase/auth'

const mocks = vi.hoisted(() => ({
  onAuthStateChanged: vi.fn<(
    callback: (user: User | null) => void,
    onError?: (error: Error) => void,
  ) => () => void>(),
  login: vi.fn<(...args: unknown[]) => unknown>(),
  register: vi.fn<(...args: unknown[]) => unknown>(),
  logout: vi.fn<(...args: unknown[]) => unknown>(),
  resetPassword: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('../services/auth.service', () => ({ authService: mocks }))

import { useAuthStore } from './auth.store'

describe('auth store observer lifecycle', () => {
  let pinia: ReturnType<typeof createPinia>
  let authCallback: ((user: User | null) => void) | undefined
  let authErrorCallback: ((error: Error) => void) | undefined
  let unsubscribe: () => void

  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
    authCallback = undefined
    authErrorCallback = undefined
    unsubscribe = vi.fn<() => void>()
    vi.clearAllMocks()
    mocks.onAuthStateChanged.mockImplementation((callback, onError) => {
      authCallback = callback
      authErrorCallback = onError
      return unsubscribe
    })
  })

  afterEach(() => disposePinia(pinia))

  it('registers one auth observer across repeated initialization and follows login/logout state changes', async () => {
    const store = useAuthStore()
    const initializeFirst = store.initialize()
    const initializeAgain = store.initialize()

    expect(mocks.onAuthStateChanged).toHaveBeenCalledTimes(1)
    authCallback?.({ uid: 'user-1' } as User)
    await Promise.all([initializeFirst, initializeAgain])
    expect(store.user?.uid).toBe('user-1')

    const secondUser = { uid: 'user-2' } as User
    mocks.login.mockResolvedValue(secondUser)
    await store.login('second@example.test', 'password')
    expect(store.user?.uid).toBe('user-2')

    mocks.logout.mockResolvedValue(undefined)
    await store.logout()
    expect(store.user).toBeNull()

    authCallback?.(secondUser)
    expect(store.user?.uid).toBe('user-2')
    authCallback?.(null)
    expect(store.user).toBeNull()
    expect(mocks.onAuthStateChanged).toHaveBeenCalledTimes(1)
    expect(unsubscribe).not.toHaveBeenCalled()
  })

  it('unsubscribes the app-lifetime observer when its Pinia scope is disposed', async () => {
    const store = useAuthStore()
    const initialized = store.initialize()
    authCallback?.(null)
    await initialized

    disposePinia(pinia)

    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('rejects and cleans up initialization when Firebase Auth reports an observer error', async () => {
    const store = useAuthStore()
    const initialized = store.initialize()
    const rejection = initialized.then(() => null, (error: Error) => error)

    authErrorCallback?.(new Error('offline'))

    expect((await rejection)?.message).toBe('offline')
    expect(store.initialized).toBe(false)
    expect(store.error).toContain('inesperado')
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})
