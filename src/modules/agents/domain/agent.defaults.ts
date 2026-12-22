import {
  ATTRIBUTE_IDS,
  SKILL_IDS,
  type AgentAttributes,
  type AgentClass,
  type AgentSkill,
} from './agent.types'
import type {
  AgentAbility,
  AgentCombatAction,
  AgentInventoryItem,
  AgentRitual,
} from './agent-content.types'

export const INITIAL_ATTRIBUTE_VALUE = 1
export const INITIAL_ATTRIBUTE_POINTS = 4
export const ATTRIBUTE_VALUE_MIN = 0
export const ATTRIBUTE_VALUE_MAX = 5
export const MAX_CREATION_ATTRIBUTE_VALUE = 3
export const INITIAL_NEX = 5

export const INITIAL_ATTRIBUTES: AgentAttributes = {
  agility: INITIAL_ATTRIBUTE_VALUE,
  strength: INITIAL_ATTRIBUTE_VALUE,
  intellect: INITIAL_ATTRIBUTE_VALUE,
  presence: INITIAL_ATTRIBUTE_VALUE,
  vigor: INITIAL_ATTRIBUTE_VALUE,
}

// Base values from the v1.3 class blocks (book pages 25, 29 and 33).
const CLASS_RESOURCES: Record<AgentClass, { hitPoints: number; effortPoints: number; sanity: number }> = {
  combatant: { hitPoints: 20, effortPoints: 2, sanity: 12 },
  specialist: { hitPoints: 16, effortPoints: 3, sanity: 16 },
  occultist: { hitPoints: 12, effortPoints: 4, sanity: 20 },
}

const CLASS_ADVANCEMENT: Record<AgentClass, { hitPoints: number; effortPoints: number; sanity: number }> = {
  combatant: { hitPoints: 4, effortPoints: 2, sanity: 3 },
  specialist: { hitPoints: 3, effortPoints: 3, sanity: 4 },
  occultist: { hitPoints: 2, effortPoints: 4, sanity: 5 },
}

export interface AgentCreationDefaults {
  nex: number
  attributes: AgentAttributes
  attributePointsAvailable: number
  skills: AgentSkill[]
  resources: {
    hitPoints: { current: number; maximum: number }
    effortPoints: { current: number; maximum: number }
    sanity: { current: number; maximum: number }
  }
  combat: {
    defense: number
    defenseBonus: number
    resistances: Record<string, number>
    proficiencies: string[]
    protection: number
    block: number
    dodge: number
    counterattack: number
    defensePenalty: number
  }
  abilities: AgentAbility[]
  rituals: AgentRitual[]
  inventory: AgentInventoryItem[]
  attacks: AgentCombatAction[]
  description: string
  permissions: { private: false; canDMEdit: true; canAnyoneEdit: false }
  documentVersion: number
}

function createSkills(): AgentSkill[] {
  return SKILL_IDS.map((id) => ({ id, training: 'untrained', otherBonus: 0 }))
}

function resource(value: number) {
  return { current: value, maximum: value }
}

export function getAgentAutomaticResources(
  characterClass: AgentClass,
  attributes: AgentAttributes,
  nex: number,
): AgentCreationDefaults['resources'] {
  if (!Number.isInteger(nex) || nex < 5 || nex > 99) {
    throw new RangeError('NEX deve ser um inteiro entre 5 e 99.')
  }
  const steps = Math.ceil(nex / 5) - 1
  const initial = CLASS_RESOURCES[characterClass]
  const advancement = CLASS_ADVANCEMENT[characterClass]
  const hitPoints = initial.hitPoints + attributes.vigor + steps * (advancement.hitPoints + attributes.vigor)
  const effortPoints = initial.effortPoints + attributes.presence + steps * (advancement.effortPoints + attributes.presence)
  const sanity = initial.sanity + steps * advancement.sanity
  return {
    hitPoints: resource(hitPoints),
    effortPoints: resource(effortPoints),
    sanity: resource(sanity),
  }
}

export function getCreationAttributePointsAvailable(attributes: AgentAttributes): number {
  const pointsSpent = ATTRIBUTE_IDS.reduce((sum, id) => sum + Math.max(0, attributes[id] - 1), 0)
  const pointsFromZeroAttributes = ATTRIBUTE_IDS.filter((id) => attributes[id] === 0).length

  return INITIAL_ATTRIBUTE_POINTS + pointsFromZeroAttributes - pointsSpent
}

export function getAgentCreationDefaults(
  characterClass: AgentClass,
  attributes: AgentAttributes = { ...INITIAL_ATTRIBUTES },
): AgentCreationDefaults {
  const classResources = CLASS_RESOURCES[characterClass]
  const hitPoints = classResources.hitPoints + attributes.vigor
  const effortPoints = classResources.effortPoints + attributes.presence
  return {
    nex: INITIAL_NEX,
    attributes: { ...attributes },
    attributePointsAvailable: getCreationAttributePointsAvailable(attributes),
    skills: createSkills(),
    resources: {
      hitPoints: resource(hitPoints),
      effortPoints: resource(effortPoints),
      sanity: resource(classResources.sanity),
    },
    combat: {
      defense: 0,
      defenseBonus: 0,
      resistances: {},
      proficiencies: [],
      protection: 0,
      block: 0,
      dodge: 0,
      counterattack: 0,
      defensePenalty: 0,
    },
    abilities: [],
    rituals: [],
    inventory: [],
    attacks: [],
    description: '',
    permissions: { private: false, canDMEdit: true, canAnyoneEdit: false },
    documentVersion: 1,
  }
}

