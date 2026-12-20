<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff } from '@lucide/vue'
import { z } from 'zod'

import { useAuthStore } from '@/modules/auth/stores/auth.store'
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseInput from '@/shared/components/ui/BaseInput.vue'

type AuthMode = 'login' | 'register' | 'reset'

const props = defineProps<{ mode: AuthMode }>()

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const email = ref('')
const password = ref('')
const confirmation = ref('')
const showPassword = ref(false)
const showConfirmation = ref(false)
const submitted = ref(false)
const success = ref(false)
const validation = ref<Record<string, string>>({})

const titles: Record<AuthMode, string> = {
  login: 'Entrar',
  register: 'Criar conta',
  reset: 'Recuperar senha',
}
const title = computed(() => titles[props.mode])
const busy = computed(() => authStore.loading)

watch([email, password, confirmation], () => {
  if (submitted.value) validate()
  success.value = false
  authStore.clearError()
})

function validate(): boolean {
  const emailSchema = z.string().trim().min(1, 'Informe seu e-mail.').email('Informe um e-mail válido.')
  const fields: Record<string, string> = {}
  const emailResult = emailSchema.safeParse(email.value)
  if (!emailResult.success) fields.email = emailResult.error.issues[0]?.message ?? 'E-mail inválido.'

  if (props.mode !== 'reset' && !password.value) fields.password = 'Informe sua senha.'
  if (props.mode === 'register') {
    if (password.value && password.value.length < 6) {
      fields.password = 'A senha deve ter pelo menos 6 caracteres.'
    }
    if (!confirmation.value) fields.confirmation = 'Confirme sua senha.'
    else if (password.value !== confirmation.value) fields.confirmation = 'As senhas não coincidem.'
  }

  validation.value = fields
  return Object.keys(fields).length === 0
}

function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null
  }
  return value
}

async function submit(): Promise<void> {
  submitted.value = true
  success.value = false
  if (!validate()) return

  try {
    if (props.mode === 'login') {
      await authStore.login(email.value.trim(), password.value)
      await router.replace(safeRedirect(route.query.redirect) ?? '/agentes')
    } else if (props.mode === 'register') {
      await authStore.register(email.value.trim(), password.value)
      await router.replace('/agentes')
    } else {
      await authStore.resetPassword(email.value.trim())
      success.value = true
    }
  } catch {
    // The store exposes a localized error message for the form.
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-white">
    <section class="w-full max-w-md rounded-lg border border-[var(--color-border-subtle)] bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
      <RouterLink to="/login" class="mb-8 block text-center text-2xl font-bold tracking-wider text-white">
        C.R.I.S.
      </RouterLink>

      <h1 class="mb-2 text-center text-2xl font-bold">{{ title }}</h1>
      <p v-if="mode === 'reset'" class="mb-6 text-center text-sm text-[var(--color-text-secondary)]">
        Informe seu e-mail para receber as instruções de redefinição de senha.
      </p>
      <div v-else class="mb-6" />

      <form class="flex flex-col gap-5" novalidate @submit.prevent="submit">
        <BaseInput
          v-model="email"
          id="auth-email"
          label="E-mail"
          type="email"
          variant="filled"
          autocomplete="email"
          placeholder="voce@exemplo.com"
          required
          :error="validation.email"
          :disabled="busy"
        />

        <div v-if="mode !== 'reset'" class="relative">
          <BaseInput
            v-model="password"
            id="auth-password"
            label="Senha"
            :type="showPassword ? 'text' : 'password'"
            variant="filled"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
            required
            :error="validation.password"
            :disabled="busy"
          />
          <button
            type="button"
            class="absolute right-2 top-7 rounded p-1 text-[var(--color-text-secondary)] hover:text-white"
            :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <EyeOff v-if="showPassword" :size="18" aria-hidden="true" />
            <Eye v-else :size="18" aria-hidden="true" />
          </button>
        </div>

        <div v-if="mode === 'register'" class="relative">
          <BaseInput
            v-model="confirmation"
            id="auth-confirmation"
            label="Confirmar senha"
            :type="showConfirmation ? 'text' : 'password'"
            variant="filled"
            autocomplete="new-password"
            required
            :error="validation.confirmation"
            :disabled="busy"
          />
          <button
            type="button"
            class="absolute right-2 top-7 rounded p-1 text-[var(--color-text-secondary)] hover:text-white"
            :aria-label="showConfirmation ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'"
            :aria-pressed="showConfirmation"
            @click="showConfirmation = !showConfirmation"
          >
            <EyeOff v-if="showConfirmation" :size="18" aria-hidden="true" />
            <Eye v-else :size="18" aria-hidden="true" />
          </button>
        </div>

        <p v-if="authStore.error" role="alert" class="text-sm text-red-400">{{ authStore.error }}</p>
        <p v-if="success" role="status" class="text-sm text-green-400">
          Se houver uma conta associada a este e-mail, enviaremos as instruções para redefinir sua senha.
        </p>

        <BaseButton type="submit" class="w-full" :disabled="busy">
          <span v-if="busy">Aguarde...</span>
          <span v-else>{{ mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : 'Enviar instruções' }}</span>
        </BaseButton>
      </form>

      <div class="mt-5 flex flex-col items-center gap-3 text-sm">
        <RouterLink
          v-if="mode === 'login'"
          to="/recuperar-senha"
          class="text-[var(--color-text-secondary)] hover:text-primary"
        >Esqueceu sua senha?</RouterLink>
        <RouterLink
          v-if="mode === 'login'"
          to="/cadastro"
          class="text-center text-[var(--color-text-secondary)] hover:text-primary"
        >Não tem uma conta? Cadastre-se</RouterLink>
        <RouterLink
          v-else
          to="/login"
          class="text-center text-[var(--color-text-secondary)] hover:text-primary"
        >{{ mode === 'register' ? 'Já tem uma conta? Entrar' : 'Voltar ao login' }}</RouterLink>
      </div>
    </section>
  </main>
</template>
