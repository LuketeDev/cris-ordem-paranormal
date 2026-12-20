<script setup lang="ts">
import { ATTRIBUTE_IDS, SKILL_DEFINITIONS, SKILL_IDS, type Agent, type AgentAttributes, type SkillId, type SkillTraining } from '@/modules/agents/domain/agent.types'
import { getSkillTrainingBonus } from '@/modules/agents/domain/agent.calculations'
import { ATTRIBUTE_VALUE_MAX, ATTRIBUTE_VALUE_MIN } from '@/modules/agents/domain/agent.defaults'

const props = defineProps<{ agent: Agent }>()
const emit = defineEmits<{
  attributes: [value: AgentAttributes]
  skill: [id: SkillId, training: SkillTraining]
}>()

const attributeLabels: Record<(typeof ATTRIBUTE_IDS)[number], string> = {
  agility: 'Agilidade',
  strength: 'Força',
  intellect: 'Intelecto',
  presence: 'Presença',
  vigor: 'Vigor',
}

const trainings: { id: SkillTraining; label: string }[] = [
  { id: 'untrained', label: 'Destreinado' },
  { id: 'trained', label: 'Treinado' },
  { id: 'veteran', label: 'Veterano' },
  { id: 'expert', label: 'Expert' },
]

function changeAttribute(id: (typeof ATTRIBUTE_IDS)[number], delta: number): void {
  const value = Math.min(ATTRIBUTE_VALUE_MAX, Math.max(ATTRIBUTE_VALUE_MIN, props.agent.attributes[id] + delta))
  if (value !== props.agent.attributes[id]) emit('attributes', { ...props.agent.attributes, [id]: value })
}

</script>

<template>
  <div class="flex flex-col gap-8" role="tabpanel" aria-label="Atributos e perícias">
    <section aria-labelledby="attributes-heading">
      <h2 id="attributes-heading" class="mb-4 text-lg font-bold">Atributos</h2>
      <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <li v-for="id in ATTRIBUTE_IDS" :key="id" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] p-3">
          <h3 class="text-sm text-[var(--color-text-secondary)]">{{ attributeLabels[id] }}</h3>
          <div class="mt-2 flex items-center justify-between">
            <button type="button" :aria-label="`Diminuir ${attributeLabels[id]}`" :disabled="agent.attributes[id] <= ATTRIBUTE_VALUE_MIN" class="size-8 rounded border border-[var(--color-border)] disabled:opacity-40" @click="changeAttribute(id, -1)">−</button>
            <output class="text-2xl font-bold" :aria-label="`${attributeLabels[id]}: ${agent.attributes[id]}`">{{ agent.attributes[id] }}</output>
            <button type="button" :aria-label="`Aumentar ${attributeLabels[id]}`" :disabled="agent.attributes[id] >= ATTRIBUTE_VALUE_MAX" class="size-8 rounded border border-[var(--color-border)] disabled:opacity-40" @click="changeAttribute(id, 1)">+</button>
          </div>
        </li>
      </ul>
    </section>

    <section aria-labelledby="skills-heading">
      <h2 id="skills-heading" class="mb-4 text-lg font-bold">Perícias</h2>
      <div class="overflow-x-auto rounded-md border border-[var(--color-border)]">
        <table class="w-full min-w-[36rem] text-left text-sm">
          <thead class="bg-[var(--color-input)] text-xs uppercase text-[var(--color-text-muted)]">
            <tr><th class="px-3 py-3">Perícia</th><th class="px-3 py-3">Atributo</th><th class="px-3 py-3">Treinamento</th></tr>
          </thead>
          <tbody>
            <tr v-for="id in SKILL_IDS" :key="id" class="border-t border-[var(--color-border)]">
              <th scope="row" class="px-3 py-3 font-medium">{{ SKILL_DEFINITIONS[id].name }}</th>
              <td class="px-3 py-3 text-[var(--color-text-secondary)]">{{ attributeLabels[SKILL_DEFINITIONS[id].attribute] }} {{ agent.attributes[SKILL_DEFINITIONS[id].attribute] }}</td>
              <td class="px-3 py-2">
                <select
                  :aria-label="`Treinamento em ${SKILL_DEFINITIONS[id].name}`"
                  :value="agent.skills.find((skill) => skill.id === id)?.training ?? 'untrained'"
                  class="w-full rounded border border-[var(--color-border)] bg-surface px-2 py-2 text-white"
                  @change="emit('skill', id, ($event.target as HTMLSelectElement).value as SkillTraining)"
                >
                  <option v-for="training in trainings" :key="training.id" :value="training.id">{{ training.label }} (+{{ getSkillTrainingBonus(training.id) }})</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
