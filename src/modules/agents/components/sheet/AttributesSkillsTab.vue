<script setup lang="ts">
import { ATTRIBUTE_IDS, SKILL_DEFINITIONS, SKILL_IDS, type Agent, type AgentAttributes, type SkillId, type SkillTraining } from '@/modules/agents/domain/agent.types'
import { getSkillTrainingBonus } from '@/modules/agents/domain/agent.calculations'
import { ATTRIBUTE_VALUE_MAX, ATTRIBUTE_VALUE_MIN } from '@/modules/agents/domain/agent.defaults'
import { onUnmounted, ref } from 'vue'
import { Dices, X } from '@lucide/vue'

const props = defineProps<{ agent: Agent }>()
const emit = defineEmits<{
  attributes: [value: AgentAttributes]
  skill: [id: SkillId, training: SkillTraining]
  otherBonus: [id: SkillId, value: number]
}>()

const attributeLabels: Record<(typeof ATTRIBUTE_IDS)[number], string> = {
  agility: 'Agilidade',
  strength: 'Força',
  intellect: 'Intelecto',
  presence: 'Presença',
  vigor: 'Vigor',
}
const attributeAbbreviations: Record<(typeof ATTRIBUTE_IDS)[number], string> = {
  agility: 'AGI',
  strength: 'FOR',
  intellect: 'INT',
  presence: 'PRE',
  vigor: 'VIG',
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
function skill(id: SkillId) { return props.agent.skills.find((entry) => entry.id === id) }
const rollToast = ref<{ skillName: string; attribute: string; detail: string; expression: string; total: number } | null>(null)
let toastTimeout: ReturnType<typeof setTimeout> | undefined
function rollSkill(id: SkillId): void {
  const count = props.agent.attributes[SKILL_DEFINITIONS[id].attribute]
  const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * 20) + 1)
  const kept = Math.max(...rolls)
  const bonus = getSkillTrainingBonus(skill(id)?.training ?? 'untrained') + (skill(id)?.otherBonus ?? 0)
  if (toastTimeout) clearTimeout(toastTimeout)
  rollToast.value = {
    skillName: SKILL_DEFINITIONS[id].name,
    attribute: attributeLabels[SKILL_DEFINITIONS[id].attribute],
    detail: `[${rolls.join(', ')}] → ${kept} ${bonus >= 0 ? '+' : '−'} ${Math.abs(bonus)}`,
    expression: `${count}d20kh1 ${bonus >= 0 ? '+' : '−'} ${Math.abs(bonus)}`,
    total: kept + bonus,
  }
  toastTimeout = setTimeout(() => { rollToast.value = null; toastTimeout = undefined }, 5000)
}
function dismissRollToast() {
  if (toastTimeout) clearTimeout(toastTimeout)
  toastTimeout = undefined
  rollToast.value = null
}
onUnmounted(() => { if (toastTimeout) clearTimeout(toastTimeout) })
function rowClass(id: SkillId): string {
  const tone: Record<SkillTraining, string> = {
    untrained: 'text-white', trained: 'text-green-500',
    veteran: 'text-blue-400', expert: 'text-orange-400',
  }
  return tone[skill(id)?.training ?? 'untrained']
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
        <table class="w-full min-w-[52rem] text-left text-sm">
          <thead class="bg-[var(--color-input)] text-xs uppercase text-[var(--color-text-muted)]">
            <tr><th class="px-3 py-3">Perícia</th><th class="px-3 py-3">Dados</th><th class="px-3 py-3">Bônus</th><th class="px-3 py-3">Treino</th><th class="px-3 py-3">Outros</th></tr>
          </thead>
          <tbody>
            <tr v-for="id in SKILL_IDS" :key="id" class="border-t border-[var(--color-border)]" :class="rowClass(id)">
              <th scope="row" class="px-3 py-3 font-medium">
                <span class="inline-flex items-center gap-2">
                  <button type="button" class="rounded p-1 text-current transition-opacity hover:opacity-70" :aria-label="`Rolar perícia ${SKILL_DEFINITIONS[id].name}`" @click="rollSkill(id)">
                    <Dices class="size-4" aria-hidden="true" />
                  </button>
                  {{ SKILL_DEFINITIONS[id].name }}
                </span>
              </th>
              <td class="px-3 py-2">
                ({{ attributeAbbreviations[SKILL_DEFINITIONS[id].attribute] }})
              </td>
              <td class="px-3 py-3">({{ getSkillTrainingBonus(skill(id)?.training ?? 'untrained') + (skill(id)?.otherBonus ?? 0) }})</td>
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
              <td class="px-3 py-2"><input type="number" step="1" :aria-label="`Outros em ${SKILL_DEFINITIONS[id].name}`" :value="skill(id)?.otherBonus ?? 0" class="w-20 rounded border border-black/20 bg-white/90 px-2 py-2 text-slate-900" @change="emit('otherBonus', id, Number(($event.target as HTMLInputElement).value))" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <Transition enter-active-class="transition-all duration-200 ease-out" enter-from-class="opacity-0 translate-y-3" enter-to-class="opacity-100 translate-y-0" leave-active-class="transition-all duration-150 ease-in" leave-from-class="opacity-100 translate-y-0" leave-to-class="opacity-0 translate-y-3">
      <div v-if="rollToast" class="fixed bottom-5 right-5 z-[100] w-[min(320px,calc(100vw-2rem))] border border-purple-600 bg-[#1e1e1e] shadow-2xl" role="status" aria-live="polite">
        <div class="flex items-center justify-between border-b border-purple-600 px-3 py-2"><span class="font-bold text-white">{{ rollToast.skillName }}</span><button type="button" class="text-white transition-colors hover:text-purple-400" aria-label="Fechar resultado" @click="dismissRollToast"><X class="size-5" /></button></div>
        <div class="flex items-center gap-4 px-4 py-3"><Dices class="size-10 shrink-0 text-purple-600" /><div class="min-w-0 flex-1"><p class="mb-1 text-xs text-[var(--color-text-muted)]">Teste de {{ rollToast.attribute }}</p><p class="break-all text-sm text-[var(--color-text-secondary)]">{{ rollToast.detail }}</p><p class="text-xs text-purple-400">{{ rollToast.expression }}</p></div><div class="text-3xl font-bold tabular-nums text-white">{{ rollToast.total }}</div></div>
      </div>
    </Transition>
  </div>
</template>
