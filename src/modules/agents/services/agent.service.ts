import { auth } from '@/infrastructure/firebase/client'

import { createAgent, createAgentFromFunctionalData } from '../domain/agent.factory'
import { AgentChangesSchema, AgentCreationSchema, AgentSchema } from '../domain/agent.schema'
import { INITIAL_ATTRIBUTES } from '../domain/agent.defaults'
import type { DiagnosticContext } from '@/shared/utils/diagnostics'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from '@/shared/utils/diagnostics'
import type { Agent, AgentChanges, AgentCreationInput, AgentFunctionalData } from '../domain/agent.types'
import {
  AgentConflictError,
  AgentNotFoundError,
  FirestoreAgentRepository,
} from '../repositories/firestore-agent.repository'
import type { AgentRepository } from '../repositories/agent.repository'
import { agentPortraitStorage } from './agent-portrait-storage.service'
import type { AgentPortraitStorage } from './agent-portrait-storage.service'
import { AGENT_PORTRAITS_ENABLED } from '../config/agent-portrait-feature'

export class UnauthenticatedAgentError extends Error {
  constructor() {
    super('Entre na sua conta para continuar.')
    this.name = 'UnauthenticatedAgentError'
  }
}

export class AgentOwnershipError extends Error {
  constructor() {
    super('O agente solicitado não está disponível para esta conta.')
    this.name = 'AgentOwnershipError'
  }
}

export class AgentImportOperationError extends Error {
  constructor(
    readonly stage: 'agent-validation' | 'firestore-persistence',
    readonly causeValue: unknown,
  ) {
    super(stage === 'agent-validation' ? 'A ficha importada não passou pela validação do domínio.' : 'Não foi possível gravar a ficha importada.')
    this.name = 'AgentImportOperationError'
  }
}

export function getAgentCreationErrorMessage(error: unknown): string {
  if (error instanceof UnauthenticatedAgentError) {
    return 'Sua sessão expirou. Entre novamente para salvar o agente.'
  }

  const code = typeof error === 'object' && error !== null && 'code' in error
    ? error.code
    : undefined

  if (code === 'permission-denied') {
    return 'Sua conta não tem permissão para salvar este agente.'
  }
  if (code === 'unavailable' || code === 'network-request-failed' || code === 'deadline-exceeded') {
    return 'Falha de conexão. Verifique sua internet e tente novamente.'
  }
  return 'Não foi possível salvar o agente. Tente novamente.'
}

export function getAgentUpdateErrorMessage(error: unknown): string {
  if (error instanceof AgentConflictError) return error.message
  if (error instanceof AgentNotFoundError || error instanceof AgentOwnershipError) {
    return 'Esta ficha não está mais disponível para sua conta.'
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (error.code === 'permission-denied') return 'Sua conta não tem permissão para editar esta ficha.'
    if (error.code === 'unavailable' || error.code === 'network-request-failed') {
      return 'Falha de conexão. Suas alterações continuam nesta tela; tente salvar novamente.'
    }
  }
  if (error instanceof UnauthenticatedAgentError) return 'Sua sessão expirou. Entre novamente para salvar.'
  return 'Não foi possível salvar as alterações. Tente novamente.'
}

export type CreateAgentRequest = Omit<AgentCreationInput, 'ownerId'>

export class AgentService {
  constructor(
    private readonly repository: AgentRepository,
    private readonly getAuthenticatedUserId: () => string | null,
    private readonly portraits: AgentPortraitStorage = agentPortraitStorage,
    private readonly portraitsEnabled: () => boolean = () => AGENT_PORTRAITS_ENABLED,
  ) {}

  get shareSyncFailed(): boolean {
    return this.repository instanceof FirestoreAgentRepository && this.repository.lastShareSyncError !== null
  }

  async create(input: CreateAgentRequest): Promise<Agent> {
    const ownerId = this.requireUserId()
    const creationData = AgentCreationSchema.parse({
      ...input,
      attributes: input.attributes ?? { ...INITIAL_ATTRIBUTES },
      ownerId,
    })
    const agent = createAgent(creationData)
    await this.repository.create(agent)
    return agent
  }

  async importAgent(data: AgentFunctionalData): Promise<Agent> {
    const ownerId = this.requireUserId()
    let agent: Agent
    try {
      agent = createAgentFromFunctionalData({ ...data, name: `${data.name} (Cópia)` }, ownerId)
    } catch (error) {
      throw new AgentImportOperationError('agent-validation', error)
    }
    try {
      await this.repository.create(agent)
    } catch (error) {
      throw new AgentImportOperationError('firestore-persistence', error)
    }
    return agent
  }

  async getById(characterId: string): Promise<Agent | null> {
    const ownerId = this.requireUserId()
    const agent = await this.repository.getById(characterId)
    if (agent && agent.ownerId !== ownerId) throw new AgentOwnershipError()
    return agent && this.portraitsEnabled() ? this.tryCleanupPendingPortrait(agent) : agent
  }

  async listByOwner(diagnostic?: DiagnosticContext): Promise<Agent[]> {
    const executionId = diagnostic?.executionId ?? createDiagnosticId('agent-service-list')
    const startedAt = diagnosticNow()
    let ownerId: string | null = null
    diagnostic?.setPendingStage?.('agent.service.listByOwner')
    logDiagnostic('agent.service.list.start', executionId, {
      uidPresent: Boolean(this.getAuthenticatedUserId()),
    })
    try {
      ownerId = this.requireUserId()
      diagnostic?.setPendingStage?.('firestore.repository.listByOwner')
      const agents = await this.repository.listByOwner(ownerId, {
        executionId,
        uidPresent: true,
        setPendingStage: diagnostic?.setPendingStage,
      })
      logDiagnostic('agent.service.list.end', executionId, {
        uidPresent: true,
        durationMs: Math.round(diagnosticNow() - startedAt),
        outcome: 'success',
        resultCount: agents.length,
      })
      return this.portraitsEnabled()
        ? await Promise.all(agents.map((agent) => this.tryCleanupPendingPortrait(agent)))
        : agents
    } catch (error) {
      logDiagnostic('agent.service.list.catch', executionId, {
        uidPresent: ownerId !== null,
        durationMs: Math.round(diagnosticNow() - startedAt),
        errorKind: error instanceof UnauthenticatedAgentError ? 'authentication' : 'repository',
        ...getSafeErrorDetails(error),
      }, 'error')
      throw error
    }
  }

  async update(characterId: string, changes: AgentChanges, expected: Agent): Promise<Agent> {
    const ownerId = this.requireUserId()
    if (expected.id !== characterId || expected.ownerId !== ownerId) {
      throw new AgentOwnershipError()
    }
    const validChanges = AgentChangesSchema.parse(changes)
    return this.repository.update(characterId, ownerId, validChanges, expected)
  }

  async duplicate(characterId: string): Promise<Agent> {
    const ownerId = this.requireUserId()
    const source = await this.repository.getById(characterId)
    if (!source || source.ownerId !== ownerId) throw new AgentOwnershipError()
    const newId = crypto.randomUUID()
    const copy = AgentSchema.parse({
      ...structuredClone(source),
      id: newId,
      createdAt: new Date().toISOString(),
      ownerId,
      name: `${source.name} (Cópia)`,
      portraitPath: null,
      portraitCleanupPath: null,
      permissions: { private: true, canDMEdit: false, canAnyoneEdit: false },
    })
    await this.repository.create(copy)
    if (!this.portraitsEnabled() || !source.portraitPath) return copy

    let copiedPortraitPath: string | undefined
    try {
      copiedPortraitPath = await this.portraits.copy(source.portraitPath, ownerId, source.id, newId)
      return await this.repository.update(newId, ownerId, {
        portraitPath: copiedPortraitPath,
      }, copy)
    } catch (error) {
      if (copiedPortraitPath) {
        try { await this.portraits.remove(copiedPortraitPath, ownerId, newId) } catch { /* The unreferenced copy is safe; cleanup can be retried by its owner. */ }
      }
      try { await this.repository.delete(newId, ownerId) } catch { /* It contains no portrait reference if compensation fails. */ }
      throw error
    }
  }

  async delete(characterId: string): Promise<void> {
    const ownerId = this.requireUserId()
    const source = await this.repository.getById(characterId)
    if (!source || source.ownerId !== ownerId) throw new AgentOwnershipError()
    let current = source
    if (this.portraitsEnabled()) {
      if (current.portraitCleanupPath) current = await this.cleanupPendingPortrait(current)
      if (current.portraitPath) {
        current = await this.repository.update(characterId, ownerId, {
          portraitPath: null,
          portraitCleanupPath: current.portraitPath,
        }, current)
        current = await this.cleanupPendingPortrait(current)
      }
      if (current.portraitCleanupPath) throw new Error('Não foi possível remover o portrait antes de excluir a ficha.')
    }
    await this.repository.delete(characterId, ownerId)
  }

  async setPortrait(characterId: string, image: Blob): Promise<Agent> {
    this.requirePortraitsEnabled()
    const ownerId = this.requireUserId()
    let current = await this.requireOwnedAgent(characterId, ownerId)
    if (current.portraitCleanupPath) current = await this.cleanupPendingPortrait(current)
    if (current.portraitCleanupPath) throw new Error('A limpeza do portrait anterior está pendente. Tente novamente.')

    const uploadedPath = await this.portraits.upload(ownerId, characterId, image)
    try {
      const updated = await this.repository.update(characterId, ownerId, {
        portraitPath: uploadedPath,
        portraitCleanupPath: current.portraitPath ?? null,
      }, current)
      return updated.portraitCleanupPath
        ? await this.tryCleanupPendingPortrait(updated)
        : updated
    } catch (error) {
      try { await this.portraits.remove(uploadedPath, ownerId, characterId) } catch { /* The existing Firestore reference remains unchanged. */ }
      throw error
    }
  }

  async removePortrait(characterId: string): Promise<Agent> {
    this.requirePortraitsEnabled()
    const ownerId = this.requireUserId()
    let current = await this.requireOwnedAgent(characterId, ownerId)
    if (current.portraitCleanupPath) current = await this.cleanupPendingPortrait(current)
    if (!current.portraitPath) return current
    const updated = await this.repository.update(characterId, ownerId, {
      portraitPath: null,
      portraitCleanupPath: current.portraitPath,
    }, current)
    return this.tryCleanupPendingPortrait(updated)
  }

  private async requireOwnedAgent(characterId: string, ownerId: string): Promise<Agent> {
    const agent = await this.repository.getById(characterId)
    if (!agent || agent.ownerId !== ownerId) throw new AgentOwnershipError()
    return agent
  }

  private async cleanupPendingPortrait(agent: Agent): Promise<Agent> {
    const path = agent.portraitCleanupPath
    if (!path) return agent
    await this.portraits.remove(path, agent.ownerId, agent.id)
    return this.repository.update(agent.id, agent.ownerId, { portraitCleanupPath: null }, agent)
  }

  private async tryCleanupPendingPortrait(agent: Agent): Promise<Agent> {
    if (!this.portraitsEnabled() || !agent.portraitCleanupPath) return agent
    try {
      return await this.cleanupPendingPortrait(agent)
    } catch (error) {
      logDiagnostic('agent.portrait.cleanup.pending', createDiagnosticId('portrait-cleanup'), {
        uidPresent: true,
        errorKind: 'storage-cleanup',
        ...getSafeErrorDetails(error),
      }, 'error')
      return agent
    }
  }

  private requirePortraitsEnabled(): void {
    if (!this.portraitsEnabled()) throw new Error('A funcionalidade de portraits está desativada.')
  }

  private requireUserId(): string {
    const uid = this.getAuthenticatedUserId()
    if (!uid) throw new UnauthenticatedAgentError()
    return uid
  }
}

export const agentService = new AgentService(
  new FirestoreAgentRepository(),
  () => auth.currentUser?.uid ?? null,
)
