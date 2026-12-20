import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AuthPage from './AuthPage.vue'

const mocks = vi.hoisted(() => ({
  login: vi.fn<() => Promise<void>>(),
  register: vi.fn<() => Promise<void>>(),
  resetPassword: vi.fn<() => Promise<void>>(),
  replace: vi.fn<(path: string) => Promise<void>>(),
  route: { query: {} as Record<string, unknown> },
  state: { loading: false, error: null as string | null, clearError: vi.fn<() => void>() },
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('@/modules/auth/stores/auth.store', () => ({
  useAuthStore: () => ({
    ...mocks.state,
    login: mocks.login,
    register: mocks.register,
    resetPassword: mocks.resetPassword,
  }),
}))

describe('AuthPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mocks.login.mockReset()
    mocks.register.mockReset()
    mocks.resetPassword.mockReset()
    mocks.replace.mockReset()
    mocks.state.loading = false
    mocks.state.error = null
    mocks.state.clearError.mockReset()
    mocks.route.query = {}
  })

  function mountPage(mode: 'login' | 'register' | 'reset') {
    return mount(AuthPage, {
      props: { mode },
      global: {
        stubs: {
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    })
  }

  it('renders login fields, title, and navigation links', () => {
    const wrapper = mountPage('login')

    expect(wrapper.text()).toContain('Entrar')
    expect(wrapper.findAll('input')).toHaveLength(2)
    expect(wrapper.text()).toContain('Esqueceu sua senha?')
    expect(wrapper.text()).toContain('Não tem uma conta? Cadastre-se')
  })

  it('validates required fields and email format', async () => {
    const wrapper = mountPage('login')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Informe seu e-mail.')
    expect(wrapper.text()).toContain('Informe sua senha.')
    expect(mocks.login).not.toHaveBeenCalled()

    await wrapper.find('#auth-email').setValue('not-an-email')
    await wrapper.find('#auth-password').setValue('secret')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('Informe um e-mail válido.')
  })

  it('logs in and redirects only to an internal path', async () => {
    mocks.login.mockResolvedValue(undefined)
    mocks.route.query = { redirect: '/agentes?busca=teste' }
    const wrapper = mountPage('login')
    await wrapper.find('#auth-email').setValue('ana@example.com')
    await wrapper.find('#auth-password').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocks.login).toHaveBeenCalledWith('ana@example.com', '123456')
    expect(mocks.replace).toHaveBeenCalledWith('/agentes?busca=teste')
  })

  it('falls back to agents for an external redirect', async () => {
    mocks.login.mockResolvedValue(undefined)
    mocks.route.query = { redirect: '//malicious.example/path' }
    const wrapper = mountPage('login')
    await wrapper.find('#auth-email').setValue('ana@example.com')
    await wrapper.find('#auth-password').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocks.replace).toHaveBeenCalledWith('/agentes')
  })

  it('validates matching password confirmation and registers successfully', async () => {
    mocks.register.mockResolvedValue(undefined)
    const wrapper = mountPage('register')
    expect(wrapper.text()).toContain('Criar conta')
    expect(wrapper.findAll('input')).toHaveLength(3)
    await wrapper.find('#auth-email').setValue('ana@example.com')
    await wrapper.find('#auth-password').setValue('123456')
    await wrapper.find('#auth-confirmation').setValue('abcdef')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('As senhas não coincidem.')
    expect(mocks.register).not.toHaveBeenCalled()

    await wrapper.find('#auth-confirmation').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(mocks.register).toHaveBeenCalledWith('ana@example.com', '123456')
    expect(mocks.replace).toHaveBeenCalledWith('/agentes')
  })

  it('shows store errors and loading state', async () => {
    mocks.state.error = 'E-mail ou senha incorretos.'
    mocks.state.loading = true
    const wrapper = mountPage('login')
    expect(wrapper.find('[role="alert"]').text()).toBe('E-mail ou senha incorretos.')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Aguarde...')
  })

  it('sends password reset and displays confirmation', async () => {
    mocks.resetPassword.mockResolvedValue(undefined)
    const wrapper = mountPage('reset')
    expect(wrapper.text()).toContain('Recuperar senha')
    expect(wrapper.findAll('input')).toHaveLength(1)
    await wrapper.find('#auth-email').setValue('ana@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocks.resetPassword).toHaveBeenCalledWith('ana@example.com')
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Voltar ao login')
  })
})
