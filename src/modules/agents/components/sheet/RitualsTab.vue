<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

import { ChevronDown, Dices, X } from '@lucide/vue'

import { AgentRitualSchema } from '@/modules/agents/domain/agent-content.schema'

import {
  copyRitualOccurrence,
  createOccurrenceId,
  removeOccurrence,
  replaceOccurrence,
} from '@/modules/agents/domain/agent-content.factory'

import { ritualCatalog } from '@/modules/agents/data/ritual-catalog'

import { getAutomaticRitualDifficulty } from '@/modules/agents/domain/ritual.calculations'

import type { Agent } from '@/modules/agents/domain/agent.types'

import type {
  AgentRitual,
  RitualCircle,
  RitualElement,
  RitualExecution,
  RitualRange,
} from '@/modules/agents/domain/agent-content.types'

import BaseButton from '@/shared/components/ui/BaseButton.vue'

import BaseModal from '@/shared/components/ui/BaseModal.vue'

type RitualRollType = 'normal' | 'disciple' | 'true'

const props = defineProps<{ agent: Agent }>()

const emit = defineEmits<{
  rituals: [value: AgentRitual[]]

  ritualDifficultyModifier: [value: number]
}>()

const query = ref('')

const modal = ref(false)

const tab = ref<'catalog' | 'mine'>('catalog')

const formOpen = ref(false)

const editing = ref(false)

const error = ref('')
const rollResults = ref<Record<string, string>>({})
const rollLabels: Record<RitualRollType, string> = {
  normal: 'Normal',
  disciple: 'Discente',
  true: 'Verdadeiro',
}
const elementFilter = ref('all')

const circleFilter = ref('all')

const elements: { value: RitualElement; label: string }[] = [
  { value: 'knowledge', label: 'Conhecimento' },

  { value: 'energy', label: 'Energia' },

  { value: 'death', label: 'Morte' },

  { value: 'blood', label: 'Sangue' },

  { value: 'fear', label: 'Medo' },

  { value: 'varia', label: 'Varia' },
]

const circles: { value: RitualCircle; label: string }[] = [
  { value: '1', label: '1º' },

  { value: '2', label: '2º' },

  { value: '3', label: '3º' },

  { value: '4', label: '4º' },
]

const executions: { value: RitualExecution; label: string }[] = [
  { value: 'free', label: 'Livre' },

  { value: 'movement', label: 'Movimento' },

  { value: 'reaction', label: 'Reação' },

  { value: 'standard', label: 'Padrão' },

  { value: 'full-round', label: 'Completa' },

  { value: 'minutes', label: 'Minutos' },

  { value: 'hours', label: 'Horas' },

  { value: 'days', label: 'Dias' },
]

const ranges: { value: RitualRange; label: string }[] = [
  { value: 'personal', label: 'Pessoal' },

  { value: 'touch', label: 'Toque' },

  { value: 'short', label: 'Curto' },

  { value: 'medium', label: 'Médio' },

  { value: 'long', label: 'Longo' },

  { value: 'extreme', label: 'Extremo' },

  { value: 'unlimited', label: 'Ilimitado' },
]

const automaticDt = computed(() =>
  getAutomaticRitualDifficulty(props.agent.nex, props.agent.attributes.presence),
)

const finalDt = computed(() => automaticDt.value + (props.agent.ritualDifficultyModifier ?? 0))

const ritualDt = ref(finalDt.value)

watch(finalDt, (value) => {
  ritualDt.value = value
})

const catalogVisible = computed(() =>
  ritualCatalog

    .filter(
      (r) =>
        (elementFilter.value === 'all' || r.element === elementFilter.value) &&
        (circleFilter.value === 'all' || r.circle === circleFilter.value) &&
        r.name.toLocaleLowerCase('pt-BR').includes(query.value.trim().toLocaleLowerCase('pt-BR')),
    )

    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
)

const visible = computed(() =>
  props.agent.rituals

    .filter((r) =>
      r.name.toLocaleLowerCase('pt-BR').includes(query.value.trim().toLocaleLowerCase('pt-BR')),
    )

    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
)

const draft = ref<AgentRitual>(blank())

interface RitualRollToast {
  ritualName: string
  type: RitualRollType
  expression: string
  detail: string
  total: number
}

const rollToast = ref<RitualRollToast | null>(null)

let toastTimeout: ReturnType<typeof setTimeout> | undefined

function getRollExpression(ritual: AgentRitual, type: RitualRollType): string {
  switch (type) {
    case 'normal':
      return ritual.dice ?? ''
    case 'disciple':
      return ritual.diceDisciple ?? ''
    case 'true':
      return ritual.diceTrue ?? ''
  }
}

function blank(): AgentRitual {
  return {
    id: createOccurrenceId(),

    name: '',

    element: 'knowledge',

    circle: '1',

    execution: 'standard',

    range: 'personal',

    area: '',

    target: '',

    duration: '',

    description: '',

    resistance: '',

    dice: '',

    diceDisciple: '',

    diceTrue: '',
  }
}
function edit(item?: AgentRitual) {
  editing.value = !!item

  draft.value = item ? structuredClone(item) : blank()

  error.value = ''

  formOpen.value = true

  modal.value = true
}

function save() {
  const parsed = AgentRitualSchema.safeParse(draft.value)

  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Revise os campos.'

    return
  }

  emit(
    'rituals',

    editing.value
      ? replaceOccurrence(props.agent.rituals, parsed.data)
      : [...props.agent.rituals, parsed.data],
  )

  modal.value = false
}

function addFromCatalog(item: (typeof ritualCatalog)[number]) {
  const { catalogId: _catalogId, sourcePage: _sourcePage, ...ritual } = item

  const occurrence = copyRitualOccurrence({ ...ritual, id: createOccurrenceId() })

  emit('rituals', [...props.agent.rituals, occurrence])
}

function saveDt() {
  if (!Number.isInteger(ritualDt.value)) return

  emit('ritualDifficultyModifier', ritualDt.value - automaticDt.value)
}

/** Rola expressões no formato NdS, aceitando múltiplos dados e modificadores. */
function rollDice(expression: string): { total: number; detail: string } | null {
  const normalized = expression.toLowerCase().replace(/\s+/g, '')
  if (!normalized) return null

  const tokens = normalized.match(/[+-]?[^+-]+/g)
  if (!tokens || tokens.join('') !== normalized) return null

  let total = 0
  const details: string[] = []

  for (const token of tokens) {
    const sign = token.startsWith('-') ? -1 : 1
    const term = token.replace(/^[+-]/, '')
    const diceMatch = term.match(/^(\d*)d(\d+)$/)

    if (diceMatch) {
      const count = diceMatch[1] ? Number(diceMatch[1]) : 1
      const sides = Number(diceMatch[2])

      if (
        !Number.isInteger(count) ||
        !Number.isInteger(sides) ||
        count < 1 ||
        count > 100 ||
        sides < 2 ||
        sides > 1000
      ) {
        return null
      }

      const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1)

      const subtotal = rolls.reduce((sum, value) => sum + value, 0) * sign
      total += subtotal

      details.push(`${sign < 0 ? '-' : ''}[${rolls.join(', ')}]`)

      continue
    }

    if (!/^\d+$/.test(term)) return null

    const modifier = Number(term) * sign
    total += modifier

    details.push(`${modifier >= 0 ? '+' : '-'}${Math.abs(modifier)}`)
  }

  return { total, detail: details.join(' ') }
}

function rollRitual(ritual: AgentRitual, type: RitualRollType) {
  const expression = getRollExpression(ritual, type)
  const result = rollDice(expression)

  if (!result) return

  if (toastTimeout) clearTimeout(toastTimeout)

  rollToast.value = {
    ritualName: ritual.name,
    type,
    expression,
    detail: result.detail,
    total: result.total,
  }

  toastTimeout = setTimeout(() => {
    rollToast.value = null
    toastTimeout = undefined
  }, 5000)
}

function dismissRollToast() {
  if (toastTimeout) {
    clearTimeout(toastTimeout)
    toastTimeout = undefined
  }

  rollToast.value = null
}

onUnmounted(() => {
  if (toastTimeout) clearTimeout(toastTimeout)
})

function isRollable(expression?: string) {
  if (!expression) return false

  const normalized = expression.toLowerCase().replace(/\s+/g, '')
  const tokens = normalized.match(/[+-]?[^+-]+/g)

  if (!tokens || tokens.join('') !== normalized) return false

  return tokens.every((token) => {
    const term = token.replace(/^[+-]/, '')
    const diceMatch = term.match(/^(\d*)d(\d+)$/)

    if (diceMatch) {
      const count = diceMatch[1] ? Number(diceMatch[1]) : 1
      const sides = Number(diceMatch[2])

      return count >= 1 && count <= 100 && sides >= 2 && sides <= 1000
    }

    return /^\d+$/.test(term)
  })
}
</script>

<template>
  <section role="tabpanel" aria-label="Rituais" class="flex flex-col gap-4">
    <header
      class="grid gap-4 rounded border border-[var(--color-border)] bg-surface p-4 sm:grid-cols-[1fr_auto]"
    >
      <div>
        <h2 class="font-bold">DT de Rituais</h2>

        <p class="text-xs text-[var(--color-text-muted)]">
          O valor editado mantém seu ajuste manual quando a DT automática muda.
        </p>
      </div>

      <label class="field-label"
        >DT final<input v-model.number="ritualDt" type="number" class="field" @change="saveDt"
      /></label>
    </header>

    <header class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-bold">Rituais</h2>

      <div class="flex flex-wrap gap-2">
        <input
          v-model="query"
          aria-label="Buscar rituais"
          placeholder="Buscar..."
          class="field"
        /><BaseButton @click="edit()">Criar ritual</BaseButton
        ><BaseButton
          variant="secondary"
          @click="((modal = true), (formOpen = false), (tab = 'catalog'))"
          >Adicionar do catálogo</BaseButton
        >
      </div>
    </header>

    <p
      v-if="!visible.length"
      role="status"
      class="rounded border border-dashed border-[var(--color-border)] p-6 text-center text-sm text-[var(--color-text-secondary)]"
    >
      Nenhum ritual cadastrado.
    </p>

    <ul class="flex flex-col gap-2">
      <li
        v-for="ritual in visible"
        :key="ritual.id"
        class="overflow-hidden rounded-md border border-[var(--color-border)] bg-[#1e1e1e]"
      >
        <details class="ritual-card group">
          <summary
            class="ritual-card__summary flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"
          >
            <ChevronDown
              class="size-5 shrink-0 text-purple-500 transition-transform duration-200 group-open:rotate-180"
            />

            <span class="min-w-0 flex-1 font-semibold text-white">
              {{ ritual.name }}
            </span>

            <div class="flex flex-wrap items-center justify-end gap-1.5">
              <template v-for="type in ['normal', 'disciple', 'true'] as const" :key="type">
                <button
                  v-if="isRollable(getRollExpression(ritual, type))"
                  type="button"
                  class="dice-roller"
                  :title="`Rolar ${rollLabels[type]}`"
                  :aria-label="`Rolar ${rollLabels[type]}: ${getRollExpression(ritual, type)}`"
                  @click.stop="rollRitual(ritual, type)"
                >
                  <Dices class="size-4 shrink-0" />
                  <span>{{ getRollExpression(ritual, type) }}</span>
                  <span class="text-purple-400">
                    {{ type === 'normal' ? '' : type === 'disciple' ? 'D' : 'V' }}
                  </span>
                </button>
              </template>
            </div>
          </summary>

          <div class="mx-4 border-t border-purple-600"></div>

          <div class="grid gap-4 px-4 pb-3 pt-4 sm:grid-cols-[minmax(0,1fr)_128px]">
            <div class="min-w-0">
              <div class="mb-4">
                <span
                  class="inline-flex rounded-sm bg-purple-800 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-white"
                >
                  {{ elements.find((e) => e.value === ritual.element)?.label }} {{ ritual.circle }}
                </span>
              </div>

              <dl class="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                <template
                  v-for="field in [
                    {
                      label: 'Execução',
                      value: executions.find((e) => e.value === ritual.execution)?.label,
                    },
                    {
                      label: 'Alcance',
                      value: ranges.find((r) => r.value === ritual.range)?.label,
                    },
                    { label: 'Área', value: ritual.area },
                    { label: 'Alvo', value: ritual.target },
                    { label: 'Duração', value: ritual.duration },
                    { label: 'Resistência', value: ritual.resistance },
                  ]"
                  :key="field.label"
                >
                  <div v-if="field.value" class="leading-5">
                    <dt class="inline font-medium text-purple-400">{{ field.label }}:</dt>
                    <dd class="ml-1 inline text-white">{{ field.value }}</dd>
                  </div>
                </template>
              </dl>

              <p
                v-if="ritual.description"
                class="whitespace-pre-line text-sm leading-relaxed text-white"
              >
                {{ ritual.description }}
              </p>

              <div class="mt-4 flex flex-col gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <template v-for="type in ['normal', 'disciple', 'true'] as const" :key="type">
                    <button
                      v-if="isRollable(getRollExpression(ritual, type))"
                      type="button"
                      class="dice-roller"
                      :aria-label="`Rolar ${rollLabels[type]}`"
                      @click.stop="rollRitual(ritual, type)"
                    >
                      <Dices class="size-4 shrink-0" />
                      <span>{{ rollLabels[type] }}</span>
                      <span class="text-purple-400">
                        {{ getRollExpression(ritual, type) }}
                      </span>
                    </button>
                  </template>
                </div>
              </div>
            </div>

            <img
              v-if="ritual.imageUrl"
              :src="ritual.imageUrl"
              :alt="`Imagem de ${ritual.name}`"
              class="mx-auto max-h-32 w-32 self-start object-contain sm:mx-0"
            />
          </div>

          <div class="flex items-center justify-between px-4 pb-3 pt-1 text-xs">
            <BaseButton
              size="sm"
              variant="ghost"
              class="!px-0 !text-red-400 hover:!text-red-300"
              @click="emit('rituals', removeOccurrence(agent.rituals, ritual.id))"
            >
              Remover
            </BaseButton>
            <BaseButton
              size="sm"
              variant="ghost"
              class="!px-0 !text-green-500 hover:!text-green-400"
              @click="edit(ritual)"
            >
              Editar
            </BaseButton>
          </div>
        </details>
      </li>
    </ul>
    <BaseModal
      v-model="modal"
      :title="formOpen ? (editing ? 'Editar ritual' : 'Novo ritual') : 'Adicionar ritual'"
      :close-on-backdrop="false"
      ><form
        v-if="formOpen"
        class="grid max-h-[70vh] gap-3 overflow-y-auto sm:grid-cols-2"
        @submit.prevent="save"
      >
        <label class="field-label sm:col-span-2"
          >Nome<input v-model="draft.name" required class="field" /></label
        ><label class="field-label"
          >Elemento<select v-model="draft.element" class="field">
            <option v-for="e in elements" :key="e.value" :value="e.value">{{ e.label }}</option>
          </select></label
        ><label class="field-label"
          >Círculo<select v-model="draft.circle" class="field">
            <option v-for="c in circles" :key="c.value" :value="c.value">{{ c.label }}</option>
          </select></label
        ><label class="field-label"
          >Execução<select v-model="draft.execution" class="field">
            <option v-for="e in executions" :key="e.value" :value="e.value">{{ e.label }}</option>
          </select></label
        ><label class="field-label"
          >Alcance<select v-model="draft.range" class="field">
            <option v-for="r in ranges" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select></label
        ><label
          v-for="field in [
            'area',

            'target',

            'duration',

            'resistance',

            'dice',

            'diceDisciple',

            'diceTrue',
          ] as const"
          :key="field"
          class="field-label"
          >{{
            {
              area: 'Área',

              target: 'Alvo',

              duration: 'Duração',

              resistance: 'Resistência',

              dice: 'Dados',

              diceDisciple: 'Dados Discente',

              diceTrue: 'Dados Verdadeiro',
            }[field]
          }}<input v-model="draft[field]" class="field" /></label
        ><label class="field-label"
          >Imagem URL<input v-model="draft.imageUrl" type="url" class="field" /></label
        ><label class="field-label sm:col-span-2"
          >Descrição<textarea v-model="draft.description" required rows="4" class="field" />
        </label>

        <p v-if="error" role="alert" class="text-sm text-red-400 sm:col-span-2">{{ error }}</p>

        <div class="flex justify-end gap-2 sm:col-span-2">
          <BaseButton type="button" variant="ghost" @click="modal = false">Cancelar</BaseButton
          ><BaseButton type="submit">Salvar</BaseButton>
        </div>
      </form>

      <template v-else
        ><div class="mb-3 flex gap-2" role="tablist">
          <button
            class="tab transition-colors"
            role="tab"
            :aria-selected="tab === 'catalog'"
            :class="tab === 'catalog' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
            @click="tab = 'catalog'"
          >
            Rituais</button
          ><button class="tab transition-colors" role="tab" :aria-selected="tab === 'mine'" :class="tab === 'mine' ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'" @click="tab = 'mine'">
            Meus Rituais
          </button>
        </div>

        <div class="mb-3 flex flex-col gap-3">
          <div role="tablist" aria-label="Filtrar rituais por elemento" class="flex flex-wrap items-center gap-2">
            <span class="field-label">Elemento</span>
            <button
              v-for="element in [{ value: 'all', label: 'Todos' }, ...elements]"
              :key="element.value"
              type="button"
              role="tab"
              :aria-selected="elementFilter === element.value"
              class="tab transition-colors"
              :class="elementFilter === element.value ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
              @click="elementFilter = element.value"
            >
              {{ element.label }}
            </button>
          </div>
          <div role="tablist" aria-label="Filtrar rituais por círculo" class="flex flex-wrap items-center gap-2">
            <span class="field-label">Círculo</span>
            <button
              v-for="circle in [{ value: 'all', label: 'Todos' }, ...circles]"
              :key="circle.value"
              type="button"
              role="tab"
              :aria-selected="circleFilter === circle.value"
              class="tab transition-colors"
              :class="circleFilter === circle.value ? 'border-purple-500 bg-purple-900/40 text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-purple-500/60'"
              @click="circleFilter = circle.value"
            >
              {{ circle.label }}
            </button>
          </div>
        </div>

        <div v-if="tab === 'catalog'" class="max-h-[52vh] space-y-2 overflow-y-auto">
          <article
            v-for="item in catalogVisible"
            :key="item.catalogId"
            class="overflow-hidden rounded-md border border-[var(--color-border)] bg-[#1e1e1e]"
          >
            <details class="group">
              <summary
                class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"
              >
                <ChevronDown
                  class="size-4 shrink-0 text-purple-500 transition-transform group-open:rotate-180"
                />

                <span class="min-w-0 flex-1 font-semibold">{{ item.name }}</span>

                <span v-if="item.element || item.circle" class="text-right text-xs text-purple-400"
                  >{{ elements.find((e) => e.value === item.element)?.label
                  }}<template v-if="item.circle"> · {{ item.circle }}º círculo</template></span
                >

                <BaseButton size="sm" @click.stop="addFromCatalog(item)">+</BaseButton>
              </summary>

              <p
                v-if="item.description"
                class="whitespace-pre-line mx-4 border-t border-purple-600 px-0 py-3 text-sm text-white"
              >
                {{ item.description }}
              </p>
            </details>
          </article>

          <p
            v-if="!catalogVisible.length"
            class="p-4 text-center text-sm text-[var(--color-text-muted)]"
          >
            Nenhum ritual encontrado.
          </p>
        </div>

        <div v-else class="grid gap-2">
          <p class="text-sm text-[var(--color-text-secondary)]">
            Seus rituais personalizados são gerenciados pela ficha.
          </p>

          <BaseButton @click="edit()">Criar ritual personalizado</BaseButton>
        </div></template
      ></BaseModal
    >
  </section>
  <Transition
    enter-active-class="transition-all duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-3"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition-all duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-3"
  >
    <div
      v-if="rollToast"
      class="fixed bottom-5 right-5 z-[100] w-[min(320px,calc(100vw-2rem))] border border-purple-600 bg-[#1e1e1e] shadow-2xl"
      role="status"
      aria-live="polite"
    >
      <div class="flex items-center justify-between border-b border-purple-600 px-3 py-2">
        <span class="font-bold text-white">
          {{ rollToast.ritualName }}
        </span>

        <button
          type="button"
          class="text-white transition-colors hover:text-purple-400"
          aria-label="Fechar resultado"
          @click="dismissRollToast"
        >
          <X class="size-5" />
        </button>
      </div>

      <div class="flex items-center gap-4 px-4 py-3">
        <Dices class="size-10 shrink-0 text-purple-600" />

        <div class="min-w-0 flex-1">
          <p class="mb-1 text-xs text-[var(--color-text-muted)]">
            {{ rollLabels[rollToast.type] }}
          </p>

          <p class="break-all text-sm text-[var(--color-text-secondary)]">
            {{ rollToast.detail }}
          </p>

          <p class="text-xs text-purple-400">
            {{ rollToast.expression }}
          </p>
        </div>

        <div class="text-3xl font-bold tabular-nums text-white">
          {{ rollToast.total }}
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
@reference "../../../../assets/main.css";

.ritual-card__summary {
  min-height: 52px;
}

.ritual-card__summary::-webkit-details-marker {
  display: none;
}

.dice-roller {
  @apply inline-flex items-center gap-1.5 rounded-sm border border-purple-700 bg-purple-950/70 px-2 py-1 text-xs font-medium text-purple-200 transition-colors hover:border-purple-400 hover:bg-purple-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400;
}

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
