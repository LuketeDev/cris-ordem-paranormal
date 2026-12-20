<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { AgentInventoryItemSchema } from '@/modules/agents/domain/agent-content.schema'
import { createOccurrenceId } from '@/modules/agents/domain/agent-content.factory'
import { ACCESSORY_MODIFICATIONS, ITEM_MODIFICATIONS, PARANORMAL_SUBTYPES, type AgentInventoryItem, type InventoryKind } from '@/modules/agents/domain/agent-content.types'
import { SKILL_DEFINITIONS, SKILL_IDS } from '@/modules/agents/domain/agent.types'
import { ITEM_CATALOG } from '@/modules/agents/data/item-catalog'
import BaseButton from '@/shared/components/ui/BaseButton.vue'

const props = defineProps<{ kind: InventoryKind; initial: AgentInventoryItem | null }>()
const emit = defineEmits<{ save: [item: AgentInventoryItem]; cancel: [] }>()

const draft = ref<Record<string, unknown>>({})
const error = ref('')

const damageTypes = [
  ['ballistic', 'Balístico'], ['cutting', 'Corte'], ['electricity', 'Eletricidade'],
  ['fire', 'Fogo'], ['cold', 'Frio'], ['impact', 'Impacto'], ['mental', 'Mental'],
  ['paranormal', 'Paranormal'], ['piercing', 'Perfuração'], ['chemical', 'Químico'],
]
const elements = PARANORMAL_SUBTYPES.map((id) => ({ id, label: ({
  knowledge: 'Conhecimento', energy: 'Energia', fear: 'Medo', death: 'Morte', blood: 'Sangue',
})[id] }))
const cursedElements = [...elements, { id: 'varia', label: 'Vária' }]
const ranges = [
  ['melee', 'Corpo a corpo'], ['short', 'Curto (9m)'], ['medium', 'Médio (18m)'],
  ['long', 'Longo (36m)'], ['extreme', 'Extremo (90m)'],
]
const categories = ['0', 'I', 'II', 'III', 'IV']
const weaponTypeOptions = [['melee', 'Corpo a corpo'], ['firearm', 'Arma de fogo'], ['shot', 'Disparo'], ['thrown', 'Arremesso'], ['other', 'Outra']]
const kindLabels: Record<InventoryKind, string> = {
  weapon: 'Arma', ammunition: 'Munição', protection: 'Proteção', general: 'Item geral', cursed: 'Item amaldiçoado',
}

function newDraft(): Record<string, unknown> {
  const common = { id: props.initial?.id ?? createOccurrenceId(), kind: props.kind, name: '', spaces: 0, imageUrl: '', description: '' }
  if (props.initial) return {
    ...structuredClone(props.initial),
    imageUrl: props.initial.imageUrl ?? '',
    ...(props.initial.kind === 'general' ? { modificationsText: props.initial.modifications.join(', ') } : {}),
  }
  if (props.kind === 'weapon') return {
    ...common, proficiency: '', weaponType: 'melee', grip: 'one-handed', damage: '', secondaryDamage: '',
    critical: 20, multiplier: 2, damageType: '', paranormalSubtype: 'knowledge', range: 'melee',
    category: 'I', modifications: [],
  }
  if (props.kind === 'ammunition') return { ...common, category: 'I', modifications: [] }
  if (props.kind === 'protection') return { ...common, defense: 0, category: 'I', modifications: [], equipped: false }
  if (props.kind === 'general') return { ...common, category: 'I', tag: '', modificationsText: '' }
  return { ...common, element: '', category: 'I' }
}

watch(() => [props.kind, props.initial] as const, () => {
  draft.value = newDraft()
  error.value = ''
}, { immediate: true })

const title = computed(() => props.initial ? `Editar ${kindLabels[props.kind]}` : `Adicionar ${kindLabels[props.kind]}`)
const baseModifications = ITEM_MODIFICATIONS.weapon.map((id) => ({ id, label: ({
  accurate: 'Certeira', cruel: 'Cruel', discrete: 'Discreta', dangerous: 'Perigosa', tactical: 'Tática',
})[id] }))
const firearmModifications = ITEM_MODIFICATIONS.firearm.map((id) => ({ id, label: ({
  extended: 'Alongada', 'heavy-caliber': 'Calibre Grosso', compensator: 'Compensador',
  'automatic-bolt': 'Ferrolho Automático', 'laser-sight': 'Mira Laser',
  'telescopic-sight': 'Mira Telescópica', silencer: 'Silenciador', 'thermal-vision': 'Visão de Calor',
})[id] }))
const ammunitionModifications = ITEM_MODIFICATIONS.ammunition.map((id) => ({ id, label: id === 'dum-dum' ? 'Dum Dum' : 'Explosiva' }))
const protectionModifications = ITEM_MODIFICATIONS.protection.map((id) => ({ id, label: ({
  'anti-bomb': 'Antibombas', armored: 'Blindada', discrete: 'Discreta', reinforced: 'Reforçada',
})[id] }))
const accessoryModifications = ACCESSORY_MODIFICATIONS.map((id) => ({
  id,
  label: ITEM_CATALOG.find((item) => item.id === id)?.name ?? id,
  summary: ITEM_CATALOG.find((item) => item.id === id)?.summary ?? '',
}))
const cursesFor = (group: string) => ITEM_CATALOG.filter((item) => item.section === 'cursed-modification' && item.subcategory === group)
const weaponCurses = cursesFor('Armas')
const protectionCurses = cursesFor('Proteções')
const accessoryCurses = cursesFor('Acessórios')

function toggleModification(value: string, checked: boolean): void {
  const values = (draft.value.modifications as string[] | undefined) ?? []
  draft.value.modifications = checked
    ? [...values, value]
    : values.filter((candidate) => candidate !== value)
}

function submit(): void {
  const candidate = { ...draft.value }
  delete candidate.modificationsText
  if (props.kind === 'general' && !(props.initial?.kind === 'general' && props.initial.subcategory === 'Acessório')) {
    candidate.modifications = String(draft.value.modificationsText ?? '')
      .split(',').map((modification) => modification.trim()).filter(Boolean)
  }
  if (String(candidate.imageUrl ?? '').trim()) candidate.imageUrl = String(candidate.imageUrl).trim()
  else delete candidate.imageUrl
  if (candidate.damageType !== 'paranormal') delete candidate.paranormalSubtype
  const parsed = AgentInventoryItemSchema.safeParse(candidate)
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Revise os campos do item.'
    return
  }
  error.value = ''
  emit('save', parsed.data)
}
</script>

<template>
  <form class="max-h-[70vh] space-y-4 overflow-y-auto pr-1" @submit.prevent="submit">
    <h3 class="text-base font-semibold">{{ title }}</h3>
    <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Nome
      <input v-model="draft.name" required class="field" />
    </label>

    <template v-if="kind === 'weapon'">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Proficiência
        <select v-model="draft.proficiency" required class="field"><option value="">Selecione uma perícia</option><option v-for="id in SKILL_IDS" :key="id" :value="id">{{ SKILL_DEFINITIONS[id].name }}</option></select>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Tipo
          <select v-model="draft.weaponType" class="field"><option v-for="item in weaponTypeOptions" :key="item[0]" :value="item[0]">{{ item[1] }}</option></select>
        </label>
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Empunhadura
          <select v-model="draft.grip" class="field"><option value="light">Leve</option><option value="one-handed">Uma mão</option><option value="two-handed">Duas mãos</option></select>
        </label>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Dano<input v-model="draft.damage" placeholder="2d8+3" class="field" /></label>
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Dano secundário<input v-model="draft.secondaryDamage" placeholder="Opcional" class="field" /></label>
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Crítico<input v-model.number="draft.critical" type="number" min="2" max="20" class="field" /></label>
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Multiplicador<input v-model.number="draft.multiplier" type="number" min="2" class="field" /></label>
      </div>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Tipo de dano
        <select v-model="draft.damageType" class="field"><option value="">Selecione</option><option v-for="item in damageTypes" :key="item[0]" :value="item[0]">{{ item[1] }}</option></select>
      </label>
      <label v-if="draft.damageType === 'paranormal'" class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Subtipo paranormal
        <select v-model="draft.paranormalSubtype" class="field"><option v-for="element in elements" :key="element.id" :value="element.id">{{ element.label }}</option></select>
      </label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Alcance
        <select v-model="draft.range" class="field"><option v-for="item in ranges" :key="item[0]" :value="item[0]">{{ item[1] }}</option></select>
      </label>
      <fieldset v-if="initial" class="space-y-2"><legend class="text-xs text-[var(--color-text-secondary)]">Modificações</legend>
        <label v-for="mod in baseModifications" :key="mod.id" class="mr-3 inline-flex items-center gap-2 text-xs"><input type="checkbox" :checked="(draft.modifications as string[]).includes(mod.id)" @change="toggleModification(mod.id, ($event.target as HTMLInputElement).checked)" />{{ mod.label }}</label>
        <div v-if="draft.weaponType === 'firearm'" class="pt-2"><label v-for="mod in firearmModifications" :key="mod.id" class="mr-3 inline-flex items-center gap-2 text-xs"><input type="checkbox" :checked="(draft.modifications as string[]).includes(mod.id)" @change="toggleModification(mod.id, ($event.target as HTMLInputElement).checked)" />{{ mod.label }}</label></div>
        <div class="pt-2"><p class="text-xs text-[var(--color-text-secondary)]">Maldições</p><label v-for="curse in weaponCurses" :key="curse.id" class="mr-3 inline-flex items-center gap-2 text-xs" :title="curse.summary"><input type="checkbox" :checked="(draft.modifications as string[]).includes(curse.id)" @change="toggleModification(curse.id, ($event.target as HTMLInputElement).checked)" />{{ curse.name }}</label></div>
      </fieldset>
    </template>

    <template v-else-if="kind === 'ammunition'">
      <label v-if="initial" class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Modificações
        <select multiple v-model="draft.modifications" class="field min-h-20"><option v-for="mod in ammunitionModifications" :key="mod.id" :value="mod.id">{{ mod.label }}</option></select>
      </label>
    </template>

    <template v-else-if="kind === 'protection'">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Defesa<input v-model.number="draft.defense" type="number" class="field" /></label>
      <label class="flex items-center gap-2 text-sm"><input v-model="draft.equipped" type="checkbox" />Equipado</label>
      <fieldset v-if="initial" class="space-y-2"><legend class="text-xs text-[var(--color-text-secondary)]">Modificações</legend><label v-for="mod in protectionModifications" :key="mod.id" class="mr-3 inline-flex items-center gap-2 text-xs"><input type="checkbox" :checked="(draft.modifications as string[]).includes(mod.id)" @change="toggleModification(mod.id, ($event.target as HTMLInputElement).checked)" />{{ mod.label }}</label><div class="pt-2"><p class="text-xs text-[var(--color-text-secondary)]">Maldições</p><label v-for="curse in protectionCurses" :key="curse.id" class="mr-3 inline-flex items-center gap-2 text-xs" :title="curse.summary"><input type="checkbox" :checked="(draft.modifications as string[]).includes(curse.id)" @change="toggleModification(curse.id, ($event.target as HTMLInputElement).checked)" />{{ curse.name }}</label></div></fieldset>
    </template>

    <template v-else-if="kind === 'general'">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Etiqueta<input v-model="draft.tag" class="field" /></label>
      <template v-if="initial && initial.subcategory === 'Acessório'"><fieldset class="space-y-2"><legend class="text-xs text-[var(--color-text-secondary)]">Modificações</legend><label v-for="mod in accessoryModifications" :key="mod.id" class="mr-3 inline-flex items-center gap-2 text-xs" :title="mod.summary"><input type="checkbox" :checked="(draft.modifications as string[]).includes(mod.id)" @change="toggleModification(mod.id, ($event.target as HTMLInputElement).checked)" />{{ mod.label }}</label><div class="pt-2"><p class="text-xs text-[var(--color-text-secondary)]">Maldições</p><label v-for="curse in accessoryCurses" :key="curse.id" class="mr-3 inline-flex items-center gap-2 text-xs" :title="curse.summary"><input type="checkbox" :checked="(draft.modifications as string[]).includes(curse.id)" @change="toggleModification(curse.id, ($event.target as HTMLInputElement).checked)" />{{ curse.name }}</label></div></fieldset></template>
      <label v-else-if="initial" class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Modificações (texto livre)<input v-model="draft.modificationsText" class="field" /></label>
    </template>

    <template v-else>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Elemento
        <select v-model="draft.element" required class="field"><option value="">Selecione</option><option v-for="element in cursedElements" :key="element.id" :value="element.id">{{ element.label }}</option></select>
      </label>
    </template>

    <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Categoria
      <select v-model="draft.category" class="field"><option v-for="category in categories" :key="category" :value="category">{{ category }}</option></select>
    </label>
    <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Espaços<input v-model.number="draft.spaces" type="number" min="0" class="field" /></label>
    <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Imagem (URL opcional)<input v-model="draft.imageUrl" type="url" class="field" /></label>
    <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Descrição<textarea :value="String(draft.description ?? '')" rows="3" class="field" @input="draft.description = ($event.target as HTMLTextAreaElement).value" /></label>
    <p v-if="error" role="alert" class="text-sm text-red-400">{{ error }}</p>
    <div class="flex justify-end gap-2"><BaseButton type="button" variant="ghost" @click="emit('cancel')">Cancelar</BaseButton><BaseButton type="submit">{{ initial ? 'Salvar item' : 'Adicionar item' }}</BaseButton></div>
  </form>
</template>

<style scoped>
@reference "../../../../assets/main.css";
.field { @apply rounded border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white outline-none focus:border-primary; }
</style>
