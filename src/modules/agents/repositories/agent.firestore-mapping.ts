import type { AgentChanges } from '../domain/agent.types'

/** Returns parent-document changes; skills are persisted only in skill-set documents. */
export function serializeAgentChanges(changes: AgentChanges): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => key !== 'skills' && value !== undefined),
  )
}
