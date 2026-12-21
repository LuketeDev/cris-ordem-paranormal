<script setup lang="ts">
import { computed, ref } from 'vue'
import { AgentAbilitySchema } from '@/modules/agents/domain/agent-content.schema'
import { ChevronDown } from '@lucide/vue'
import {
  copyAbilityOccurrence,
  createOccurrenceId,
  removeOccurrence,
  replaceOccurrence,
} from '@/modules/agents/domain/agent-content.factory'
import type { Agent } from '@/modules/agents/domain/agent.types'
import type {
  AgentAbility,
  AgentAbilityCategory,
} from '@/modules/agents/domain/agent-content.types'
import {
  searchAbilityCatalog,
  type AbilityCatalogEntry,
} from '@/modules/agents/data/ability-catalog'
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseModal from '@/shared/components/ui/BaseModal.vue'
const props = defineProps<{ agent: Agent }>()
const emit = defineEmits<{ abilities: [value: AgentAbility[]] }>()
const query = ref('')
const modal = ref(false)
const catalogTab = ref<'catalog' | 'mine'>('catalog')
const formOpen = ref(false)
const editing = ref(false)
const error = ref('')
const catalogQuery = ref('')
const catalogCategory = ref<AgentAbilityCategory>('combatant')
const paranormalElement = ref<
  'all' | 'general' | 'knowledge' | 'energy' | 'death' | 'blood' | 'fear'
>('all')
const categories: { value: AgentAbilityCategory; label: string }[] = [
  { value: 'combatant', label: 'Combatente' },
  { value: 'specialist', label: 'Especialista' },
  { value: 'occultist', label: 'Ocultista' },
  { value: 'origin', label: 'Origens' },
  { value: 'paranormal-power', label: 'Poderes Paranormais' },
]
const draft = ref<AgentAbility>(blank())
const visible = computed(() =>
  props.agent.abilities
    .filter((ability) =>
      ability.name
        .toLocaleLowerCase('pt-BR')
        .includes(query.value.trim().toLocaleLowerCase('pt-BR')),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
)
const catalogEntries = computed(() => {
  const entries = searchAbilityCatalog(catalogCategory.value, catalogQuery.value)
  return catalogCategory.value !== 'paranormal-power' || paranormalElement.value === 'all'
    ? entries
    : entries.filter((entry) =>
        entry.element === paranormalElement.value,
      )
})
const personalEntries = computed(() =>
  props.agent.abilities
    .filter((ability) =>
      ability.name
        .toLocaleLowerCase('pt-BR')
        .includes(catalogQuery.value.trim().toLocaleLowerCase('pt-BR')),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
)
type ParanormalElement = keyof typeof paranormalElementStyles

function getAbilityElement(
  ability: AgentAbility | AbilityCatalogEntry,
): ParanormalElement | undefined {
  if (ability.category !== 'paranormal-power') return undefined

  const element = ability.element
  if (element && element in paranormalElementStyles) {
    return element as ParanormalElement
  }

  const catalogEntry = searchAbilityCatalog('paranormal-power', '').find(
    (entry) =>
      ('catalogId' in ability && entry.catalogId === ability.catalogId) ||
      entry.id === ability.id ||
      entry.name.localeCompare(ability.name, 'pt-BR') === 0,
  )

  const catalogElement = catalogEntry?.element
  return catalogElement && catalogElement in paranormalElementStyles
    ? (catalogElement as ParanormalElement)
    : undefined
}

const paranormalElementStyles = {
  knowledge: {
    label: 'Conhecimento',
    color: '#D9A91A',
  },
  energy: {
    label: 'Energia',
    color: '#9228DF',
  },
  death: {
    label: 'Morte',
    color: '#55545C',
  },
  blood: {
    label: 'Sangue',
    color: '#B52222',
  },
  fear: {
    label: 'Medo',
    color: '#666666',
  },
} as const
function blank(): AgentAbility {
  return { id: createOccurrenceId(), name: 'Nova Habilidade', description: '' }
}
function openNew() {
  editing.value = false
  draft.value = blank()
  error.value = ''
  formOpen.value = true
  modal.value = true
}
function edit(item: AgentAbility) {
  editing.value = true
  draft.value = structuredClone(item)
  error.value = ''
  formOpen.value = true
  modal.value = true
}
function save() {
  const parsed = AgentAbilitySchema.safeParse(draft.value)
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Revise os campos.'
    return
  }
  emit(
    'abilities',
    editing.value
      ? replaceOccurrence(props.agent.abilities, parsed.data)
      : [...props.agent.abilities, parsed.data],
  )
  modal.value = false
}
function addCatalogEntry(entry: AbilityCatalogEntry) {
  if (!entry.availableIn.includes(catalogCategory.value)) return
  const occurrence = copyAbilityOccurrence({
    id: entry.id,
    catalogId: entry.catalogId,
    sourceVersion: entry.sourceVersion,
    name: entry.name,
    category: entry.category,
    recordType: entry.recordType,
    ...(entry.associatedClass ? { associatedClass: entry.associatedClass } : {}),
    ...(entry.element ? { element: entry.element as AgentAbility['element'] } : {}),
    description: entry.description,
  })
  const parsed = AgentAbilitySchema.safeParse(occurrence)
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Não foi possível adicionar esta habilidade.'
    return
  }
  emit('abilities', [...props.agent.abilities, parsed.data])
  error.value = ''
}
function addPersonalEntry(entry: AgentAbility) {
  emit('abilities', [...props.agent.abilities, copyAbilityOccurrence(entry)])
}
</script>
<template>
  <section role="tabpanel" aria-label="Habilidades" class="flex flex-col gap-4">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-bold">Habilidades</h2>
      <div class="flex gap-2">
        <input
          v-model="query"
          aria-label="Buscar habilidades"
          placeholder="Buscar..."
          class="field"
        /><BaseButton @click="openNew">Criar habilidade</BaseButton
        ><BaseButton
          variant="secondary"
          @click="((modal = true), (formOpen = false), (catalogTab = 'catalog'))"
          >Adicionar do catálogo</BaseButton
        >
      </div>
    </header>
    <p
      v-if="!visible.length"
      role="status"
      class="rounded border border-dashed border-[var(--color-border)] p-6 text-center text-sm text-[var(--color-text-secondary)]"
    >
      Nenhuma habilidade cadastrada.
    </p>
    <ul class="flex flex-col gap-2">
      <li
        v-for="ability in visible"
        :key="ability.id"
        class="rounded-md border border-[var(--color-border)] bg-surface"
      >
        <details class="group">
          <summary
            class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden"
          >
            <ChevronDown
              class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
            /><img
              v-if="ability.imageUrl"
              :src="ability.imageUrl"
              :alt="`Imagem de ${ability.name}`"
              class="size-9 rounded object-cover"
            /><span class="min-w-0 flex-1 font-semibold">{{ ability.name }}</span
            ><span
              v-if="ability.category || ability.track || ability.associatedOrigin"
              class="text-right text-xs text-[var(--color-text-muted)]"
              >{{ categories.find((c) => c.value === ability.category)?.label
              }}<template v-if="ability.track"> · Trilha: {{ ability.track }}</template
              ><template v-else-if="ability.associatedOrigin">
                · Origem: {{ ability.associatedOrigin }}</template
              ></span
            >
          </summary>
          <div class="border-t border-[var(--color-border)] px-3 pb-3 pt-3">
            <span
              v-if="ability.category === 'paranormal-power' && getAbilityElement(ability)"
              class="mb-2 inline-flex rounded px-2 py-1 text-xs font-bold text-white"
              :style="{
                backgroundColor: paranormalElementStyles[getAbilityElement(ability)!].color,
              }"
            >
              {{ paranormalElementStyles[getAbilityElement(ability)!].label }}
            </span>
            <p
              v-if="ability.description"
              class="whitespace-pre-wrap text-sm text-[var(--color-text-secondary)]"
            >
              {{ ability.description }}
            </p>
            <p
              v-if="ability.requirements?.length"
              class="mt-2 text-xs text-[var(--color-text-muted)]"
            >
              Pré-requisitos: {{ ability.requirements.join('; ') }}
            </p>
            <p
              v-if="
                ability.costPE !== undefined || ability.action || ability.duration || ability.range
              "
              class="mt-1 text-xs text-[var(--color-text-muted)]"
            >
              {{
                [
                  ability.costPE !== undefined ? `PE: ${ability.costPE}` : '',
                  ability.action ? `Ação: ${ability.action}` : '',
                  ability.duration ? `Duração: ${ability.duration}` : '',
                  ability.range ? `Alcance: ${ability.range}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </p>
            <div class="mt-3 flex gap-2">
              <BaseButton size="sm" variant="secondary" @click="edit(ability)">Editar</BaseButton
              ><BaseButton
                size="sm"
                variant="ghost"
                @click="emit('abilities', removeOccurrence(agent.abilities, ability.id))"
                >Remover</BaseButton
              >
            </div>
          </div>
        </details>
      </li>
    </ul>
    <BaseModal
      v-model="modal"
      :title="
        formOpen ? (editing ? 'Editar habilidade' : 'Nova habilidade') : 'Adicionar habilidade'
      "
      :close-on-backdrop="false"
    >
      <form v-if="formOpen" class="grid gap-3" @submit.prevent="save">
        <label class="field-label">Nome<input v-model="draft.name" required class="field" /></label
        ><label class="field-label"
          >Categoria<select v-model="draft.category" class="field">
            <option :value="undefined">Sem categoria</option>
            <option v-for="category in categories" :key="category.value" :value="category.value">
              {{ category.label }}
            </option>
          </select></label
        ><label class="field-label"
          >Imagem URL<input v-model="draft.imageUrl" type="url" class="field" /></label
        ><label class="field-label"
          >Descrição<textarea v-model="draft.description" required rows="5" class="field" />
        </label>
        <p class="text-xs text-[var(--color-text-muted)]">
          A descrição aceita texto simples. Formatação rica poderá ser habilitada quando um editor
          compatível estiver disponível.
        </p>
        <p v-if="error" role="alert" class="text-sm text-red-400">{{ error }}</p>
        <div class="flex justify-end gap-2">
          <BaseButton type="button" variant="ghost" @click="modal = false">Cancelar</BaseButton
          ><BaseButton type="submit">Salvar</BaseButton>
        </div>
      </form>
      <template v-else
        ><div class="mb-4 flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="catalogTab === 'catalog'"
            class="tab transition-colors"
            :class="catalogTab === 'catalog' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
            @click="catalogTab = 'catalog'"
          >
            Habilidades</button
          ><button
            type="button"
            role="tab"
            :aria-selected="catalogTab === 'mine'"
            class="tab transition-colors"
            :class="catalogTab === 'mine' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
            @click="catalogTab = 'mine'"
          >
            Minhas Habilidades
          </button>
        </div>
        <template v-if="catalogTab === 'catalog'"
          ><div
            class="mb-3 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Categorias do catálogo de habilidades"
          >
            <button
              v-for="category in categories"
              :key="category.value"
              type="button"
              role="tab"
              :aria-selected="catalogCategory === category.value"
              class="tab transition-colors"
              :class="catalogCategory === category.value ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
              @click="catalogCategory = category.value"
            >
              {{ category.label }}
            </button>
          </div>
          <div
            v-if="catalogCategory === 'paranormal-power'"
            class="mb-3 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Elementos dos poderes paranormais"
          >
            <button
              v-for="element in [
                { id: 'all', label: 'Todos' },
                { id: 'general', label: 'Gerais' },
                { id: 'knowledge', label: 'Conhecimento' },
                { id: 'energy', label: 'Energia' },
                { id: 'death', label: 'Morte' },
                { id: 'blood', label: 'Sangue' },
              ]"
              :key="element.id"
              type="button"
              role="tab"
              :aria-selected="paranormalElement === element.id"
              class="tab transition-colors"
              :class="
                paranormalElement === element.id
                  ? 'border-purple-500 bg-purple-900/40 text-white'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'
              "
              @click="paranormalElement = element.id as typeof paranormalElement"
            >
              {{ element.label }}
            </button>
          </div>
          <input
            v-model="catalogQuery"
            aria-label="Buscar no catálogo de habilidades"
            placeholder="Buscar nesta categoria..."
            class="field mb-3"
          />
          <p class="mb-3 text-xs text-[var(--color-text-muted)]">
            {{ catalogEntries.length }} registros do livro-base v1.3 nesta categoria.
          </p>
          <ul class="max-h-[55vh] space-y-2 overflow-y-auto">
            <li
              v-for="entry in catalogEntries"
              :key="entry.id"
              class="rounded border border-[var(--color-border)]"
            >
              <details class="group">
                <summary
                  class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden"
                >
                  <ChevronDown
                    class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
                  /><span class="min-w-0 flex-1 font-medium">{{ entry.name }}</span
                  ><span
                    v-if="entry.associatedClass"
                    class="text-right text-xs text-[var(--color-text-muted)]"
                    >{{
                      entry.associatedClass
                        ? categories.find((c) => c.value === entry.associatedClass)?.label
                        : ''
                    }}</span
                  ><BaseButton
                    size="sm"
                    :aria-label="`Adicionar ${entry.name}`"
                    @click.stop="addCatalogEntry(entry)"
                    >+</BaseButton
                  >
                </summary>
                <div class="border-t border-[var(--color-border)] px-3 py-3">
                  <span
                    v-if="entry.category === 'paranormal-power' && getAbilityElement(entry)"
                    class="mb-2 inline-flex rounded px-2 py-1 text-xs font-bold text-white"
                    :style="{
                      backgroundColor: paranormalElementStyles[getAbilityElement(entry)!].color,
                    }"
                  >
                    {{ paranormalElementStyles[getAbilityElement(entry)!].label }}
                  </span>

                  <p v-if="entry.description" class="whitespace-pre-line text-sm">
                    {{ entry.description }}
                  </p>

                  <p class="mt-1 text-[10px] text-[var(--color-text-muted)]">Livro-base v1.3</p>
                </div>
              </details>
            </li>
            <li
              v-if="!catalogEntries.length"
              role="status"
              class="rounded border border-dashed border-[var(--color-border)] p-5 text-center text-sm"
            >
              Nenhuma habilidade nesta categoria.
            </li>
          </ul></template
        >
        <template v-else
          ><input
            v-model="catalogQuery"
            aria-label="Buscar minhas habilidades"
            placeholder="Buscar..."
            class="field mb-3"
          />
          <p
            v-if="!personalEntries.length"
            role="status"
            class="mb-3 text-sm text-[var(--color-text-secondary)]"
          >
            Suas habilidades adicionadas à ficha aparecem aqui.
          </p>
          <ul class="max-h-[55vh] space-y-2 overflow-y-auto">
            <li
              v-for="entry in personalEntries"
              :key="entry.id"
              class="rounded border border-[var(--color-border)]"
            >
              <details class="group">
                <summary
                  class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden"
                >
                  <ChevronDown
                    class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
                  />
                  <span class="min-w-0 flex-1 font-medium">{{ entry.name }}</span><BaseButton
                    size="sm"
                    :aria-label="`Adicionar cópia de ${entry.name}`"
                    @click.stop="addPersonalEntry(entry)"
                    >+</BaseButton
                  >
                </summary>
                <div class="border-t border-[var(--color-border)] px-3 py-3">
                  <span
                    v-if="entry.category === 'paranormal-power' && getAbilityElement(entry)"
                    class="mb-2 inline-flex rounded px-2 py-1 text-xs font-bold text-white"
                    :style="{
                      backgroundColor: paranormalElementStyles[getAbilityElement(entry)!].color,
                    }"
                  >
                    {{ paranormalElementStyles[getAbilityElement(entry)!].label }}
                  </span>

                  <p v-if="entry.description" class="whitespace-pre-line text-sm">
                    {{ entry.description }}
                  </p>

                  <p class="mt-1 text-[10px] text-[var(--color-text-muted)]">Livro-base v1.3</p>
                </div>
              </details>
            </li>
          </ul>
          <div class="mt-3">
            <BaseButton @click="openNew">Criar habilidade personalizada</BaseButton>
          </div></template
        >
        <p v-if="error" role="alert" class="mt-3 text-sm text-red-400">{{ error }}</p></template
      >
    </BaseModal>
  </section>
</template>
<style scoped>
@reference "../../../../assets/main.css";
.field {
  @apply w-full rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white outline-none focus:border-primary;
}
.field-label {
  @apply flex flex-col gap-1 text-xs text-[var(--color-text-secondary)];
}
.tab {
  @apply rounded-md border border-[var(--color-border)] px-3 py-2 text-sm;
}
</style>
