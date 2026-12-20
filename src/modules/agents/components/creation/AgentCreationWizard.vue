<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import {
  agentService,
  getAgentCreationErrorMessage,
} from '@/modules/agents/services/agent.service'
import AgentAttributesStep from '@/modules/agents/components/creation/AgentAttributesStep.vue'
import AgentClassStep from '@/modules/agents/components/creation/AgentClassStep.vue'
import AgentCreationSteps from '@/modules/agents/components/creation/AgentCreationSteps.vue'
import AgentFinalStep from '@/modules/agents/components/creation/AgentFinalStep.vue'
import AgentOriginStep from '@/modules/agents/components/creation/AgentOriginStep.vue'
import { AGENT_ORIGINS } from '@/modules/agents/data/origins'
import {
  getAgentCreationDefaults,
  getCreationAttributePointsAvailable,
  INITIAL_ATTRIBUTES,
} from '@/modules/agents/domain/agent.defaults'
import { AgentCreationSchema } from '@/modules/agents/domain/agent.schema'
import type { Agent, AgentClass, AttributeId } from '@/modules/agents/domain/agent.types'
import BaseButton from '@/shared/components/ui/BaseButton.vue'

const emit = defineEmits<{
  created: [agent: Agent]
}>()

const router = useRouter()
const steps = ['Atributos', 'Origem', 'Classe', 'Toques Finais']
const activeStep = ref(0)
const attributes = reactive({ ...INITIAL_ATTRIBUTES })
const pointsAvailable = computed(() => getCreationAttributePointsAvailable(attributes))
const selectedOrigin = ref<string | null>(null)
const selectedClass = ref<AgentClass | null>(null)
const agentName = ref('')
const playerName = ref('')
const validationErrors = reactive<Record<string, string>>({})
const formError = ref('')
const outputReady = ref(false)
const saving = ref(false)

const originName = computed(
  () => AGENT_ORIGINS.find((origin) => origin.id === selectedOrigin.value)?.name ?? null,
)
const classDefaults = computed(() =>
  selectedClass.value ? getAgentCreationDefaults(selectedClass.value, attributes) : null,
)

function clearError(field?: string): void {
  if (field) delete validationErrors[field]
  else for (const key of Object.keys(validationErrors)) delete validationErrors[key]
  formError.value = ''
}

function changeAttribute(attribute: AttributeId, change: -1 | 1): void {
  if (outputReady.value) return

  const currentValue = attributes[attribute]
  if (change === 1) {
    if (currentValue >= 3 || pointsAvailable.value <= 0) return
    attributes[attribute] += 1
  } else {
    if (currentValue <= 0) return
    const anotherAttributeIsZero = Object.entries(attributes).some(
      ([id, value]) => id !== attribute && value === 0,
    )
    if (currentValue === 1 && anotherAttributeIsZero) return
    attributes[attribute] -= 1
  }

  clearError('attributes')
}

function selectOrigin(originId: string): void {
  if (outputReady.value) return
  selectedOrigin.value = originId
  clearError('origin')
}

function selectClass(characterClass: AgentClass): void {
  if (outputReady.value) return
  selectedClass.value = characterClass
  clearError('characterClass')
  activeStep.value = 3
}

function previousStep(): void {
  if (outputReady.value) return
  if (activeStep.value === 0) {
    void router.push({ name: 'agents' })
    return
  }
  activeStep.value -= 1
}

function nextStep(): void {
  if (activeStep.value < steps.length - 1) activeStep.value += 1
}

function selectStep(step: number): void {
  if (!outputReady.value && step >= 0 && step < steps.length) activeStep.value = step
}

async function create(): Promise<void> {
  if (saving.value || outputReady.value) return
  clearError()

  const request = {
    name: agentName.value,
    playerName: playerName.value,
    origin: selectedOrigin.value ?? '',
    characterClass: selectedClass.value,
    attributes: { ...attributes },
  }
  const result = AgentCreationSchema.omit({ ownerId: true }).safeParse(request)

  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? 'form')
      validationErrors[field] ??= issue.message
    }
    formError.value = 'Revise os campos destacados para criar o agente.'
    return
  }

  saving.value = true
  let agent: Agent
  try {
    agent = await agentService.create(result.data)
  } catch (error) {
    formError.value = getAgentCreationErrorMessage(error)
    return
  } finally {
    saving.value = false
  }

  emit('created', agent)
  outputReady.value = true
  try {
    await router.replace({ name: 'agents' })
  } catch {
    formError.value = 'Agente salvo. Não foi possível voltar à lista; navegue para Agentes pelo menu.'
  }
}
</script>

<template>
  <main class="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:py-10">
    <header>
      <h1 class="text-2xl font-bold text-white sm:text-3xl">Novo Agente</h1>
      <p class="mt-2 text-sm text-[var(--color-text-secondary)]">
        Monte os dados iniciais do seu agente em quatro etapas.
      </p>
    </header>

    <AgentCreationSteps
      :active-step="activeStep"
      :steps="steps"
      @select="selectStep"
    />

    <form class="rounded-lg border border-[var(--color-border-subtle)] bg-surface p-5 shadow-[var(--shadow-card)] sm:p-7" @submit.prevent="create">
      <AgentAttributesStep
        v-if="activeStep === 0"
        :attributes="attributes"
        :points-available="pointsAvailable"
        @change="changeAttribute"
      />
      <AgentOriginStep
        v-else-if="activeStep === 1"
        :selected-origin="selectedOrigin"
        @select="selectOrigin"
      />
      <AgentClassStep
        v-else-if="activeStep === 2"
        :selected-class="selectedClass"
        :attributes="attributes"
        @select="selectClass"
      />
      <AgentFinalStep
        v-else
        :agent-name="agentName"
        :player-name="playerName"
        :origin-name="originName"
        :character-class="selectedClass"
        :attributes="attributes"
        :resources="classDefaults?.resources ?? null"
        :errors="validationErrors"
        @update:agent-name="agentName = $event; clearError('name')"
        @update:player-name="playerName = $event; clearError('playerName')"
      />

      <p v-if="formError" role="alert" class="mt-5 text-sm text-red-400">{{ formError }}</p>
      <p v-if="validationErrors.origin" class="mt-2 text-sm text-red-400">{{ validationErrors.origin }}</p>
      <p v-if="validationErrors.characterClass" class="mt-2 text-sm text-red-400">{{ validationErrors.characterClass }}</p>
      <p v-if="validationErrors.attributes" class="mt-2 text-sm text-red-400">{{ validationErrors.attributes }}</p>

      <div v-if="outputReady" role="status" class="mt-6 rounded-md border border-primary/50 bg-primary/10 p-4 text-sm">
        Agente salvo com sucesso.
      </div>

      <footer class="mt-8 flex flex-col-reverse justify-between gap-3 border-t border-[var(--color-border)] pt-5 sm:flex-row">
        <BaseButton type="button" variant="ghost" :disabled="outputReady" @click="previousStep">
          {{ activeStep === 0 ? 'Cancelar' : 'Voltar' }}
        </BaseButton>

        <BaseButton
          v-if="activeStep < steps.length - 1"
          type="button"
          @click="nextStep"
        >Continuar</BaseButton>
        <BaseButton v-else type="submit" :disabled="saving || outputReady">
          {{ saving ? 'Salvando…' : 'Criar Agente' }}
        </BaseButton>
      </footer>
    </form>
  </main>
</template>
