import { createRouter, createWebHistory } from 'vue-router'

import AppLayout from '@/app/layouts/AppLayout.vue'
import AgentsPage from '@/pages/agents/AgentsPage.vue'
import { useAuthStore } from '@/modules/auth/stores/auth.store'

const router = createRouter({
  history: createWebHistory(),
  routes: [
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
      ],
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth && !authStore.user) {
    return {
      path: '/login',
      query: {
        redirect: to.fullPath,
      },
    }
  }

  if (to.name === 'login' && authStore.user) {
    return { name: 'agents' }
  }

  return true
})

export default router
