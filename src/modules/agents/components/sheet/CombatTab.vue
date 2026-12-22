<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {
  SKILL_DEFINITIONS,
  type Agent,
  type AttributeId,
} from '@/modules/agents/domain/agent.types'
import { AgentCombatActionSchema } from '@/modules/agents/domain/agent-content.schema'
import {
  createOccurrenceId,
  removeCombatActionOccurrence,
  replaceOccurrence,
} from '@/modules/agents/domain/agent-content.factory'
import {
  calculateAttackBonus,
  calculateCombatReactions,
  rollAttackDamage,
} from '@/modules/agents/domain/combat.calculations'
import { calculateDefense } from '@/modules/agents/domain/inventory.calculations'
import {
  DAMAGE_TYPES,
  PARANORMAL_SUBTYPES,
  ATTACK_RANGES,
} from '@/modules/agents/domain/agent-content.types'
import type { AgentCombatAction } from '@/modules/agents/domain/agent-content.types'
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseModal from '@/shared/components/ui/BaseModal.vue'
import RollResultToast from './RollResultToast.vue'
import { getAttackRangeLabel, getDamageTypeLabel, getSkillLabel } from '@/modules/agents/domain/presentation'

const props = defineProps<{ agent: Agent }>()
const emit = defineEmits<{
  resources: [value: Agent['resources']]
  combat: [value: Agent['combat']]
  attacks: [value: AgentCombatAction[]]
  inventory: [value: Agent['inventory']]
}>()
const resourceOptions: { id: keyof Agent['resources']; label: string; color: string }[] = [
  { id: 'hitPoints', label: 'PV', color: 'text-[var(--color-health)]' },
  { id: 'effortPoints', label: 'PE', color: 'text-[var(--color-effort)]' },
  { id: 'sanity', label: 'SAN', color: 'text-[var(--color-sanity)]' },
]
const damageTypeLabels: Record<string, string> = {
  ballistic: 'Balístico',
  cutting: 'Corte',
  electricity: 'Eletricidade',
  fire: 'Fogo',
  cold: 'Frio',
  impact: 'Impacto',
  mental: 'Mental',
  paranormal: 'Paranormal',
  piercing: 'Perfuração',
  chemical: 'Químico',
}
const rangeLabels: Record<string, string> = {
  melee: 'Corpo a corpo',
  short: 'Curto (9m)',
  medium: 'Médio (18m)',
  long: 'Longo (36m)',
  extreme: 'Extremo (90m)',
}
const attributeLabels: Record<AttributeId, string> = {
  agility: 'Agilidade',
  strength: 'Força',
  intellect: 'Intelecto',
  presence: 'Presença',
  vigor: 'Vigor',
}
const subtypeLabels: Record<(typeof PARANORMAL_SUBTYPES)[number], string> = {
  knowledge: 'Conhecimento',
  energy: 'Energia',
  fear: 'Medo',
  death: 'Morte',
  blood: 'Sangue',
}
const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const error = ref('')
const rollToast = ref<{
  title: string
  label: string
  expression: string
  detail: string
  total: number
} | null>(null)
let rollToastTimeout: ReturnType<typeof setTimeout> | undefined
const form = ref<AgentCombatAction>(blankAction())
const defense = computed(() => calculateDefense(props.agent, props.agent.inventory))
const reactions = computed(() => calculateCombatReactions(props.agent))
function blankAction(): AgentCombatAction {
  return {
    id: createOccurrenceId(),
    name: '',
    damage: '1d6',
    critical: 20,
    multiplier: 2,
    attackBonus: 0,
    abilityBonus: 0,
    damageType: 'impact',
    range: 'melee',
    skill: 'luta',
    damageAttribute: null,
    additionalDamages: [],
  }
}
function openForm(action?: AgentCombatAction) {
  editingId.value = action?.id ?? null
  form.value = action ? (JSON.parse(JSON.stringify(action)) as AgentCombatAction) : blankAction()
  error.value = ''
  modalOpen.value = true
}
function saveAction() {
  const parsed = AgentCombatActionSchema.safeParse(form.value)
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Revise os campos da ação.'
    return
  }
  const next = editingId.value
    ? replaceOccurrence(props.agent.attacks, parsed.data)
    : [...props.agent.attacks, parsed.data]
  emit('attacks', next)
  modalOpen.value = false
}
function deleteAction(action: AgentCombatAction) {
  const result = removeCombatActionOccurrence(props.agent.inventory, props.agent.attacks, action.id)
  emit('inventory', result.inventory)
  emit('attacks', result.attacks)
}
function changeResource(id: keyof Agent['resources'], field: 'current' | 'maximum', value: number) {
  if (!Number.isInteger(value) || value < 0) return
  emit('resources', {
    ...props.agent.resources,
    [id]: { ...props.agent.resources[id], [field]: value },
  })
}
function updateCombat(field: 'defenseBonus' | 'defensePenalty', value: number) {
  if (!Number.isInteger(value) || value < 0) return
  emit('combat', { ...props.agent.combat, [field]: value })
}
function roll(action: AgentCombatAction, critical: boolean) {
  const rolled = rollAttackDamage(action, props.agent, critical)
  if (rollToastTimeout) clearTimeout(rollToastTimeout)
  const rolledExpression = rolled.components
    .map((component) => {
      const dice = component.diceGroups.map((group, index) => {
        const match = group.expression.match(/^([+-]?)(?:\d*)d(\d+)$/i)
        if (!match) return group.expression
        const sign = match[1] === '-' ? '-' : index === 0 ? '' : '+'
        return `${sign}${group.rolls.length}d${match[2]}`
      })
      if (component.modifier !== 0)
        dice.push(`${component.modifier > 0 ? '+' : ''}${component.modifier}`)
      if (component.attributeModifier !== 0)
        dice.push(`${component.attributeModifier > 0 ? '+' : ''}${component.attributeModifier}`)
      return dice.join('') || '0'
    })
    .join(' · ')
  rollToast.value = {
    title: action.name,
    label: critical ? 'Dano crítico' : 'Dano',
    expression: rolledExpression,
    detail: rolled.components
      .map((component) => {
        const dice = component.diceGroups
          .map((group, index) => {
            const match = group.expression.match(/^([+-]?)(?:\d*)d(\d+)$/i)
            if (!match) return `${group.expression}=[${group.rolls.join(', ')}]`
            const sign = match[1] === '-' ? '-' : index === 0 ? '' : '+'
            return `${sign}${group.rolls.length}d${match[2]}=[${group.rolls.join(', ')}]`
          })
          .join(' ')
        const attribute = component.attributeModifier
          ? ` + ${action.damageAttribute ? attributeLabels[action.damageAttribute] : 'Atributo'} ${component.attributeModifier}`
          : ''
        return `${dice || 'sem dados'}${attribute} (${component.type}) = ${component.total}`
      })
      .join(' · '),
    total: rolled.total,
  }
  rollToastTimeout = setTimeout(() => {
    rollToast.value = null
    rollToastTimeout = undefined
  }, 5000)
}
function dismissRollToast() {
  if (rollToastTimeout) clearTimeout(rollToastTimeout)
  rollToastTimeout = undefined
  rollToast.value = null
}
onUnmounted(() => {
  if (rollToastTimeout) clearTimeout(rollToastTimeout)
})
function addExtraDamage() {
  form.value.additionalDamages.push({ id: createOccurrenceId(), expression: '1d6', type: 'fire' })
}
function setActionDamageType(value: string) {
  form.value.damageType = value as AgentCombatAction['damageType']
  if (form.value.damageType === 'paranormal') form.value.paranormalSubtype ??= 'knowledge'
  else delete form.value.paranormalSubtype
}
function setExtraDamageType(index: number, value: string) {
  const extra = form.value.additionalDamages[index]
  if (!extra) return
  extra.type = value as AgentCombatAction['damageType']
  if (extra.type === 'paranormal') extra.paranormalSubtype ??= 'knowledge'
  else delete extra.paranormalSubtype
}
</script>

<template>
  <div role="tabpanel" aria-label="Combate" class="flex flex-col gap-6">
    <section aria-labelledby="resources-heading">
      <h2 id="resources-heading" class="mb-4 text-lg font-bold">Recursos</h2>
      <ul class="grid gap-4 md:grid-cols-3">
        <li
          v-for="resource in resourceOptions"
          :key="resource.id"
          class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] p-4"
        >
          <h3 class="mb-3 font-bold" :class="resource.color">{{ resource.label }}</h3>
          <div class="grid grid-cols-2 gap-3">
            <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]"
              >Atual<input
                type="number"
                min="0"
                :max="agent.resources[resource.id].maximum"
                :value="agent.resources[resource.id].current"
                :aria-label="`${resource.label} atual`"
                class="field"
                @input="
                  changeResource(
                    resource.id,
                    'current',
                    ($event.target as HTMLInputElement).valueAsNumber,
                  )
                "
            /></label>
            <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]"
              >Máximo<input
                type="number"
                :min="agent.resources[resource.id].current"
                :value="agent.resources[resource.id].maximum"
                :aria-label="`${resource.label} máximo`"
                class="field"
                @input="
                  changeResource(
                    resource.id,
                    'maximum',
                    ($event.target as HTMLInputElement).valueAsNumber,
                  )
                "
            /></label>
          </div>
        </li>
      </ul>
      <p class="mt-3 text-xs text-[var(--color-text-muted)]">
        Alterações de atributos recalculam os máximos automáticos e mantêm os ajustes manuais. Os
        valores atuais não são reiniciados.
      </p>
    </section>

    <section class="grid gap-4 md:grid-cols-2">
      <div class="rounded-md border border-[var(--color-border)] bg-surface p-4">
        <div class="grid grid-cols-2">
          <div>
            <h2 class="col-auto mb-3 text-lg font-bold">Defesa</h2>
            <p class="text-3xl font-bold text-primary">{{ defense }}</p>
          </div>
          <div>
            <h2 class="mb-3 text-lg font-bold">Esquiva</h2>
            <p class="text-3xl font-bold text-primary">
              {{ defense + reactions.dodge.defenseBonus }}
            </p>
          </div>
        </div>
        <p class="mt-2 text-xs text-[var(--color-text-muted)]">
          10 + Agilidade {{ agent.attributes.agility }} + proteções equipadas − penalidades de
          carga.
        </p>
        <div class="mt-4 grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-xs"
            >Outros<input
              type="number"
              min="0"
              :value="agent.combat.defenseBonus"
              aria-label="Outros bônus de Defesa"
              class="field"
              @input="
                updateCombat('defenseBonus', ($event.target as HTMLInputElement).valueAsNumber)
              "
          /></label>
          <label class="flex flex-col gap-1 text-xs"
            >Penalidades<input
              type="number"
              min="0"
              :value="agent.combat.defensePenalty ?? 0"
              aria-label="Penalidades de Defesa"
              class="field"
              @input="
                updateCombat('defensePenalty', ($event.target as HTMLInputElement).valueAsNumber)
              "
          /></label>
        </div>
      </div>
      <div class="rounded-md border border-[var(--color-border)] bg-surface p-4">
        <h2 class="mb-3 text-lg font-bold">Reações</h2>
        <p class="mb-3 text-xs text-[var(--color-text-muted)]">
          Uma reação por rodada. Bloqueio e Esquiva são declarados antes da rolagem inimiga.
        </p>
        <ul class="space-y-2 text-sm">
          <li>Bloqueio: Fortitude +{{ reactions.block.damageReduction }} (redução de dano).</li>
          <li>Esquiva: Reflexos +{{ reactions.dodge.defenseBonus }} Defesa.</li>
          <li>Contra-ataque: Luta +{{ reactions.counterattack.attackBonus }}.</li>
        </ul>
      </div>
    </section>

    <section>
      <header class="mb-3 flex items-center justify-between">
        <h2 class="text-lg font-bold">Ações de combate</h2>
        <BaseButton @click="openForm()">Nova ação</BaseButton>
      </header>
      <p
        v-if="!agent.attacks.length"
        class="rounded border border-dashed border-[var(--color-border)] p-6 text-center text-sm text-[var(--color-text-secondary)]"
      >
        Nenhuma ação cadastrada. Ações vinculadas a armas podem ser criadas no Inventário.
      </p>
      <ul class="grid gap-3 md:grid-cols-2">
        <li
          v-for="action in agent.attacks"
          :key="action.id"
          class="rounded-md border border-[var(--color-border)] bg-surface p-4"
        >
          <div class="flex gap-3">
            <img
              v-if="action.imageUrl"
              :src="action.imageUrl"
              :alt="`Imagem de ${action.name}`"
              class="size-12 rounded object-cover"
            />
            <div class="min-w-0 flex-1">
              <h3 class="font-semibold">{{ action.name }}</h3>
              <p class="text-xs text-[var(--color-text-secondary)]">
                {{ action.damage }} {{ getDamageTypeLabel(action.damageType) }} · crítico {{ action.critical }}/×{{
                  action.multiplier
                }}
                · {{ getAttackRangeLabel(action.range) }}
                <span v-if="action.damageAttribute">
                  · +{{ agent.attributes[action.damageAttribute] }}
                  {{ attributeLabels[action.damageAttribute] }} no dano
                </span>
              </p>
              <p class="mt-1 text-xs">
                Ataque {{ calculateAttackBonus(action, agent) >= 0 ? '+' : ''
                }}{{ calculateAttackBonus(action, agent) }} ({{ getSkillLabel(action.skill) }})
              </p>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <BaseButton size="sm" variant="secondary" @click="roll(action, false)"
              >Rolar dano</BaseButton
            ><BaseButton size="sm" variant="secondary" @click="roll(action, true)"
              >Crítico</BaseButton
            ><BaseButton size="sm" variant="ghost" @click="openForm(action)">Editar</BaseButton
            ><BaseButton size="sm" variant="ghost" @click="deleteAction(action)"
              >Remover</BaseButton
            >
          </div>
        </li>
      </ul>
    </section>

    <BaseModal
      v-model="modalOpen"
      :title="editingId ? 'Editar ação' : 'Nova ação'"
      :close-on-backdrop="false"
    >
      <form
        class="grid max-h-[70vh] gap-3 overflow-y-auto sm:grid-cols-2"
        @submit.prevent="saveAction"
      >
        <label class="field-label sm:col-span-2"
          >Nome<input v-model="form.name" required class="field"
        /></label>
        <label class="field-label"
          >Dano<input v-model="form.damage" required placeholder="2d8+3" class="field"
        /></label>
        <label class="field-label"
          >Tipo de dano<select
            :value="form.damageType"
            class="field"
            @change="setActionDamageType(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="type in DAMAGE_TYPES" :key="type" :value="type">
              {{ damageTypeLabels[type] }}
            </option>
          </select></label
        >
        <label v-if="form.damageType === 'paranormal'" class="field-label"
          >Subtipo<select v-model="form.paranormalSubtype" class="field">
            <option v-for="type in PARANORMAL_SUBTYPES" :key="type" :value="type">
              {{ subtypeLabels[type] }}
            </option>
          </select></label
        >
        <label class="field-label"
          >Crítico<input
            v-model.number="form.critical"
            type="number"
            min="2"
            max="20"
            class="field"
        /></label>
        <label class="field-label"
          >Multiplicador<input v-model.number="form.multiplier" type="number" min="2" class="field"
        /></label>
        <label class="field-label"
          >Bônus manual de ataque<input
            v-model.number="form.attackBonus"
            type="number"
            class="field"
        /></label>
        <label class="field-label"
          >Bônus manual aplicável<input
            v-model.number="form.abilityBonus"
            type="number"
            class="field"
        /></label>
        <label class="field-label"
          >Alcance<select v-model="form.range" class="field">
            <option v-for="range in ATTACK_RANGES" :key="range" :value="range">
              {{ rangeLabels[range] }}
            </option>
          </select></label
        >
        <label class="field-label"
          >Perícia<select v-model="form.skill" class="field">
            <option v-for="skill in agent.skills" :key="skill.id" :value="skill.id">
              {{ SKILL_DEFINITIONS[skill.id].name }}
            </option>
          </select></label
        >
        <label class="field-label"
          >Atributo no dano<select v-model="form.damageAttribute" class="field">
            <option :value="null">Nenhum</option>
            <option
              v-for="attribute in [
                'strength',
                'agility',
                'intellect',
                'presence',
                'vigor',
              ] as AttributeId[]"
              :key="attribute"
              :value="attribute"
            >
              {{ attributeLabels[attribute] }}
            </option>
          </select></label
        >
        <label class="field-label"
          >Imagem URL<input v-model="form.imageUrl" type="url" class="field"
        /></label>
        <div class="sm:col-span-2">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm font-medium">Danos adicionais</span
            ><BaseButton type="button" size="sm" variant="secondary" @click="addExtraDamage"
              >Adicionar dano</BaseButton
            >
          </div>
          <div
            v-for="(extra, index) in form.additionalDamages"
            :key="extra.id"
            class="mb-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
          >
            <input
              v-model="extra.expression"
              :aria-label="`Expressão dano adicional ${index + 1}`"
              class="field"
              placeholder="1d6"
            /><select
              :value="extra.type"
              :aria-label="`Tipo dano adicional ${index + 1}`"
              class="field"
              @change="setExtraDamageType(index, ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="type in DAMAGE_TYPES" :key="type" :value="type">
                {{ damageTypeLabels[type] }}
              </option></select
            ><button
              type="button"
              class="text-red-300"
              @click="form.additionalDamages.splice(index, 1)"
            >
              Remover</button
            ><select
              v-if="extra.type === 'paranormal'"
              v-model="extra.paranormalSubtype"
              :aria-label="`Subtipo paranormal dano adicional ${index + 1}`"
              class="field sm:col-span-2"
            >
              <option v-for="subtype in PARANORMAL_SUBTYPES" :key="subtype" :value="subtype">
                {{ subtypeLabels[subtype] }}
              </option>
            </select>
          </div>
        </div>
        <p v-if="error" role="alert" class="text-sm text-red-400 sm:col-span-2">{{ error }}</p>
        <div class="flex justify-end gap-2 sm:col-span-2">
          <BaseButton type="button" variant="ghost" @click="modalOpen = false">Cancelar</BaseButton
          ><BaseButton type="submit">Salvar</BaseButton>
        </div>
      </form>
    </BaseModal>
    <RollResultToast
      v-if="rollToast"
      :title="rollToast.title"
      :label="rollToast.label"
      :expression="rollToast.expression"
      :detail="rollToast.detail"
      :total="rollToast.total"
      @dismiss="dismissRollToast"
    />
  </div>
</template>
<style scoped>
@reference "../../../../assets/main.css";
.field {
  @apply w-full rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white outline-none focus:border-primary;
}
.field-label {
  @apply flex flex-col gap-1 text-xs text-[var(--color-text-secondary)];
}
</style>
