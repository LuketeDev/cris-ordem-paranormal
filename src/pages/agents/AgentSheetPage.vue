<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AttributesSkillsTab from '@/modules/agents/components/sheet/AttributesSkillsTab.vue'
import CombatTab from '@/modules/agents/components/sheet/CombatTab.vue'
import DescriptionTab from '@/modules/agents/components/sheet/DescriptionTab.vue'
import InventoryTab from '@/modules/agents/components/sheet/InventoryTab.vue'
import AbilitiesTab from '@/modules/agents/components/sheet/AbilitiesTab.vue'
import RitualsTab from '@/modules/agents/components/sheet/RitualsTab.vue'
import AgentSheetHeader from '@/modules/agents/components/sheet/AgentSheetHeader.vue'
import AgentSheetTabs from '@/modules/agents/components/sheet/AgentSheetTabs.vue'
import {
  getAutomaticAgentResources,
  recalculateResourcesPreservingManualDeltas,
} from '@/modules/agents/domain/agent.calculations'
import { AgentSchema } from '@/modules/agents/domain/agent.schema'
import type {
  Agent,
  AgentChanges,
  AgentDescriptionSections,
  AgentClass,
  SkillId,
  SkillTraining,
} from '@/modules/agents/domain/agent.types'
import {
  AgentOwnershipError,
  agentService,
  getAgentUpdateErrorMessage,
} from '@/modules/agents/services/agent.service'
import { AgentDocumentError, AgentNotFoundError } from '@/modules/agents/repositories/agent.repository.errors'
import { agentPortraitStorage } from '@/modules/agents/services/agent-portrait-storage.service'
import { AGENT_PORTRAITS_ENABLED } from '@/modules/agents/config/agent-portrait-feature'
import { downloadAgentJson } from '@/modules/agents/domain/agent-json'

import BaseButton from '@/shared/components/ui/BaseButton.vue'

const route = useRoute()
const router = useRouter()
const baseline = ref<Agent | null>(null)
const draft = ref<Agent | null>(null)
const descriptionDraft = ref<AgentDescriptionSections>(emptyDescription())
const descriptionBaseline = ref<AgentDescriptionSections>(emptyDescription())
const activeTab = ref('attributes')
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const editError = ref('')
const portraitUrl = ref<string | null>(null)
const portraitBusy = ref(false)
const portraitError = ref('')
const exporting = ref(false)
const exportError = ref('')

function emptyDescription(): AgentDescriptionSections {
  return { notes: '', appearance: '', personality: '', history: '', objective: '' }
}

function getDescriptionSections(agent: Agent): AgentDescriptionSections {
  return agent.descriptionSections ?? { ...emptyDescription(), notes: agent.description }
}

function cloneAgent(agent: Agent): Agent {
  return structuredClone(agent)
}

function releasePortraitUrl(): void {
  if (portraitUrl.value) agentPortraitStorage.revokeObjectUrl(portraitUrl.value)
  portraitUrl.value = null
}

async function loadPortraitUrl(agent: Agent): Promise<void> {
  releasePortraitUrl()
  if (!AGENT_PORTRAITS_ENABLED || !agent.portraitPath) return
  try {
    portraitUrl.value = await agentPortraitStorage.createObjectUrl(agent.portraitPath, agent.ownerId, agent.id)
    portraitError.value = ''
  } catch {
    portraitError.value = 'Não foi possível carregar o portrait. Você pode tentar substituí-lo.'
  }
}

function jsonEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

const changes = computed<AgentChanges>(() => {
  if (!baseline.value || !draft.value) return {}
  const patch: AgentChanges = {}
  const fields = ['name', 'playerName', 'origin', 'characterClass', 'nex', 'attributes', 'skills', 'resources', 'combat', 'inventory', 'attacks', 'abilities', 'rituals', 'inventoryDetails', 'ritualDifficultyModifier'] as const
  for (const field of fields) {
    if (!jsonEqual(baseline.value[field], draft.value[field])) {
      Object.assign(patch, { [field]: draft.value[field] })
    }
  }
  if (!jsonEqual(descriptionDraft.value, descriptionBaseline.value)) {
    patch.descriptionSections = { ...descriptionDraft.value }
  }
  return patch
})

const dirty = computed(() => Object.keys(changes.value).length > 0)

function isUnavailableError(error: unknown): boolean {
  if (error instanceof AgentOwnershipError || error instanceof AgentDocumentError || error instanceof AgentNotFoundError) {
    return true
  }
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied'
}

async function loadAgent(): Promise<void> {
  const id = typeof route.params.id === 'string' ? route.params.id : ''
  if (!id) {
    await router.replace({ name: 'agents', query: { notice: 'agent-unavailable' } })
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const agent = await agentService.getById(id)
    if (!agent) {
      await router.replace({ name: 'agents', query: { notice: 'agent-unavailable' } })
      return
    }
    baseline.value = cloneAgent(agent)
    draft.value = cloneAgent(agent)
    void loadPortraitUrl(agent)
    descriptionDraft.value = getDescriptionSections(agent)
    descriptionBaseline.value = { ...descriptionDraft.value }
  } catch (error) {
    if (isUnavailableError(error)) {
      await router.replace({ name: 'agents', query: { notice: 'agent-unavailable' } })
      return
    }
    loadError.value = 'Não foi possível carregar a ficha. Verifique sua conexão e tente novamente.'
  } finally {
    loading.value = false
  }
}

function setDraft(changesToApply: Partial<Agent>): void {
  if (!draft.value) return
  draft.value = { ...draft.value, ...changesToApply }
  editError.value = ''
}

function changeAttributes(value: Agent['attributes']): void {
  if (!draft.value) return
  changeProgression({ attributes: value })
}

function changeProgression(update: Partial<Pick<Agent, 'characterClass' | 'attributes' | 'nex'>>): void {
  if (!draft.value) return
  const current = draft.value
  const next = { ...current, ...update }
  const currentAutomatic = getAutomaticAgentResources(current.characterClass, current.attributes, current.nex, current.abilities)
  const nextAutomatic = getAutomaticAgentResources(next.characterClass, next.attributes, next.nex, next.abilities)
  const resources = recalculateResourcesPreservingManualDeltas(
    current.resources,
    currentAutomatic,
    nextAutomatic,
  )
  setDraft({ ...update, resources })
}

function changeNex(value: number): void {
  if (!Number.isInteger(value) || value < 5 || value > 99) return
  changeProgression({ nex: value })
}

function changeClass(value: AgentClass): void {
  changeProgression({ characterClass: value })
}

function changeSkill(skillId: SkillId, training: SkillTraining): void {
  if (!draft.value) return
  setDraft({ skills: draft.value.skills.map((skill) =>
    skill.id === skillId ? { ...skill, training } : skill,
  ) })
}

function changeSkillOtherBonus(skillId: SkillId, otherBonus: number): void {
  if (!draft.value || !Number.isInteger(otherBonus)) return
  setDraft({ skills: draft.value.skills.map((skill) => skill.id === skillId ? { ...skill, otherBonus } : skill) })
}

function changeResources(resources: Agent['resources']): void {
  setDraft({ resources })
}

function changeCombat(combat: Agent['combat']): void { setDraft({ combat }) }
function changeInventory(inventory: Agent['inventory']): void { setDraft({ inventory }) }
function changeAttacks(attacks: Agent['attacks']): void { setDraft({ attacks }) }
function changeAbilities(abilities: Agent['abilities']): void {
  if (!draft.value) return
  const current = draft.value
  const currentAutomatic = getAutomaticAgentResources(
    current.characterClass,
    current.attributes,
    current.nex,
    current.abilities,
  )
  const nextAutomatic = getAutomaticAgentResources(
    current.characterClass,
    current.attributes,
    current.nex,
    abilities,
  )
  const resources = recalculateResourcesPreservingManualDeltas(
    current.resources,
    currentAutomatic,
    nextAutomatic,
  )
  setDraft({ abilities, resources })
}
function changeRituals(rituals: Agent['rituals']): void { setDraft({ rituals }) }
function changeInventoryDetails(inventoryDetails: NonNullable<Agent['inventoryDetails']>): void { setDraft({ inventoryDetails }) }
function changeRitualDifficultyModifier(ritualDifficultyModifier: number): void { setDraft({ ritualDifficultyModifier }) }

async function save(): Promise<void> {
  if (!baseline.value || !draft.value || !dirty.value || saving.value) return
  const validated = AgentSchema.safeParse(draft.value)
  if (!validated.success) {
    editError.value = validated.error.issues[0]?.message ?? 'Revise os valores antes de salvar.'
    return
  }

  saving.value = true
  editError.value = ''
  try {
    const updated = await agentService.update(draft.value.id, changes.value, baseline.value)
    baseline.value = cloneAgent(updated)
    draft.value = cloneAgent(updated)
    descriptionBaseline.value = { ...descriptionDraft.value }
  } catch (error) {
    editError.value = getAgentUpdateErrorMessage(error)
  } finally {
    saving.value = false
  }
}

async function savePortrait(image: Blob): Promise<void> {
  if (!AGENT_PORTRAITS_ENABLED || !draft.value || portraitBusy.value) return
  portraitBusy.value = true
  portraitError.value = ''
  try {
    const updated = await agentService.setPortrait(draft.value.id, image)
    baseline.value = cloneAgent(updated)
    draft.value = cloneAgent({ ...draft.value, portraitPath: updated.portraitPath, portraitCleanupPath: updated.portraitCleanupPath })
    await loadPortraitUrl(updated)
  } catch {
    portraitError.value = 'Não foi possível salvar o portrait. A imagem atual foi mantida; tente novamente.'
  } finally {
    portraitBusy.value = false
  }
}

async function removePortrait(): Promise<void> {
  if (!AGENT_PORTRAITS_ENABLED || !draft.value || portraitBusy.value || !draft.value.portraitPath) return
  portraitBusy.value = true
  portraitError.value = ''
  try {
    const updated = await agentService.removePortrait(draft.value.id)
    baseline.value = cloneAgent(updated)
    draft.value = cloneAgent({ ...draft.value, portraitPath: updated.portraitPath, portraitCleanupPath: updated.portraitCleanupPath })
    releasePortraitUrl()
  } catch {
    portraitError.value = 'Não foi possível remover o portrait. Tente novamente.'
  } finally {
    portraitBusy.value = false
  }
}

async function exportAgent(): Promise<void> {
  if (!draft.value || exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    const persistedAgent = await agentService.getById(draft.value.id)
    if (!persistedAgent) throw new Error('A ficha não está disponível.')
    downloadAgentJson(persistedAgent)
  } catch {
    exportError.value = 'Não foi possível exportar a ficha.'
  } finally {
    exporting.value = false
  }
}

onMounted(() => void loadAgent())
onUnmounted(releasePortraitUrl)
</script>

<template>
  <main class="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:py-8">
    <div v-if="loading" role="status" class="rounded-md border border-[var(--color-border)] bg-surface p-8 text-center text-sm text-[var(--color-text-secondary)]">
      Carregando ficha…
    </div>

    <section v-else-if="loadError" role="alert" class="rounded-md border border-[var(--color-border)] bg-surface p-6">
      <p class="text-sm text-red-400">{{ loadError }}</p>
      <div class="mt-4 flex gap-3">
        <BaseButton @click="loadAgent">Tentar novamente</BaseButton>
        <BaseButton variant="ghost" @click="router.push({ name: 'agents' })">Voltar aos agentes</BaseButton>
      </div>
    </section>

    <template v-else-if="draft">
      <AgentSheetHeader
        :agent="draft"
        :saving="saving"
        :dirty="dirty"
        :portrait-enabled="AGENT_PORTRAITS_ENABLED"
        :portrait-url="portraitUrl"
        :portrait-busy="portraitBusy"
        :portrait-error="portraitError"
        :exporting="exporting"
        @back="router.push({ name: 'agents' })"
        @update:name="setDraft({ name: $event })"
        @update:player-name="setDraft({ playerName: $event })"
        @update:character-class="changeClass"
        @update:origin="setDraft({ origin: $event })"
        @update:nex="changeNex"
        @portrait-upload="savePortrait"
        @portrait-remove="removePortrait"
        @export="exportAgent"
        @save="save"
      />

      <p v-if="exportError" role="alert" class="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{{ exportError }}</p>
      <p v-if="editError" role="alert" class="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{{ editError }}</p>
      <p v-else-if="dirty" role="status" class="text-xs text-[var(--color-text-muted)]">Há alterações não salvas.</p>
      <p v-else-if="baseline" role="status" class="text-xs text-[var(--color-text-muted)]">Alterações salvas.</p>

      <AgentSheetTabs :active-tab="activeTab" @select="activeTab = $event" />

      <AttributesSkillsTab
        v-if="activeTab === 'attributes'"
        :agent="draft"
        @attributes="changeAttributes"
        @skill="changeSkill"
        @other-bonus="changeSkillOtherBonus"
      />
      <CombatTab
        v-else-if="activeTab === 'combat'"
        :agent="draft"
        @resources="changeResources"
        @combat="changeCombat"
        @attacks="changeAttacks"
        @inventory="changeInventory"
      />
      <InventoryTab
        v-else-if="activeTab === 'inventory'"
        :agent="draft"
        @inventory="changeInventory"
        @attacks="changeAttacks"
        @details="changeInventoryDetails"
      />
      <AbilitiesTab
        v-else-if="activeTab === 'abilities'"
        :agent="draft"
        @abilities="changeAbilities"
      />
      <RitualsTab
        v-else-if="activeTab === 'rituals'"
        :agent="draft"
        @rituals="changeRituals"
        @ritual-difficulty-modifier="changeRitualDifficultyModifier"
      />
      <DescriptionTab
        v-else
        :sections="descriptionDraft"
        @change="descriptionDraft = $event"
      />
    </template>
  </main>
</template>
