<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { AgentImportOperationError, agentService } from '@/modules/agents/services/agent.service'
import { AgentJsonImportError, parseAgentImportJson } from '@/modules/agents/domain/agent-json'
import { agentPortraitStorage } from '@/modules/agents/services/agent-portrait-storage.service'
import { AGENT_PORTRAITS_ENABLED } from '@/modules/agents/config/agent-portrait-feature'
import { AgentListTimeoutError, getAgentListErrorKind, getAgentListErrorMessage } from '@/modules/agents/services/agent-list-errors'
import type { Agent as DomainAgent } from '@/modules/agents/domain/agent.types'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from '@/shared/utils/diagnostics'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseModal from '@/shared/components/ui/BaseModal.vue'

import AgentsPageHeader from './components/AgentsPageHeader.vue'
import AgentGrid, { type Agent } from './components/AgentGrid.vue'

const classNames: Record<DomainAgent['characterClass'], string> = {
  combatant: 'Combatente',
  specialist: 'Especialista',
  occultist: 'Ocultista',
}

const agents = ref<Agent[]>([])
const searchInput = ref('')
const appliedSearch = ref('')
const loading = ref(true)
const loadError = ref('')
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const portraitPreviews = new Map<string, { path: string; url: string }>()
const activePortraitPaths = new Map<string, string>()
const managementError = ref('')
const importError = ref('')
const importing = ref(false)
const importInput = ref<HTMLInputElement | null>(null)
const deleteDialogOpen = ref(false)
const deleteTargetId = ref('')
const deleteConfirmation = ref('')
const deleting = ref(false)
const pageExecutionId = createDiagnosticId('agents-page')
const listTimeoutMs = 20_000
let attemptSequence = 0
let activeAttempt = 0
const timeoutHandles = new Set<ReturnType<typeof setTimeout>>()
const fichaNotice = computed(() => route.query.notice === 'agent-unavailable'
  ? 'A ficha não existe mais ou não está disponível para sua conta.'
  : '')

const visibleAgents = computed(() => {
  const search = appliedSearch.value.toLocaleLowerCase('pt-BR')
  if (!search) return agents.value
  return agents.value.filter((agent) =>
    `${agent.name} ${agent.characterClass}`.toLocaleLowerCase('pt-BR').includes(search),
  )
})

function releasePortraitPreview(agentId: string, expectedUrl?: string): void {
  const preview = portraitPreviews.get(agentId)
  if (!preview || (expectedUrl && preview.url !== expectedUrl)) return
  agentPortraitStorage.revokeObjectUrl(preview.url)
  portraitPreviews.delete(agentId)
}

function toCardAgent(agent: DomainAgent): Agent {
  const existing = portraitPreviews.get(agent.id)
  const portraitUrl = agent.portraitPath && existing?.path === agent.portraitPath ? existing.url : null
  return {
    id: agent.id,
    name: agent.name,
    characterClass: classNames[agent.characterClass],
    createdAt: agent.createdAt,
    portraitUrl: AGENT_PORTRAITS_ENABLED ? portraitUrl : null,
  }
}

async function loadPortraitPreview(agent: DomainAgent): Promise<void> {
  if (!AGENT_PORTRAITS_ENABLED || !agent.portraitPath) return
  const existing = portraitPreviews.get(agent.id)
  if (existing?.path === agent.portraitPath) return
  try {
    const url = await agentPortraitStorage.createObjectUrl(agent.portraitPath, agent.ownerId, agent.id)
    if (activePortraitPaths.get(agent.id) !== agent.portraitPath) {
      agentPortraitStorage.revokeObjectUrl(url)
      return
    }
    releasePortraitPreview(agent.id)
    portraitPreviews.set(agent.id, { path: agent.portraitPath, url })
    agents.value = agents.value.map((card) => card.id === agent.id ? { ...card, portraitUrl: url } : card)
  } catch {
    // Broken or temporarily unavailable images leave the existing placeholder visible.
  }
}

async function loadAgents(): Promise<void> {
  const attempt = ++attemptSequence
  activeAttempt = attempt
  const executionId = createDiagnosticId('agents-list')
  const startedAt = diagnosticNow()
  const uidPresent = authStore.user !== null
  let pendingStage = 'agentService.listByOwner'
  loading.value = true
  loadError.value = ''
  logDiagnostic('agents.page.load.start', executionId, {
    uidPresent,
    pageExecutionId,
    attempt,
    timeoutMs: listTimeoutMs,
  })

  let timedOut = false
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined
  try {
    const request = agentService.listByOwner({
      executionId,
      uidPresent,
      setPendingStage: (stage) => { pendingStage = stage },
    })
    void request.then(
      (result) => {
        if (timedOut) {
          logDiagnostic('agents.page.load.late-result', executionId, {
            uidPresent,
            durationMs: Math.round(diagnosticNow() - startedAt),
            resultCount: result.length,
            ignored: attempt !== activeAttempt,
          }, 'warn')
        }
      },
      (error: unknown) => {
        if (timedOut) {
          logDiagnostic('agents.page.load.late-error', executionId, {
            uidPresent,
            durationMs: Math.round(diagnosticNow() - startedAt),
            ...getSafeErrorDetails(error),
          }, 'warn')
        }
      },
    )

    const timeout = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        timedOut = true
        const timeoutError = new AgentListTimeoutError(listTimeoutMs)
        logDiagnostic('agents.page.load.timeout', executionId, {
          uidPresent,
          durationMs: Math.round(diagnosticNow() - startedAt),
          pendingStage,
          timeoutMs: listTimeoutMs,
        }, 'warn')
        reject(timeoutError)
      }, listTimeoutMs)
      timeoutHandles.add(timeoutHandle)
    })
    const loadedAgents = await Promise.race([request, timeout])
    if (attempt !== activeAttempt) {
      logDiagnostic('agents.page.load.stale-result', executionId, { uidPresent, attempt }, 'warn')
      return
    }
    if (attempt !== activeAttempt) return
    const loadedIds = new Set(loadedAgents.map((agent) => agent.id))
    activePortraitPaths.clear()
    for (const agent of loadedAgents) {
      if (AGENT_PORTRAITS_ENABLED && agent.portraitPath) activePortraitPaths.set(agent.id, agent.portraitPath)
    }
    for (const agentId of portraitPreviews.keys()) {
      const path = activePortraitPaths.get(agentId)
      if (!loadedIds.has(agentId) || portraitPreviews.get(agentId)?.path !== path) releasePortraitPreview(agentId)
    }
    agents.value = loadedAgents.map(toCardAgent)
    void Promise.all(loadedAgents.map(loadPortraitPreview))
    logDiagnostic('agents.page.load.end', executionId, {
      uidPresent,
      durationMs: Math.round(diagnosticNow() - startedAt),
      outcome: 'success',
      resultCount: agents.value.length,
    })
  } catch (error) {
    if (attempt !== activeAttempt) {
      logDiagnostic('agents.page.load.stale-error', executionId, {
        uidPresent,
        ...getSafeErrorDetails(error),
      }, 'warn')
      return
    }
    loadError.value = getAgentListErrorMessage(error)
    logDiagnostic('agents.page.load.catch', executionId, {
      uidPresent,
      durationMs: Math.round(diagnosticNow() - startedAt),
      errorKind: getAgentListErrorKind(error),
      ...getSafeErrorDetails(error),
    }, 'error')
  } finally {
    if (timeoutHandle !== undefined) {
      clearTimeout(timeoutHandle)
      timeoutHandles.delete(timeoutHandle)
    }
    if (attempt === activeAttempt) loading.value = false
    logDiagnostic('agents.page.load.finally', executionId, {
      uidPresent,
      durationMs: Math.round(diagnosticNow() - startedAt),
      outcome: attempt === activeAttempt ? (timedOut ? 'timed-out' : 'complete') : 'superseded',
    }, timedOut ? 'warn' : 'info')
  }
}

function handleOpen(id: string) {
  void router.push({ name: 'agent-sheet', params: { id } })
}

function handleSearch(query: string) {
  appliedSearch.value = query
}

function handleCreate() {
  void router.push({ name: 'agent-create' })
}

function handleImport() {
  if (importing.value) return
  importError.value = ''
  importInput.value?.click()
}

async function importAgentFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || importing.value) return

  importing.value = true
  importError.value = ''
  let stage = 'file-read'
  try {
    if (!file.name.toLowerCase().endsWith('.json')) throw new TypeError('Formato de arquivo inválido.')
    const json = await file.text()
    stage = 'json-parse'
    const functionalData = parseAgentImportJson(json)
    stage = 'agent-validation'
    const imported = await agentService.importAgent(functionalData)
    stage = 'navigation'
    await router.push({ name: 'agent-sheet', params: { id: imported.id } })
  } catch (error) {
    let diagnosticError = error
    if (error instanceof AgentJsonImportError) {
      stage = error.stage
      diagnosticError = error.causeValue
    } else if (error instanceof AgentImportOperationError) {
      stage = error.stage
      diagnosticError = error.causeValue
    }
    if (import.meta.env.DEV) {
      const errorRecord = typeof diagnosticError === 'object' && diagnosticError !== null
        ? diagnosticError as Record<string, unknown>
        : null
      const errorCode = errorRecord && typeof errorRecord.code === 'string' ? errorRecord.code : undefined
      console.error('[C.R.I.S.] Falha na importação de ficha JSON', {
        timestamp: new Date().toISOString(),
        stage,
        errorType: diagnosticError instanceof Error ? diagnosticError.name : typeof diagnosticError,
        ...(errorCode ? { firebaseCode: errorCode } : {}),
      })
    }
    importError.value = 'Não foi possível importar o arquivo.'
  } finally {
    importing.value = false
    input.value = ''
  }
}

async function duplicateAgent(id: string): Promise<void> {
  managementError.value = ''
  try {
    const duplicated = await agentService.duplicate(id)
    agents.value = [...agents.value, toCardAgent(duplicated)]
    if (duplicated.portraitPath) activePortraitPaths.set(duplicated.id, duplicated.portraitPath)
    void loadPortraitPreview(duplicated)
  } catch {
    managementError.value = 'Não foi possível duplicar o agente. Tente novamente.'
  }
}

function requestDelete(id: string): void {
  deleteTargetId.value = id
  deleteConfirmation.value = ''
  managementError.value = ''
  deleteDialogOpen.value = true
}

async function confirmDelete(): Promise<void> {
  if (deleteConfirmation.value !== 'REMOVER' || !deleteTargetId.value || deleting.value) return
  deleting.value = true
  managementError.value = ''
  try {
    await agentService.delete(deleteTargetId.value)
    releasePortraitPreview(deleteTargetId.value)
    activePortraitPaths.delete(deleteTargetId.value)
    agents.value = agents.value.filter((agent) => agent.id !== deleteTargetId.value)
    deleteDialogOpen.value = false
  } catch {
    managementError.value = 'Não foi possível excluir o agente. Ele continua na lista; tente novamente.'
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  logDiagnostic('agents.page.mounted', pageExecutionId, { uidPresent: authStore.user !== null })
  void loadAgents()
})

onUnmounted(() => {
  activeAttempt = ++attemptSequence
  for (const timeoutHandle of timeoutHandles) clearTimeout(timeoutHandle)
  timeoutHandles.clear()
  for (const agentId of portraitPreviews.keys()) releasePortraitPreview(agentId)
  activePortraitPaths.clear()
  logDiagnostic('agents.page.unmounted', pageExecutionId, { uidPresent: authStore.user !== null })
})
</script>

<template>
  <section class="flex flex-col gap-6" :aria-busy="loading">
    <p v-if="fichaNotice" role="status" class="rounded-md border border-[var(--color-border)] bg-surface px-4 py-3 text-sm text-[var(--color-text-secondary)]">{{ fichaNotice }}</p>
    <AgentsPageHeader
      v-model:search-value="searchInput"
      :importing="importing"
      @search="handleSearch"
      @create="handleCreate"
      @import="handleImport"
    />

    <input
      ref="importInput"
      data-testid="agent-import-file"
      type="file"
      accept=".json,application/json"
      class="sr-only"
      :disabled="importing"
      @change="importAgentFile"
    />

    <p v-if="importError" role="alert" class="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{{ importError }}</p>
    <p v-if="managementError" role="alert" class="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{{ managementError }}</p>

    <p v-if="loading" role="status" class="text-sm text-[var(--color-text-secondary)]">
      Carregando agentes…
    </p>
    <div v-else-if="loadError" role="alert" class="flex flex-wrap items-center gap-3 text-sm text-red-300">
      <p>{{ loadError }}</p>
      <BaseButton variant="secondary" @click="loadAgents">Tentar novamente</BaseButton>
    </div>
    <p v-else-if="visibleAgents.length === 0" role="status" class="text-sm text-[var(--color-text-secondary)]">
      {{ agents.length === 0 ? 'Você ainda não tem agentes.' : 'Nenhum agente corresponde à busca.' }}
    </p>
    <AgentGrid v-else :agents="visibleAgents" @open="handleOpen" @duplicate="duplicateAgent" @delete="requestDelete" />

    <BaseModal v-model="deleteDialogOpen" title="Excluir agente" :close-on-backdrop="false">
      <form class="space-y-4" @submit.prevent="confirmDelete">
        <p class="text-sm text-[var(--color-text-secondary)]">Esta ação exclui somente esta ficha. Para confirmar, digite exatamente <strong>REMOVER</strong>.</p>
        <label class="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">Confirmação
          <input v-model="deleteConfirmation" aria-label="Digite REMOVER para confirmar" autocomplete="off" class="rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-sm text-white" />
        </label>
        <div class="flex justify-end gap-2">
          <BaseButton type="button" variant="ghost" :disabled="deleting" @click="deleteDialogOpen = false">Cancelar</BaseButton>
          <BaseButton type="submit" :disabled="deleteConfirmation !== 'REMOVER' || deleting">{{ deleting ? 'Excluindo…' : 'Excluir agente' }}</BaseButton>
        </div>
      </form>
    </BaseModal>
  </section>
</template>
