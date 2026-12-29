<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown } from '@lucide/vue'

import BaseButton from '@/shared/components/ui/BaseButton.vue'
import { getEnhancement } from '@/modules/agents/data/enhancement-catalog'
import {
  getCatalogPropertyEntries,
  getDamageTypeLabel,
  getEquipmentCategoryLabel,
  getInventoryKindLabel,
  getParanormalElementLabel,
  getSkillLabel,
  getWeaponGripLabel,
  getWeaponTypeLabel,
  getAttackRangeLabel,
} from '@/modules/agents/domain/presentation'
import BaseModal from '@/shared/components/ui/BaseModal.vue'
import InventoryItemForm from './InventoryItemForm.vue'
import {
  createOccurrenceId,
  createCombatActionFromWeapon,
  removeCombatActionOccurrence,
  removeInventoryOccurrence,
  replaceOccurrence,
} from '@/modules/agents/domain/agent-content.factory'
import { canCarryInventoryItem, getInventoryCapacity, getInventoryItemsByCategory, getManualInventoryDetails } from '@/modules/agents/domain/inventory.calculations'
import type { Agent } from '@/modules/agents/domain/agent.types'
import type { SkillId } from '@/modules/agents/domain/agent.types'
import type { AgentCombatAction, AgentInventoryItem, EquipmentCategory, InventoryDetails, InventoryKind, ItemCategory } from '@/modules/agents/domain/agent-content.types'
import { ITEM_CATALOG, ITEM_CATALOG_SECTIONS, type ItemCatalogEntry, type CatalogSection } from '@/modules/agents/data/item-catalog'

const props = defineProps<{ agent: Agent }>()
const emit = defineEmits<{
  inventory: [items: AgentInventoryItem[]]
  attacks: [items: AgentCombatAction[]]
  details: [details: InventoryDetails]
}>()

const categories: { id: InventoryKind | 'all'; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'ammunition', label: 'Munições' },
  { id: 'protection', label: 'Proteções' },
  { id: 'general', label: 'Geral' },
  { id: 'cursed', label: 'Itens Amaldiçoados' },
]
const selectedCategory = ref<InventoryKind | 'all'>('all')
const search = ref('')
const expandedIds = ref(new Set<string>())
const modalOpen = ref(false)
const modalTab = ref<'official' | 'mine'>('official')
const formOpen = ref(false)
const editingItem = ref<AgentInventoryItem | null>(null)
const formKey = ref(0)
const itemError = ref('')
const catalogSearch = ref('')
const catalogSelections = ref<Record<string, string>>({})

const details = computed(() => getManualInventoryDetails(props.agent.inventoryDetails))
const capacity = computed(() => getInventoryCapacity(props.agent.inventory, props.agent.attributes.strength))
const visibleItems = computed(() => getInventoryItemsByCategory(
  props.agent.inventory,
  selectedCategory.value,
  search.value,
))
const catalogSectionsForCategory: Record<InventoryKind, CatalogSection[]> = {
  weapon: ['weapon'],
  ammunition: ['ammunition'],
  protection: ['protection'],
  general: ['general'],
  cursed: ['cursed-special'],
}
const catalogEntries = computed(() => {
  const allowed = selectedCategory.value === 'all' ? Object.values(catalogSectionsForCategory).flat() : catalogSectionsForCategory[selectedCategory.value]
  const query = catalogSearch.value.trim().toLocaleLowerCase('pt-BR')
  return ITEM_CATALOG.filter((item) => allowed.includes(item.section)
    && (!query || `${item.name} ${item.subcategory}`.toLocaleLowerCase('pt-BR').includes(query)))
})
const catalogCategoryLabel = computed(() => selectedCategory.value === 'all'
  ? 'Todas as categorias'
  : ITEM_CATALOG_SECTIONS.find((section) => section.id === catalogSectionsForCategory[selectedCategory.value as InventoryKind][0])?.label ?? 'Categoria')
function catalogEntryCanBeAdded(
  record: ItemCatalogEntry,
): record is ItemCatalogEntry & { equipmentCategory: Exclude<ItemCatalogEntry['equipmentCategory'], 'unknown'>; spaces: Exclude<ItemCatalogEntry['spaces'], 'unknown'> } {
  const dynamicCategory = record.properties.categoryByRitualCircle === true
  if ((record.equipmentCategory === 'unknown' && !dynamicCategory) || record.spaces === 'unknown') return false
  if (record.section === 'weapon') return record.id !== 'coronhada'
    && typeof record.properties.proficiencySkill === 'string'
    && typeof record.properties.weaponType === 'string'
    && typeof record.properties.grip === 'string'
    && typeof record.properties.damage === 'string'
  if (record.section === 'modification' || record.section === 'cursed-modification') return false
  if (record.section === 'cursed-special') return Boolean(record.element)
return ['ammunition', 'protection', 'general'].includes(record.section)
}

function parseCritical(value: string | number | undefined): { critical: number; multiplier: number } {
  if (typeof value === 'number') return { critical: value, multiplier: 2 }
  const raw = String(value ?? '20/×2')
  const match = raw.match(/(\d+)?\s*[/·]?\s*[×x](\d+)/i)
  return { critical: match?.[1] ? Number(match[1]) : 20, multiplier: match ? Number(match[2]) : 2 }
}

function updateDetails(field: keyof InventoryDetails, value: string | number): void {
  const next = { ...details.value }
  if (field === 'itemLimits') return
  Object.assign(next, { [field]: value })
  emit('details', next)
}

function updateItemLimit(category: ItemCategory, value: number): void {
  if (!Number.isFinite(value)) return
  emit('details', { ...details.value, itemLimits: { ...details.value.itemLimits, [category]: value } })
}

function openAddModal(): void {
  editingItem.value = null
  modalTab.value = 'official'
  formOpen.value = false
  itemError.value = ''
  catalogSearch.value = ''
  catalogSelections.value = {}
  modalOpen.value = true
}

function addCatalogEntry(record: ItemCatalogEntry): void {
  if (!catalogEntryCanBeAdded(record)) return
  const categoryByCircle = record.properties.categoryByRitualCircle === true
  const category = categoryByCircle ? catalogSelections.value[`${record.id}:circle`] : record.equipmentCategory
  const elementChoices = record.properties.elementOptions
  const configuredElement = Array.isArray(elementChoices) ? catalogSelections.value[record.id] : undefined
  if (categoryByCircle && !category) { itemError.value = 'Selecione o círculo do ritual para definir a categoria do selo.'; return }
  if (Array.isArray(elementChoices) && !configuredElement) { itemError.value = 'Selecione o elemento desta variante.'; return }
  if (category === 'unknown' || !category) return
  const elementLabels: Record<string, string> = { knowledge: 'Conhecimento', energy: 'Energia', death: 'Morte', blood: 'Sangue' }
  const common = {
    id: createOccurrenceId(), name: configuredElement ? record.name.replace('(Elemento)', elementLabels[configuredElement] ?? configuredElement) : record.name, spaces: record.spaces === 'none' ? 0 : record.spaces,
    description: record.summary,
    catalogId: record.id, catalogVersion: '1.3', ...(record.sourcePage !== undefined ? { catalogPage: record.sourcePage } : {}),
    subcategory: record.subcategory, catalogProperties: { ...structuredClone(record.properties), ...(configuredElement ? { configuredElement } : {}) },
  }
  let item: AgentInventoryItem
  if (record.section === 'weapon') {
    const critical = parseCritical(typeof record.properties.critical === 'string' || typeof record.properties.critical === 'number' ? record.properties.critical : undefined)
    const damageByHandling = record.properties.damageByHandling
    const damage = String(record.properties.damage).split('/')[0]!
    item = {
      ...common, kind: 'weapon', category: category as EquipmentCategory, proficiency: record.properties.proficiencySkill as SkillId,
      weaponType: record.properties.weaponType as 'melee' | 'firearm' | 'shot',
      proficiencyGroup: record.properties.proficiencyGroup as 'simple' | 'tactical' | 'heavy',
      attackTypes: (record.properties.attackTypes as string[] | undefined)?.map((type) =>
        type === 'ranged' ? 'shot' : type,
      ) as ('melee' | 'thrown' | 'shot' | 'fire')[] | undefined,
      grip: record.properties.grip as 'light' | 'one-handed' | 'two-handed', agile: record.properties.agile === true,
      damage, secondaryDamage: '', critical: critical.critical, multiplier: critical.multiplier,
      damageType: (record.properties.damageType === 'cut' ? 'cutting' : record.properties.damageType) as 'ballistic' | 'cutting' | 'electricity' | 'fire' | 'cold' | 'impact' | 'mental' | 'paranormal' | 'piercing' | 'chemical',
      range: record.properties.range as 'melee' | 'short' | 'medium' | 'long' | 'extreme', modifications: [],
      catalogProperties: { ...structuredClone(record.properties), ...(damageByHandling ? { damageByHandling } : {}) },
    }
  } else if (record.section === 'ammunition') {
    const compatibility = record.properties.compatibleWith
    item = {
      ...common,
      description: typeof compatibility === 'string' ? `${record.summary} Compatível com: ${compatibility}.` : record.summary,
      kind: 'ammunition', category: category as EquipmentCategory, modifications: [],
    }
  } else if (record.section === 'protection') {
    item = { ...common, kind: 'protection', category: category as EquipmentCategory, defense: Number(record.properties.defenseBonus ?? record.properties.defense ?? 0), modifications: [], equipped: false }
  } else if (record.section === 'cursed-special' && record.element) {
    item = {
      ...common,
      kind: 'cursed',
      category: category as EquipmentCategory,
      element: record.element,
      countsAsCurse: true,
    }
  } else if (record.section === 'general') {
    item = { ...common, kind: 'general', category: category as EquipmentCategory, tag: record.subcategory, modifications: [] }
  } else {
    itemError.value = 'Os campos desta entrada ainda precisam ser conferidos na fonte v1.3.'
    return
  }
  if (!canCarryInventoryItem(props.agent.inventory, item, props.agent.attributes.strength)) {
    itemError.value = `Este item excede a capacidade máxima (${capacity.value.maximumCapacity} espaços).`
    return
  }
  emit('inventory', [...props.agent.inventory, structuredClone(item)])
  itemError.value = ''
}

function editItem(item: AgentInventoryItem): void {
  editingItem.value = item
  formOpen.value = true
  modalTab.value = 'mine'
  itemError.value = ''
  modalOpen.value = true
}

function saveItem(item: AgentInventoryItem): void {
  itemError.value = ''
  if (editingItem.value) {
    emit('inventory', replaceOccurrence(props.agent.inventory, item))
    modalOpen.value = false
    return
  }

  if (!canCarryInventoryItem(props.agent.inventory, item, props.agent.attributes.strength)) {
    itemError.value = `Este item excede a capacidade máxima (${capacity.value.maximumCapacity} espaços).`
    return
  }
  emit('inventory', [...props.agent.inventory, item])
  formKey.value += 1
}

function toggleExpanded(id: string): void {
  const next = new Set(expandedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedIds.value = next
}

function deleteItem(item: AgentInventoryItem): void {
  const result = removeInventoryOccurrence(props.agent.inventory, props.agent.attacks, item.id)
  emit('inventory', result.inventory)
  if (result.attacks !== props.agent.attacks) emit('attacks', result.attacks)
  itemError.value = ''
}

function toggleCombatLink(item: Extract<AgentInventoryItem, { kind: 'weapon' }>, checked: boolean): void {
  if (checked) {
    const action = createCombatActionFromWeapon(item)
    emit('inventory', props.agent.inventory.map((candidate) => candidate.id === item.id
      ? { ...item, combatActionId: action.id }
      : candidate,
    ))
    emit('attacks', [...props.agent.attacks, action])
    return
  }
  if (!item.combatActionId) return
  const result = removeCombatActionOccurrence(props.agent.inventory, props.agent.attacks, item.combatActionId)
  emit('inventory', result.inventory)
  emit('attacks', result.attacks)
}

function toggleEquipped(item: Extract<AgentInventoryItem, { kind: 'protection' }>, equipped: boolean): void {
  emit('inventory', props.agent.inventory.map((candidate) => candidate.id === item.id
    ? { ...item, equipped }
    : candidate,
  ))
}

function summary(item: AgentInventoryItem): string {
  if (item.kind === 'weapon') return `${item.damage || 'Sem dano'} · ${item.range}`
  if (item.kind === 'ammunition') return `Categoria ${item.category} · ${item.spaces} espaços`
  if (item.kind === 'protection') return `Defesa +${item.defense} · ${item.spaces} espaços`
  if (item.kind === 'general') return `${item.tag || 'Item geral'} · ${item.spaces} espaços`
  return `${item.element} · ${item.spaces} espaços`
}

function modificationNames(item: AgentInventoryItem): string[] {
  return 'modifications' in item
    ? item.modifications.map((modification) => getEnhancement(modification)?.name ?? 'Modificação não identificada')
    : []
}

</script>

<template>
  <section role="tabpanel" aria-label="Inventário" class="flex flex-col gap-6">
    <header class="grid gap-4 rounded-md border border-[var(--color-border)] bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Prestígio<input :value="details.prestige" class="field" @input="updateDetails('prestige', ($event.target as HTMLInputElement).value)" /></label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Patente<select :value="details.rank" class="field" @change="updateDetails('rank', ($event.target as HTMLSelectElement).value)"><option value="mundano">Mundano</option><option value="recruit">Recruta</option><option value="operator">Operador</option><option value="special-operations-agent">Agente especial</option><option value="operations-officer">Oficial de operações</option><option value="elite-agent">Agente de elite</option></select></label>
      <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Limite de Crédito<select :value="details.creditLimit" class="field" @change="updateDetails('creditLimit', ($event.target as HTMLSelectElement).value)"><option value="low">Baixo</option><option value="medium">Médio</option><option value="high">Alto</option><option value="unlimited">Ilimitado</option></select></label>
      <div class="rounded border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm">
        <div class="text-xs text-[var(--color-text-muted)]">Carga / capacidade normal</div>
        <strong>{{ capacity.currentLoad }}/{{ capacity.normalCapacity }}</strong><span class="ml-2 text-xs text-[var(--color-text-muted)]">máx. {{ capacity.maximumCapacity }}</span>
      </div>
      <label v-for="category in (['I', 'II', 'III', 'IV'] as const)" :key="category" class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Limite de itens {{ category }}<input type="number" :value="details.itemLimits[category]" class="field" @input="updateItemLimit(category, ($event.target as HTMLInputElement).valueAsNumber)" /></label>
    </header>

    <aside v-if="capacity.overloaded" role="status" class="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
      Sobrecarga: −{{ capacity.defensePenalty }} Defesa, −{{ capacity.affectedSkillPenalty }} em testes de perícias afetadas pela carga e −{{ capacity.movementPenalty }}m de deslocamento.
    </aside>

    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap gap-2" role="tablist" aria-label="Categorias de inventário">
        <button v-for="category in categories" :key="category.id" type="button" role="tab" :aria-selected="selectedCategory === category.id" class="tab transition-colors" :class="selectedCategory === category.id ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'" @click="selectedCategory = category.id">{{ category.label }}</button>
      </div>
      <div class="flex gap-2">
        <input v-model="search" aria-label="Buscar nesta categoria" placeholder="Buscar..." class="field min-w-40" />
        <BaseButton @click="openAddModal">Adicionar item</BaseButton>
      </div>
    </div>

    <p v-if="!visibleItems.length" role="status" class="rounded-md border border-dashed border-[var(--color-border)] bg-surface p-8 text-center text-sm text-[var(--color-text-secondary)]">Nenhum item nesta categoria.</p>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="item in visibleItems" :key="item.id" class="rounded-md border border-[var(--color-border)] bg-surface">
        <div class="flex items-start gap-3 p-4">
          <img v-if="item.imageUrl" :src="item.imageUrl" :alt="`Imagem de ${item.name}`" class="size-14 rounded object-cover" />
          <div class="min-w-0 flex-1">
            <h3 class="truncate font-semibold">{{ item.name }}</h3>
            <p class="mt-1 text-xs text-[var(--color-text-secondary)]">{{ summary(item) }}</p>
          </div>
          <label v-if="item.kind === 'protection'" class="flex items-center gap-2 text-xs"><input type="checkbox" :checked="item.equipped" :aria-label="`Equipar ${item.name}`" @change="toggleEquipped(item, ($event.target as HTMLInputElement).checked)" />Equipado</label>
          <label v-if="item.kind === 'weapon'" class="flex items-center gap-2 text-xs"><input type="checkbox" :checked="Boolean(item.combatActionId)" :aria-label="`Usar ${item.name} em combate`" @change="toggleCombatLink(item, ($event.target as HTMLInputElement).checked)" />Em combate</label>
          <button type="button" :aria-expanded="expandedIds.has(item.id)" :aria-label="`Expandir ${item.name}`" class="rounded border border-[var(--color-border)] px-2 py-1 text-sm" @click="toggleExpanded(item.id)">{{ expandedIds.has(item.id) ? '−' : '+' }}</button>
        </div>
        <div v-if="expandedIds.has(item.id)" class="border-t border-[var(--color-border)] px-4 py-4 text-sm">
          <dl class="grid gap-2 sm:grid-cols-2">
            <div><dt class="text-xs text-[var(--color-text-muted)]">Tipo</dt><dd>{{ getInventoryKindLabel(item.kind) }}</dd></div>
            <div><dt class="text-xs text-[var(--color-text-muted)]">Categoria / espaços</dt><dd>{{ 'category' in item ? getEquipmentCategoryLabel(item.category) : '—' }} · {{ item.spaces }}</dd></div>
            <template v-if="item.kind === 'weapon'">
              <div><dt class="text-xs text-[var(--color-text-muted)]">Proficiência / tipo</dt><dd>{{ getSkillLabel(item.proficiency) }} · {{ getWeaponTypeLabel(item.weaponType) }} · {{ getWeaponGripLabel(item.grip) }}</dd></div>
              <div><dt class="text-xs text-[var(--color-text-muted)]">Dano / crítico</dt><dd>{{ item.damage }}<span v-if="item.secondaryDamage"> + {{ item.secondaryDamage }}</span> · {{ item.critical }}/×{{ item.multiplier }} · {{ getDamageTypeLabel(item.damageType) }}</dd></div>
              <div><dt class="text-xs text-[var(--color-text-muted)]">Alcance</dt><dd>{{ getAttackRangeLabel(item.range) }}</dd></div>
            </template>
            <template v-else-if="item.kind === 'protection'"><div><dt class="text-xs text-[var(--color-text-muted)]">Defesa</dt><dd>+{{ item.defense }} · {{ item.equipped ? 'Equipado' : 'Não equipado' }}</dd></div></template>
            <template v-else-if="item.kind === 'general'"><div><dt class="text-xs text-[var(--color-text-muted)]">Etiqueta</dt><dd>{{ item.tag || '—' }}</dd></div><div v-if="item.modifications.length"><dt class="text-xs text-[var(--color-text-muted)]">Modificações</dt><dd>{{ item.modifications.join(', ') }}</dd></div></template>
            <template v-else-if="item.kind === 'ammunition'"><div><dt class="text-xs text-[var(--color-text-muted)]">Modificações</dt><dd>{{ modificationNames(item).join(', ') || '—' }}</dd></div></template>
            <template v-else><div><dt class="text-xs text-[var(--color-text-muted)]">Elemento</dt><dd>{{ item.element === 'varia' ? 'Vária' : getParanormalElementLabel(item.element) }}</dd></div></template>
            <div v-if="(item.kind === 'weapon' || item.kind === 'protection') && modificationNames(item).length" class="sm:col-span-2"><dt class="text-xs text-[var(--color-text-muted)]">Modificações</dt><dd>{{ modificationNames(item).join(', ') }}</dd></div>
            <div v-if="item.description" class="sm:col-span-2"><dt class="text-xs text-[var(--color-text-muted)]">Descrição</dt><dd class="whitespace-pre-wrap">{{ item.description }}</dd></div>
          </dl>
          <div class="mt-4 flex gap-2"><BaseButton size="sm" variant="secondary" @click="editItem(item)">Editar</BaseButton><BaseButton size="sm" variant="ghost" @click="deleteItem(item)">Remover</BaseButton></div>
        </div>
      </li>
    </ul>
    <p v-if="itemError" role="alert" class="text-sm text-red-400">{{ itemError }}</p>

    <BaseModal v-model="modalOpen" :title="editingItem ? 'Editar item' : 'Adicionar item'" :close-on-backdrop="false">
      <div class="mb-3 flex flex-col gap-3">
        <div role="tablist" aria-label="Catálogo de itens" class="flex flex-wrap items-center gap-2">
          <button type="button" role="tab" :aria-selected="modalTab === 'official'" class="tab transition-colors" :class="modalTab === 'official' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'" @click="modalTab = 'official'; formOpen = false">Itens oficiais</button>
          <button type="button" role="tab" :aria-selected="modalTab === 'mine'" class="tab transition-colors" :class="modalTab === 'mine' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'" @click="modalTab = 'mine'; formOpen = false">Meus Itens</button>
        </div>
        <div role="tablist" aria-label="Filtrar itens por categoria" class="flex flex-wrap items-center gap-2">
          <span class="field-label">Categoria</span>
          <button v-for="category in categories" :key="category.id" type="button" role="tab" :aria-selected="selectedCategory === category.id" class="tab transition-colors" :class="selectedCategory === category.id ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'" @click="selectedCategory = category.id; catalogSearch = ''; catalogSelections = {}">
            {{ category.label }}
          </button>
        </div>
      </div>
      <template v-if="formOpen">
        <InventoryItemForm :key="formKey" :kind="selectedCategory === 'all' ? 'weapon' : selectedCategory" :initial="editingItem" @save="saveItem" @cancel="formOpen = false; editingItem = null" />
      </template>
      <div v-else-if="modalTab === 'official'" class="space-y-3">
        <label class="block text-xs text-[var(--color-text-secondary)]">Buscar nesta categoria
          <input v-model="catalogSearch" aria-label="Buscar no catálogo oficial" class="field mt-1 w-full" />
        </label>
        <p class="text-xs text-[var(--color-text-muted)]">{{ catalogCategoryLabel }} · {{ catalogEntries.length }} registros fornecidos para v1.3</p>
        <ul class="max-h-[55vh] space-y-2 overflow-y-auto">
          <li v-for="record in catalogEntries" :key="record.id" class="rounded border border-[var(--color-border)]">
            <details class="group">
              <summary class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
                <ChevronDown
                    class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
                  />
                <span class="min-w-0 flex-1 font-medium">{{ record.name }}</span>
                <span v-if="record.subcategory || record.equipmentCategory !== 'unknown' || record.spaces !== 'unknown'" class="text-right text-xs text-[var(--color-text-muted)]">{{ record.subcategory }}<template v-if="record.equipmentCategory !== 'unknown'"> · Cat. {{ record.equipmentCategory }}</template><template v-if="record.spaces !== 'unknown'"> · {{ record.spaces === 'none' ? 'sem espaços' : `${record.spaces} espaços` }}</template></span>
                <BaseButton size="sm" :disabled="!catalogEntryCanBeAdded(record)" :aria-label="`Adicionar ${record.name}`" @click.stop="addCatalogEntry(record)">+</BaseButton>
              </summary>
              <div class="border-t border-[var(--color-border)] px-3 py-3 text-xs">
                <p v-if="record.summary" class="text-sm">{{ record.summary }}</p>
                <label v-if="Array.isArray(record.properties.elementOptions)" class="mt-2 flex max-w-xs flex-col gap-1">Elemento da variante<select v-model="catalogSelections[record.id]" class="field"><option value="">Selecione</option><option v-for="element in record.properties.elementOptions" :key="element" :value="element">{{ ({ knowledge: 'Conhecimento', energy: 'Energia', death: 'Morte', blood: 'Sangue' } as Record<string, string>)[element] }}</option></select></label>
                <label v-if="record.properties.categoryByRitualCircle" class="mt-2 flex max-w-xs flex-col gap-1">Círculo do ritual<select v-model="catalogSelections[`${record.id}:circle`]" class="field"><option value="">Selecione</option><option value="I">1º círculo · categoria I</option><option value="II">2º círculo · categoria II</option><option value="III">3º círculo · categoria III</option><option value="IV">4º círculo · categoria IV</option></select></label>
                <ul v-if="getCatalogPropertyEntries(record.properties).length" class="mt-2 space-y-1"><li v-for="property in getCatalogPropertyEntries(record.properties)" :key="property.label"><span class="font-medium">{{ property.label }}:</span> {{ property.value }}</li></ul><p v-if="record.element">Elemento: {{ record.element === 'varia' ? 'Vária' : getParanormalElementLabel(record.element) }}</p><p v-if="record.pending.length" class="mt-1 text-amber-300">Pendente: {{ record.pending.join('; ') }}.</p><p v-if="record.sourcePage" class="mt-1 text-[10px] text-[var(--color-text-muted)]">Livro-base v1.3, p. {{ record.sourcePage }}</p>
              </div>
            </details>
          </li>
        </ul>
        <BaseButton variant="secondary" @click="formOpen = true; editingItem = null; itemError = ''">Criar item personalizado</BaseButton>
      </div>
      <div v-else class="space-y-4 rounded border border-dashed border-[var(--color-border)] p-5 text-center">
        <p role="status" class="text-sm text-[var(--color-text-secondary)]">O catálogo pessoal de Homebrew ainda não está conectado.</p>
        <BaseButton @click="formOpen = true; editingItem = null; itemError = ''">Criar item personalizado</BaseButton>
      </div>
      <p v-if="itemError" role="alert" class="mt-3 text-sm text-red-400">{{ itemError }}</p>
    </BaseModal>
  </section>
</template>

<style scoped>
@reference "../../../../assets/main.css";
.field { @apply rounded border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white outline-none focus:border-primary; }
.field-label { @apply flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]; }
.tab { @apply rounded-md border border-[var(--color-border)] px-3 py-2 text-sm; }
</style>
