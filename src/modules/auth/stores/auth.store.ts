import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { User } from 'firebase/auth'

import { authService } from '../services/auth.service'

function getAuthErrorMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return 'Ocorreu um erro inesperado. Tente novamente.'
  }

  const code = error.code

  if (typeof code !== 'string') {
    return 'Ocorreu um erro inesperado. Tente novamente.'
  }

  const messages: Record<string, string> = {
    'auth/invalid-email': 'O e-mail informado é inválido.',
    'auth/user-not-found': 'Nenhuma conta foi encontrada com esse e-mail.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/weak-password': 'A senha não atende aos requisitos de segurança.',
    'auth/user-disabled': 'Esta conta está desabilitada.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
    'auth/network-request-failed': 'Falha de conexão. Verifique sua internet.',
  }

  return messages[code] ?? 'Não foi possível concluir a operação. Tente novamente.'
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)

  let initializationPromise: Promise<void> | null = null

  function initialize(): Promise<void> {
    if (initialized.value) {
      return Promise.resolve()
    }

    if (initializationPromise) {
      return initializationPromise
    }

    initializationPromise = new Promise((resolve) => {
      authService.onAuthStateChanged((currentUser) => {
        user.value = currentUser
        initialized.value = true
        resolve()
      })
    })

    return initializationPromise
  }

  async function login(email: string, password: string): Promise<void> {
    loading.value = true
    error.value = null

    try {
      user.value = await authService.login(email, password)
    } catch (err) {
      error.value = getAuthErrorMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function register(email: string, password: string): Promise<void> {
    loading.value = true
    error.value = null

    try {
      user.value = await authService.register(email, password)
    } catch (err) {
      error.value = getAuthErrorMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    loading.value = true
    error.value = null

    try {
      await authService.logout()
      user.value = null
    } catch (err) {
      error.value = getAuthErrorMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function resetPassword(email: string): Promise<void> {
    loading.value = true
    error.value = null

    try {
      await authService.resetPassword(email)
    } catch (err) {
      error.value = getAuthErrorMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  function clearError(): void {
    error.value = null
  }

  return {
    user,
    initialized,
    loading,
    error,
    initialize,
    login,
    register,
    logout,
    resetPassword,
    clearError,
  }
})
