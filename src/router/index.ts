import { createRouter, createWebHistory } from 'vue-router'

import AppLayout from '@/app/layouts/AppLayout.vue'
import AgentsPage from '@/pages/agents/AgentsPage.vue'
import AgentCreationPage from '@/pages/agents/AgentCreationPage.vue'
import AgentSheetPage from '@/pages/agents/AgentSheetPage.vue'
import AuthPage from '@/pages/auth/AuthPage.vue'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { createDiagnosticId, logDiagnostic } from '@/shared/utils/diagnostics'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: AuthPage,
      props: { mode: 'login' },
      meta: { guestOnly: true },
    },
    {
      path: '/cadastro',
      name: 'register',
      component: AuthPage,
      props: { mode: 'register' },
      meta: { guestOnly: true },
    },
    {
      path: '/recuperar-senha',
      name: 'reset-password',
      component: AuthPage,
      props: { mode: 'reset' },
      meta: { guestOnly: true },
    },
    {
      path: '/share/:shareToken',
      name: 'shared-agent',
      component: AgentSheetPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/',
      component: AppLayout,
      children: [
        {
          path: '',
          redirect: '/agentes',
        },
        {
          path: 'agentes',
          name: 'agents',
          component: AgentsPage,
          meta: {
            requiresAuth: true,
          },
        },
        {
          path: 'agentes/novo',
          name: 'agent-create',
          component: AgentCreationPage,
          meta: {
            requiresAuth: true,
          },
        },
        {
          path: 'agentes/:id',
          name: 'agent-sheet',
          component: AgentSheetPage,
          meta: {
            requiresAuth: true,
          },
        },
      ],
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()
  const executionId = createDiagnosticId('route-guard')
  const uidPresent = authStore.user !== null
  logDiagnostic('router.guard.enter', executionId, {
    uidPresent,
    routeName: typeof to.name === 'string' ? to.name : 'unnamed',
    requiresAuth: Boolean(to.meta.requiresAuth),
    guestOnly: Boolean(to.meta.guestOnly),
  })

  if (to.meta.requiresAuth && !authStore.user) {
    logDiagnostic('router.guard.exit', executionId, { uidPresent, outcome: 'redirect-login' })
    return {
      path: '/login',
      query: {
        redirect: to.fullPath,
      },
    }
  }

  if (to.meta.guestOnly && authStore.user) {
    logDiagnostic('router.guard.exit', executionId, { uidPresent, outcome: 'redirect-agents' })
    return { name: 'agents' }
  }

  logDiagnostic('router.guard.exit', executionId, { uidPresent, outcome: 'allow' })
  return true
})

export default router
