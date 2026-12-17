<script setup lang="ts">
import AgentCard from './AgentCard.vue'

export interface Agent {
  id: string
  name: string
  characterClass: string
  createdAt: string | Date
  portraitUrl?: string | null
}

defineProps<{
  agents: Agent[]
}>()

const emit = defineEmits<{
  open: [id: string]
  share: [id: string]
  duplicate: [id: string]
  delete: [id: string]
}>()
</script>

<template>
  <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
    <AgentCard
      v-for="agent in agents"
      :key="agent.id"
      v-bind="agent"
      @open="emit('open', $event)"
      @share="emit('share', $event)"
      @duplicate="emit('duplicate', $event)"
      @delete="emit('delete', $event)"
    />
  </div>
</template>
