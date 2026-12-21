import { getAgentCreationDefaults, INITIAL_ATTRIBUTES } from './agent.defaults'
import { AGENT_ORIGINS } from '../data/origins'
import { AgentCreationSchema, AgentSchema, type AgentCreationData } from './agent.schema'
import type { Agent, AgentCreationInput, AgentFunctionalData } from './agent.types'

export function createAgent(input: AgentCreationInput): Agent {
  const validInput: AgentCreationData = AgentCreationSchema.parse({
    ...input,
    attributes: input.attributes ?? { ...INITIAL_ATTRIBUTES },
  })
  const defaults = getAgentCreationDefaults(validInput.characterClass, validInput.attributes)
  const { attributePointsAvailable: _attributePointsAvailable, ...agentDefaults } = defaults
  const origin = AGENT_ORIGINS.find((item) => item.id === validInput.origin)
  const originSkillIds = new Set(origin?.trainedSkills ?? [])
  const skills = agentDefaults.skills.map((skill) => ({
    ...skill,
    training: originSkillIds.has(skill.id) ? 'trained' as const : skill.training,
  }))

  return AgentSchema.parse({
    ...agentDefaults,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ownerId: validInput.ownerId,
    name: validInput.name,
    playerName: validInput.playerName,
    origin: validInput.origin,
    characterClass: validInput.characterClass,
    attributes: validInput.attributes,
    skills,
    description: validInput.description ?? '',
    permissions: { private: false, canDMEdit: true, canAnyoneEdit: false },
    documentVersion: 1,
  })
}

export function createAgentFromFunctionalData(data: AgentFunctionalData, ownerId: string): Agent {
  return AgentSchema.parse({
    ...structuredClone(data),
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ownerId,
    permissions: { private: false, canDMEdit: true, canAnyoneEdit: false },
    documentVersion: 1,
  })
}
