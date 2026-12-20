<script setup lang="ts">
import AgentCreationWizard from '@/modules/agents/components/creation/AgentCreationWizard.vue'
import type { Agent } from '@/modules/agents/domain/agent.types'

const emit = defineEmits<{
  created: [agent: Agent]
}>()
</script>

<template>
  <AgentCreationWizard @created="emit('created', $event)" />
</template>
