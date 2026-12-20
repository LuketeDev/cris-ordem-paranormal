<script setup lang="ts">
import { computed } from 'vue'

import { getAgentCreationDefaults } from '@/modules/agents/domain/agent.defaults'
import type { AgentAttributes, AgentClass } from '@/modules/agents/domain/agent.types'

const props = defineProps<{
  selectedClass: AgentClass | null
  attributes: AgentAttributes
}>()

const emit = defineEmits<{
  select: [characterClass: AgentClass]
}>()

const classes: { id: AgentClass; name: string }[] = [
  { id: 'combatant', name: 'Combatente' },
  { id: 'specialist', name: 'Especialista' },
  { id: 'occultist', name: 'Ocultista' },
]

const classResources = computed(() =>
  classes.map((characterClass) => ({
    ...characterClass,
    resources: getAgentCreationDefaults(characterClass.id, props.attributes).resources,
  })),
)
</script>

<template>
  <section aria-labelledby="class-title" class="flex flex-col gap-5">
    <div>
      <h2 id="class-title" class="text-xl font-bold">Escolha uma classe</h2>
      <p class="mt-1 text-sm text-[var(--color-text-secondary)]">
        Os recursos iniciais são calculados com os atributos atuais. A seleção não adiciona habilidades ou perícias.
      </p>
    </div>

    <ul class="grid gap-3 md:grid-cols-3">
      <li v-for="characterClass in classResources" :key="characterClass.id">
        <button
          type="button"
          class="h-full w-full rounded-md border p-4 text-left transition-colors"
          :class="selectedClass === characterClass.id
            ? 'border-primary bg-primary/10'
            : 'border-[var(--color-border)] bg-[var(--color-input)] hover:border-primary/60'"
          :aria-pressed="selectedClass === characterClass.id"
          @click="emit('select', characterClass.id)"
        >
          <span class="text-lg font-bold">{{ characterClass.name }}</span>
          <span class="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <span class="rounded bg-background px-2 py-2"><strong class="block text-[var(--color-health)]">{{ characterClass.resources.hitPoints.maximum }}</strong>PV</span>
            <span class="rounded bg-background px-2 py-2"><strong class="block text-[var(--color-effort)]">{{ characterClass.resources.effortPoints.maximum }}</strong>PE</span>
            <span class="rounded bg-background px-2 py-2"><strong class="block text-[var(--color-sanity)]">{{ characterClass.resources.sanity.maximum }}</strong>SAN</span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>
