import { SKILL_IDS } from '../domain/agent.types'
import type { Agent, SkillId, SkillTraining } from '../domain/agent.types'
import { AgentSchema } from '../domain/agent.schema'
import { AgentDocumentError } from './agent.repository.errors'

export const SKILL_SET_IDS = ['core', 'knowledge', 'field', 'social'] as const
export type SkillSetId = (typeof SKILL_SET_IDS)[number]

/** Canonical partition: every domain skill appears exactly once. */
export const SKILL_SET_DEFINITIONS = {
  core: ['acrobacia', 'adestramento', 'artes', 'atletismo', 'atualidades', 'ciencias', 'crime'],
  knowledge: ['diplomacia', 'enganacao', 'fortitude', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao'],
  field: ['investigacao', 'luta', 'medicina', 'ocultismo', 'percepcao', 'pilotagem', 'pontaria'],
  social: ['profissao', 'reflexos', 'religiao', 'sobrevivencia', 'tatica', 'tecnologia', 'vontade'],
} as const satisfies Record<SkillSetId, readonly SkillId[]>

export const SKILL_STORAGE_VERSION = 2 as const

export interface AgentSkillSetDocument {
  characterId: string
  ownerId: string
  groupId: SkillSetId
  schemaVersion: typeof SKILL_STORAGE_VERSION
  skills: Record<SkillId, { training: SkillTraining; otherBonus: number }>
}

export interface SkillStorageRecord {
  id: string
  schemaVersion: number | undefined
}

function assertPartition(): void {
  const all = SKILL_SET_IDS.flatMap((id) => [...SKILL_SET_DEFINITIONS[id]])
  if (all.length !== SKILL_IDS.length || new Set(all).size !== SKILL_IDS.length
    || all.some((id) => !SKILL_IDS.includes(id))) {
    throw new Error('A distribuição de grupos não corresponde ao catálogo de perícias.')
  }
}

assertPartition()

export function serializeAgentSkillSets(agent: Agent): Record<SkillSetId, AgentSkillSetDocument> {
  const validAgent = AgentSchema.parse(agent)
  const skillsById = new Map(validAgent.skills.map((skill) => [skill.id, skill]))
  return Object.fromEntries(SKILL_SET_IDS.map((groupId) => {
    const skills = Object.fromEntries(SKILL_SET_DEFINITIONS[groupId].map((skillId) => {
      const skill = skillsById.get(skillId)
      if (!skill) throw new AgentDocumentError(`Perícia ausente: ${skillId}.`)
      return [skillId, { training: skill.training, otherBonus: skill.otherBonus }]
    })) as AgentSkillSetDocument['skills']
    return [groupId, {
      characterId: validAgent.id,
      ownerId: validAgent.ownerId,
      groupId,
      schemaVersion: SKILL_STORAGE_VERSION,
      skills,
    }]
  })) as Record<SkillSetId, AgentSkillSetDocument>
}

export function serializeAgentV2Parent(agent: Agent): Record<string, unknown> {
  const validAgent = AgentSchema.parse(agent)
  const { skills: _skills, ...parent } = validAgent
  return { ...parent, skillSchemaVersion: SKILL_STORAGE_VERSION }
}

export function deserializeAgentV2(
  characterId: string,
  parentValue: unknown,
  skillSetValues: Partial<Record<SkillSetId, unknown>>,
): Agent {
  if (typeof parentValue !== 'object' || parentValue === null || Array.isArray(parentValue)) {
    throw new AgentDocumentError()
  }
  const parent = parentValue as Record<string, unknown>
  if (parent.id !== characterId || parent.skillSchemaVersion !== SKILL_STORAGE_VERSION || 'skills' in parent) {
    throw new AgentDocumentError('O documento principal não corresponde ao esquema de perícias v2.')
  }
  if (typeof parent.ownerId !== 'string') throw new AgentDocumentError('Proprietário inválido.')

  const skills = new Map<SkillId, { id: SkillId; training: SkillTraining; otherBonus: number }>()
  for (const groupId of SKILL_SET_IDS) {
    const raw = skillSetValues[groupId]
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new AgentDocumentError(`Grupo de perícias ausente ou inválido: ${groupId}.`)
    }
    const group = raw as Record<string, unknown>
    const definition = SKILL_SET_DEFINITIONS[groupId]
    if (group.characterId !== characterId || group.ownerId !== parent.ownerId
      || group.groupId !== groupId || group.schemaVersion !== SKILL_STORAGE_VERSION
      || typeof group.skills !== 'object' || group.skills === null || Array.isArray(group.skills)) {
      throw new AgentDocumentError(`Identidade inválida no grupo de perícias ${groupId}.`)
    }
    const storedSkills = group.skills as Record<string, unknown>
    const keys = Object.keys(storedSkills)
    const expectedSkillIds: readonly SkillId[] = definition
    if (keys.length !== definition.length || keys.some((key) => !expectedSkillIds.includes(key as SkillId))) {
      throw new AgentDocumentError(`O grupo ${groupId} não contém exatamente as perícias previstas.`)
    }
    for (const skillId of definition) {
      const value = storedSkills[skillId]
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new AgentDocumentError(`Entrada inválida para a perícia ${skillId}.`)
      }
      const entry = value as Record<string, unknown>
      if (Object.keys(entry).length !== 2 || !['training', 'otherBonus'].every((key) => key in entry)) {
        throw new AgentDocumentError(`Campos inválidos para a perícia ${skillId}.`)
      }
      skills.set(skillId, { id: skillId, training: entry.training as SkillTraining, otherBonus: entry.otherBonus as number })
    }
  }

  if (skills.size !== SKILL_IDS.length) throw new AgentDocumentError('O conjunto de perícias está incompleto.')
  const { skillSchemaVersion: _skillSchemaVersion, ...agentData } = parent
  try {
    return AgentSchema.parse({
      ...agentData,
      skills: SKILL_IDS.map((skillId) => {
        const skill = skills.get(skillId)
        if (!skill) throw new AgentDocumentError(`Perícia ausente: ${skillId}.`)
        return skill
      }),
    })
  } catch (error) {
    if (error instanceof AgentDocumentError) throw error
    throw new AgentDocumentError(error instanceof Error ? error.message : undefined)
  }
}
