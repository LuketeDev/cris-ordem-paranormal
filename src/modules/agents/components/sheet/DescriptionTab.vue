<script setup lang="ts">
import type { AgentDescriptionSections } from '@/modules/agents/domain/agent.types'

const props = defineProps<{ sections: AgentDescriptionSections }>()
const emit = defineEmits<{ change: [sections: AgentDescriptionSections] }>()

const fields: { id: keyof AgentDescriptionSections; label: string; rows: number }[] = [
  { id: 'notes', label: 'Anotações', rows: 4 },
  { id: 'appearance', label: 'Aparência', rows: 3 },
  { id: 'personality', label: 'Personalidade', rows: 3 },
  { id: 'history', label: 'Histórico', rows: 5 },
  { id: 'objective', label: 'Objetivo', rows: 3 },
]

function update(id: keyof AgentDescriptionSections, value: string): void {
  emit('change', { ...props.sections, [id]: value })
}
</script>

<template>
  <div role="tabpanel" aria-label="Descrição" class="grid gap-5 md:grid-cols-2">
    <label v-for="field in fields" :key="field.id" class="flex flex-col gap-2 text-sm font-medium">
      {{ field.label }}
      <textarea
        :value="sections[field.id]"
        :rows="field.rows"
        :aria-label="field.label"
        class="resize-y rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-3 text-sm text-white outline-none focus:border-primary"
        @input="update(field.id, ($event.target as HTMLTextAreaElement).value)"
      />
    </label>
  </div>
</template>
