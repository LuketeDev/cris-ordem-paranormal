import { ZodError } from 'zod'

import { AgentSchema } from '../domain/agent.schema'
import { SKILL_IDS } from '../domain/agent.types'
import type { Agent, AgentChanges, SkillId } from '../domain/agent.types'
import { AgentDocumentError } from './agent.repository.errors'

function skillsToFirestore(skills: Agent['skills']): Record<SkillId, string> {
  return Object.fromEntries(skills.map(({ id, training }) => [id, training])) as Record<SkillId, string>
}

function skillsFromFirestore(skills: unknown): unknown {
  if (Array.isArray(skills)) return skills
  if (typeof skills !== 'object' || skills === null) return skills

  const keys = Object.keys(skills)
  if (keys.length !== SKILL_IDS.length || keys.some((key) => !SKILL_IDS.includes(key as SkillId))) {
    return skills
  }

  const values = skills as Record<string, unknown>
  return SKILL_IDS.map((id) => ({ id, training: values[id] }))
}

export function serializeAgent(agent: Agent): Record<string, unknown> {
  const validAgent = AgentSchema.parse(agent)
  return { ...validAgent, skills: skillsToFirestore(validAgent.skills) }
}

export function serializeAgentChanges(changes: AgentChanges): Record<string, unknown> {
  const patch = Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  ) as AgentChanges
  return {
    ...patch,
    ...(patch.skills ? { skills: skillsToFirestore(patch.skills) } : {}),
  }
}

export function deserializeAgent(characterId: string, value: unknown): Agent {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AgentDocumentError()
  }

  try {
    const normalized = { ...value, skills: skillsFromFirestore((value as Record<string, unknown>).skills) }
    const agent = AgentSchema.parse(normalized)
    if (agent.id !== characterId) throw new AgentDocumentError('O ID do documento não corresponde ao agente.')
    return agent
  } catch (error) {
    if (error instanceof AgentDocumentError) throw error
    const validationIssues = error instanceof ZodError
      ? error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), code: issue.code }))
      : undefined
    throw new AgentDocumentError(
      error instanceof Error ? error.message : undefined,
      validationIssues,
    )
  }
}
