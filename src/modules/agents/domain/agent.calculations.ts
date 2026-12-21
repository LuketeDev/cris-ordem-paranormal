import { getAgentAutomaticResources } from './agent.defaults'
import {
  SKILL_TRAINING_BONUS,
  type Agent,
  type AgentClass,
  type AgentAttributes,
  type AgentResources,
} from './agent.types'

type ResourceSet = Agent['resources']

/**
 * Efeitos passivos de habilidades que alteram os recursos máximos.
 * A identificação usa catalogId quando disponível e o nome como fallback
 * para habilidades antigas ou cadastradas manualmente.
 */
export function getAbilityAutomaticResourceBonuses(
  abilities: Agent['abilities'],
  nex: number,
): Pick<ResourceSet, 'hitPoints' | 'effortPoints' | 'sanity'> {
  const hasCalejado = abilities.some((ability) => {
    const catalogId = ability.catalogId?.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-BR')
    const name = ability.name.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-BR')
    return catalogId === 'calejado' || name === 'calejado'
  })

  return {
    hitPoints: { current: 0, maximum: hasCalejado ? Math.floor(nex / 5) : 0 },
    effortPoints: { current: 0, maximum: 0 },
    sanity: { current: 0, maximum: 0 },
  }
}

export function getAutomaticAgentResources(
  characterClass: AgentClass,
  attributes: AgentAttributes,
  nex = 5,
  abilities: Agent['abilities'] = [],
): ResourceSet {
  const resources = getAgentAutomaticResources(characterClass, attributes, nex)
  const bonuses = getAbilityAutomaticResourceBonuses(abilities, nex)

  return {
    hitPoints: {
      current: resources.hitPoints.current + bonuses.hitPoints.maximum,
      maximum: resources.hitPoints.maximum + bonuses.hitPoints.maximum,
    },
    effortPoints: resources.effortPoints,
    sanity: resources.sanity,
  }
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
