<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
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
    effect: '',
    resistance: '',
    dice: '',
    diceDisciple: '',
    diceTrue: '',
    description: '',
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
        class="rounded border border-[var(--color-border)] bg-surface"
      >
        <details class="group">
          <summary
            class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden"
          >
            <ChevronDown
              class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
            />
            <img
              v-if="ritual.imageUrl"
              :src="ritual.imageUrl"
              :alt="`Imagem de ${ritual.name}`"
              class="size-9 rounded object-cover"
            />
            <span class="min-w-0 flex-1 font-semibold">{{ ritual.name }}</span>
            <span
              v-if="ritual.element || ritual.circle || ritual.range"
              class="text-right text-xs text-[var(--color-text-muted)]"
              >{{ elements.find((e) => e.value === ritual.element)?.label
              }}<template v-if="ritual.circle"> · {{ ritual.circle }}º círculo</template
              ><template v-if="ritual.range">
                · {{ ranges.find((r) => r.value === ritual.range)?.label }}</template
              ></span
            >
          </summary>
          <div class="border-t border-[var(--color-border)] px-3 pb-3 pt-3">
            <p
              v-if="ritual.description"
              class="whitespace-pre-wrap text-sm text-[var(--color-text-secondary)]"
            >
              {{ ritual.description }}
            </p>
            <dl class="mt-2 grid gap-1 text-xs text-[var(--color-text-muted)] sm:grid-cols-2">
              <template
                v-for="field in [
                  {
                    label: 'Execução',
                    value: executions.find((e) => e.value === ritual.execution)?.label,
                  },
                  { label: 'Área', value: ritual.area },
                  { label: 'Alvo', value: ritual.target },
                  { label: 'Duração', value: ritual.duration },
                  { label: 'Efeito', value: ritual.effect },
                  { label: 'Resistência', value: ritual.resistance },
                  { label: 'Dados', value: ritual.dice },
                  { label: 'Discente', value: ritual.diceDisciple },
                  { label: 'Verdadeiro', value: ritual.diceTrue },
                ]"
                :key="field.label"
              >
                <div v-if="field.value">
                  <dt class="inline font-semibold">{{ field.label }}:</dt>
                  <dd class="inline">{{ field.value }}</dd>
                </div>
              </template>
            </dl>
            <div class="mt-3 flex gap-2">
              <BaseButton size="sm" variant="secondary" @click="edit(ritual)">Editar</BaseButton
              ><BaseButton
                size="sm"
                variant="ghost"
                @click="emit('rituals', removeOccurrence(agent.rituals, ritual.id))"
                >Remover</BaseButton
              >
            </div>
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
            'effect',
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
              effect: 'Efeito',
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
            class="tab"
            role="tab"
            :aria-selected="tab === 'catalog'"
            @click="tab = 'catalog'"
          >
            Rituais</button
          ><button class="tab" role="tab" :aria-selected="tab === 'mine'" @click="tab = 'mine'">
            Meus Rituais
          </button>
        </div>
        <div class="mb-3 grid grid-cols-2 gap-2">
          <label class="field-label"
            >Elemento<select v-model="elementFilter" class="field">
              <option value="all">Todos</option>
              <option v-for="e in elements" :key="e.value" :value="e.value">{{ e.label }}</option>
            </select></label
          ><label class="field-label"
            >Círculo<select v-model="circleFilter" class="field">
              <option value="all">Todos</option>
              <option v-for="c in circles" :key="c.value" :value="c.value">{{ c.label }}</option>
            </select></label
          >
        </div>
        <div v-if="tab === 'catalog'" class="max-h-[52vh] space-y-2 overflow-y-auto">
          <article
            v-for="item in catalogVisible"
            :key="item.catalogId"
            class="rounded border border-[var(--color-border)] bg-surface"
          >
            <details class="group">
              <summary
                class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden"
              >
                <ChevronDown
                  class="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:-rotate-90"
                />
                <span class="min-w-0 flex-1 font-semibold">{{ item.name }}</span>
                <span
                  v-if="item.element || item.circle"
                  class="text-right text-xs text-[var(--color-text-muted)]"
                  >{{ elements.find((e) => e.value === item.element)?.label
                  }}<template v-if="item.circle"> · {{ item.circle }}º círculo</template></span
                >
                <BaseButton size="sm" @click.stop="addFromCatalog(item)">+</BaseButton>
              </summary>
              <p
                v-if="item.description"
                class="border-t border-[var(--color-border)] px-3 py-3 text-sm text-[var(--color-text-secondary)]"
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
