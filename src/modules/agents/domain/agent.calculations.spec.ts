import { describe, expect, it } from 'vitest'

import { getAgentCreationDefaults, INITIAL_ATTRIBUTES } from './agent.defaults'
import {
  getAutomaticAgentResources,
  getSkillTrainingBonus,
  recalculateResourcesPreservingManualDeltas,
} from './agent.calculations'

describe('agent calculations', () => {
  it('uses the domain training bonus values', () => {
    expect((['untrained', 'trained', 'veteran', 'expert'] as const).map(getSkillTrainingBonus))
      .toEqual([0, 5, 10, 15])
  })

  it('calculates PV, PE and SAN progression for the three classes by NEX', () => {
    expect(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 10)).toEqual({
      hitPoints: { current: 26, maximum: 26 },
      effortPoints: { current: 6, maximum: 6 },
      sanity: { current: 15, maximum: 15 },
    })
    expect(getAutomaticAgentResources('specialist', INITIAL_ATTRIBUTES, 10)).toEqual({
      hitPoints: { current: 21, maximum: 21 },
      effortPoints: { current: 8, maximum: 8 },
      sanity: { current: 20, maximum: 20 },
    })
    expect(getAutomaticAgentResources('occultist', INITIAL_ATTRIBUTES, 10)).toEqual({
      hitPoints: { current: 16, maximum: 16 },
      effortPoints: { current: 10, maximum: 10 },
      sanity: { current: 25, maximum: 25 },
    })
  })

  it('applies Calejado as an automatic PV bonus based on NEX', () => {
    const abilities = [{ id: 'ability-1', name: 'Calejado', description: 'Efeito passivo.' }]
    expect(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 5, abilities).hitPoints.maximum)
      .toBe(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 5).hitPoints.maximum + 1)
    expect(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 50, abilities).hitPoints.maximum)
      .toBe(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 50).hitPoints.maximum + 10)
    expect(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 50, []).hitPoints.maximum)
      .toBe(getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 50).hitPoints.maximum)
  })

  it('recalculates automatic resource maxima while preserving manual deltas and current values', () => {
    const previousAutomatic = getAutomaticAgentResources('specialist', INITIAL_ATTRIBUTES)
    const nextAttributes = { ...INITIAL_ATTRIBUTES, vigor: 3, presence: 2 }
    const nextAutomatic = getAutomaticAgentResources('specialist', nextAttributes)
    const current = {
      ...previousAutomatic,
      hitPoints: { current: 10, maximum: previousAutomatic.hitPoints.maximum + 4 },
      effortPoints: { current: 2, maximum: previousAutomatic.effortPoints.maximum - 1 },
    }

    const recalculated = recalculateResourcesPreservingManualDeltas(
      current,
      previousAutomatic,
      nextAutomatic,
    )

    expect(recalculated.hitPoints).toEqual({ current: 12, maximum: nextAutomatic.hitPoints.maximum + 4 })
    expect(recalculated.effortPoints).toEqual({ current: 3, maximum: nextAutomatic.effortPoints.maximum - 1 })
    expect(recalculated.sanity).toEqual(current.sanity)
    expect(getAgentCreationDefaults('specialist', nextAttributes).resources).toEqual(nextAutomatic)
  })

  it('moves current values by the automatic maximum delta, clamps them and supports reductions', () => {
    const previous = getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES)
    const next = getAutomaticAgentResources('combatant', INITIAL_ATTRIBUTES, 10)
    const current = {
      ...previous,
      hitPoints: { current: 20, maximum: previous.hitPoints.maximum },
      effortPoints: { current: 2, maximum: previous.effortPoints.maximum },
    }
    const increased = recalculateResourcesPreservingManualDeltas(current, previous, next)
    expect(increased.hitPoints.current).toBe(25)
    expect(increased.effortPoints.current).toBe(5)

    const reduced = recalculateResourcesPreservingManualDeltas(increased, next, previous)
    expect(reduced.hitPoints.current).toBe(20)
    expect(reduced.effortPoints.current).toBe(2)
    expect(recalculateResourcesPreservingManualDeltas(
      { ...current, hitPoints: { current: 0, maximum: current.hitPoints.maximum } }, previous, next,
    ).hitPoints.current).toBe(5)
  })

  it('does not change current values when a resource is edited manually without automatic changes', () => {
    const automatic = getAutomaticAgentResources('specialist', INITIAL_ATTRIBUTES)
    const current = { ...automatic, hitPoints: { current: 7, maximum: automatic.hitPoints.maximum + 2 } }
    expect(recalculateResourcesPreservingManualDeltas(current, automatic, automatic).hitPoints)
      .toEqual(current.hitPoints)
  })
})
