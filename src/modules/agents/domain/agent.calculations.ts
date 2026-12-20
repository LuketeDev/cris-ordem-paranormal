import { getAgentAutomaticResources } from './agent.defaults'
import {
  SKILL_TRAINING_BONUS,
  type Agent,
  type AgentClass,
  type AgentAttributes,
  type AgentResources,
} from './agent.types'

type ResourceSet = Agent['resources']

export function getAutomaticAgentResources(
  characterClass: AgentClass,
  attributes: AgentAttributes,
  nex = 5,
): ResourceSet {
  return getAgentAutomaticResources(characterClass, attributes, nex)
}

export function recalculateResourcesPreservingManualDeltas(
  current: ResourceSet,
  previousAutomatic: ResourceSet,
  nextAutomatic: ResourceSet,
): ResourceSet {
  const resourceIds = ['hitPoints', 'effortPoints', 'sanity'] as const
  const next = {} as ResourceSet

  for (const id of resourceIds) {
    const maximumDelta = current[id].maximum - previousAutomatic[id].maximum
    const automaticDelta = nextAutomatic[id].maximum - previousAutomatic[id].maximum
    const maximum = Math.max(0, nextAutomatic[id].maximum + maximumDelta)
    next[id] = {
      current: Math.min(maximum, Math.max(0, current[id].current + automaticDelta)),
      maximum,
    } satisfies AgentResources
  }

  return next
}

export function getSkillTrainingBonus(training: Agent['skills'][number]['training']): number {
  return SKILL_TRAINING_BONUS[training]
}
