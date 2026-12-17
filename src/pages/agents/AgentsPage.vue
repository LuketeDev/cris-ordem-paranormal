<script setup lang="ts">
import { ref } from 'vue'

import AgentsPageHeader from './components/AgentsPageHeader.vue'
import AgentGrid, { type Agent } from './components/AgentGrid.vue'

const agents = ref<Agent[]>([
  {
    id: '1',
    name: 'Ícaro Vidal',
    characterClass: 'Combatente',
    createdAt: '2026-11-20',
  },
  {
    id: '2',
    name: 'Helena Duarte',
    characterClass: 'Especialista',
    createdAt: '2026-11-25',
  },
  {
    id: '3',
    name: 'José Pilantra',
    characterClass: 'Ocultista',
    createdAt: '2026-12-01',
  },
])

const searchInput = ref('')
const appliedSearch = ref('')

function handleOpen(id: string) {
  console.log('Abrir agente:', id)
}
function handleSearch(query: string) {
  appliedSearch.value = query
}

function handleCreate() {
  // Fluxo de criação será implementado posteriormente.
}

function handleImport() {
  // Fluxo de importação será implementado posteriormente.
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <AgentsPageHeader
      v-model:search-value="searchInput"
      @search="handleSearch"
      @create="handleCreate"
      @import="handleImport"
    />
    <AgentGrid :agents="agents" @open="handleOpen" />

    <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <!-- Cards de agentes serão implementados posteriormente. -->
    </div>
  </section>
</template>
