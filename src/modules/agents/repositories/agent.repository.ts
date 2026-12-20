import type { Agent, AgentChanges } from '../domain/agent.types'
import type { DiagnosticContext } from '@/shared/utils/diagnostics'

export interface AgentRepository {
  create(agent: Agent): Promise<void>
  delete(characterId: string, ownerId: string): Promise<void>
  getById(characterId: string): Promise<Agent | null>
  listByOwner(ownerId: string, diagnostic?: DiagnosticContext): Promise<Agent[]>
  update(
    characterId: string,
    ownerId: string,
    changes: AgentChanges,
    expected: Agent,
  ): Promise<Agent>
}
