import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from 'firebase/auth'

import router from './index'
import { useAuthStore } from '@/modules/auth/stores/auth.store'

vi.mock('@/modules/auth/services/auth.service', () => ({
  authService: {
    onAuthStateChanged: vi.fn<() => void>(),
    login: vi.fn<() => Promise<void>>(),
    register: vi.fn<() => Promise<void>>(),
    resetPassword: vi.fn<() => Promise<void>>(),
    logout: vi.fn<() => Promise<void>>(),
  },
}))

describe('authentication route guards', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await router.push('/')
  })

  it.each(['/login', '/cadastro', '/recuperar-senha'])('allows guests to open %s', async (path) => {
    await router.push(path)

    expect(router.currentRoute.value.path).toBe(path)
  })

  it('preserves a requested internal path when redirecting unauthenticated users', async () => {
    await router.push('/agentes?tab=recentes')

    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/agentes?tab=recentes')
  })

  it('protects the agent creation route for guests', async () => {
    await router.push('/agentes/novo')

    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/agentes/novo')
  })

  it('protects an individual agent sheet route for guests', async () => {
    await router.push('/agentes/agent-123')

    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/agentes/agent-123')
  })

  it.each(['/login', '/cadastro', '/recuperar-senha'])('redirects authenticated users away from %s', async (path) => {
    const authStore = useAuthStore()
    authStore.user = { uid: 'authenticated-user' } as User

    await router.push(path)

    expect(router.currentRoute.value.path).toBe('/agentes')
  })
})
