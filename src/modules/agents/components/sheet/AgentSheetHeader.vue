<script setup lang="ts">
import type { Agent, AgentClass } from '@/modules/agents/domain/agent.types'
import { AGENT_ORIGINS } from '@/modules/agents/data/origins'
import AgentPortraitEditor from './AgentPortraitEditor.vue'

defineProps<{
  agent: Agent
  saving: boolean
  dirty: boolean
  portraitEnabled: boolean
  portraitUrl: string | null
  portraitBusy: boolean
  portraitError: string
  exporting?: boolean
  readOnly?: boolean
}>()

const nexOptions = Array.from({ length: 19 }, (_, index) => (index + 1) * 5)

const emit = defineEmits<{
  back: []
  'update:name': [value: string]
  'update:player-name': [value: string]
  'update:character-class': [value: AgentClass]
  'update:origin': [value: string]
  'update:nex': [value: number]
  'portrait-upload': [image: Blob]
  'portrait-remove': []
  export: []
  save: []
}>()

</script>

<template>
  <header class="flex flex-col gap-5 rounded-md border border-[var(--color-border-subtle)] bg-surface p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-4">
        <button
          type="button"
          class="text-sm font-medium text-[var(--color-text-secondary)] hover:text-white"
          @click="emit('back')"
        >← Voltar aos agentes</button>
        <AgentPortraitEditor
          v-if="portraitEnabled && !readOnly"
          :portrait-url="portraitUrl"
          :busy="portraitBusy"
          :error="portraitError"
          @upload="emit('portrait-upload', $event)"
          @remove="emit('portrait-remove')"
        />
        <div
          v-else-if="!portraitEnabled"
          aria-hidden="true"
          class="flex size-20 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[#221b28] text-2xl font-bold text-white/60"
        >＋</div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          v-if="!readOnly"
          type="button"
          data-testid="export-agent-json"
          class="rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-medium text-white hover:bg-white/5 disabled:opacity-50"
          :disabled="exporting"
          @click="emit('export')"
        >{{ exporting ? 'Exportando…' : 'Exportar JSON' }}</button>
        <button
          v-if="!readOnly"
          type="button"
          data-testid="save-agent"
          class="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!dirty || saving"
          @click="emit('save')"
        >{{ saving ? 'Salvando…' : 'Salvar alterações' }}</button>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
        Nome do agente
        <input
          aria-label="Nome do agente"
          :value="agent.name"
          :readonly="readOnly"
          maxlength="100"
          class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-base text-white outline-none focus:border-primary"
          @input="emit('update:name', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
        Nome do jogador
        <input
          aria-label="Nome do jogador"
          :value="agent.playerName"
          :readonly="readOnly"
          maxlength="100"
          class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-base text-white outline-none focus:border-primary"
          @input="emit('update:player-name', ($event.target as HTMLInputElement).value)"
        />
      </label>
    </div>

    <div class="grid gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-3">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Classe
        <select :value="agent.characterClass" aria-label="Classe" :disabled="readOnly" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white" @change="emit('update:character-class', ($event.target as HTMLSelectElement).value as AgentClass)">
          <option value="combatant">Combatente</option><option value="specialist">Especialista</option><option value="occultist">Ocultista</option>
        </select>
      </label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Origem
        <select :value="agent.origin" aria-label="Origem" :disabled="readOnly" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white" @change="emit('update:origin', ($event.target as HTMLSelectElement).value)">
          <option v-for="origin in AGENT_ORIGINS" :key="origin.id" :value="origin.id">{{ origin.name }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">NEX (%)
        <select :value="agent.nex" aria-label="NEX" :disabled="readOnly" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white" @change="emit('update:nex', Number(($event.target as HTMLSelectElement).value))">
          <option v-for="nex in nexOptions" :key="nex" :value="nex">{{ nex }}%</option>
        </select>
      </label>
    </div>
  </header>
</template>
