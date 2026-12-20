<script setup lang="ts">
import BaseInput from '@/shared/components/ui/BaseInput.vue'

import type { AgentAttributes, AgentClass } from '@/modules/agents/domain/agent.types'

defineProps<{
  agentName: string
  playerName: string
  originName: string | null
  characterClass: AgentClass | null
  attributes: AgentAttributes
  resources: {
    hitPoints: { current: number; maximum: number }
    effortPoints: { current: number; maximum: number }
    sanity: { current: number; maximum: number }
  } | null
  errors: Record<string, string>
}>()

const emit = defineEmits<{
  'update:agentName': [value: string]
  'update:playerName': [value: string]
}>()

const attributeLabels: Record<keyof AgentAttributes, string> = {
  agility: 'AGI',
  strength: 'FOR',
  intellect: 'INT',
  presence: 'PRE',
  vigor: 'VIG',
}

const classLabels: Record<AgentClass, string> = {
  combatant: 'Combatente',
  specialist: 'Especialista',
  occultist: 'Ocultista',
}
</script>

<template>
  <section aria-labelledby="final-title" class="flex flex-col gap-6">
    <div>
      <h2 id="final-title" class="text-xl font-bold">Toques finais</h2>
      <p class="mt-1 text-sm text-[var(--color-text-secondary)]">Informe os nomes e confira o resumo antes de criar.</p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <BaseInput
        id="agent-name"
        :model-value="agentName"
        label="Nome do agente"
        variant="filled"
        autocomplete="off"
        :error="errors.name"
        @update:model-value="emit('update:agentName', String($event))"
      />
      <BaseInput
        id="player-name"
        :model-value="playerName"
        label="Nome do jogador"
        variant="filled"
        autocomplete="off"
        :error="errors.playerName"
        @update:model-value="emit('update:playerName', String($event))"
      />
    </div>

    <section aria-labelledby="summary-title" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] p-4">
      <h3 id="summary-title" class="mb-4 font-bold">Resumo do agente</h3>
      <dl class="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-[var(--color-text-muted)]">Origem</dt>
          <dd>{{ originName ?? 'Não selecionada' }}</dd>
        </div>
        <div>
          <dt class="text-[var(--color-text-muted)]">Classe</dt>
          <dd>{{ characterClass ? classLabels[characterClass] : 'Não selecionada' }}</dd>
        </div>
        <div>
          <dt class="text-[var(--color-text-muted)]">NEX</dt>
          <dd>5%</dd>
        </div>
        <div>
          <dt class="text-[var(--color-text-muted)]">Atributos</dt>
          <dd class="flex flex-wrap gap-2">
            <span v-for="(label, id) in attributeLabels" :key="id">{{ label }} {{ attributes[id] }}</span>
          </dd>
        </div>
      </dl>

      <dl class="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--color-border)] pt-4 text-center text-sm">
        <div><dt class="text-[var(--color-text-muted)]">PV</dt><dd class="text-lg font-bold text-[var(--color-health)]">{{ resources?.hitPoints.maximum ?? '—' }}</dd></div>
        <div><dt class="text-[var(--color-text-muted)]">PE</dt><dd class="text-lg font-bold text-[var(--color-effort)]">{{ resources?.effortPoints.maximum ?? '—' }}</dd></div>
        <div><dt class="text-[var(--color-text-muted)]">SAN</dt><dd class="text-lg font-bold text-[var(--color-sanity)]">{{ resources?.sanity.maximum ?? '—' }}</dd></div>
      </dl>
    </section>
  </section>
</template>
