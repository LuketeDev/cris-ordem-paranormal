import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { useAuthStore } from './modules/auth/stores/auth.store'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from './shared/utils/diagnostics'
import './assets/main.css'

const bootstrapExecutionId = createDiagnosticId('app-bootstrap')
const bootstrapStartedAt = diagnosticNow()

async function bootstrap(): Promise<void> {
  logDiagnostic('app.bootstrap.start', bootstrapExecutionId, { uidPresent: false })
  const app = createApp(App)
  const pinia = createPinia()

  app.use(pinia)

  const authStore = useAuthStore(pinia)

  await authStore.initialize()

  app.use(router)

  await router.isReady()

  app.mount('#app')
  logDiagnostic('app.bootstrap.end', bootstrapExecutionId, {
    uidPresent: authStore.user !== null,
    durationMs: Math.round(diagnosticNow() - bootstrapStartedAt),
    outcome: 'mounted',
  })
}

void bootstrap().catch((error: unknown) => {
  logDiagnostic('app.bootstrap.catch', bootstrapExecutionId, {
    durationMs: Math.round(diagnosticNow() - bootstrapStartedAt),
    ...getSafeErrorDetails(error),
  }, 'error')
  const root = document.getElementById('app')
  if (!root) return

  const message = document.createElement('main')
  message.setAttribute('role', 'alert')
  message.className = 'mx-auto max-w-xl p-8 text-sm text-red-300'
  message.textContent = 'Não foi possível inicializar a aplicação. Recarregue a página; o erro foi registrado para diagnóstico.'
  root.replaceChildren(message)
})
