import { describe, expect, it } from 'vitest'
import { AgentAbilitySchema } from '../domain/agent-content.schema'
import { ABILITY_CATALOG, searchAbilityCatalog } from './ability-catalog'

const catalogKeys = [
  'id',
  'catalogId',
  'sourceVersion',
  'name',
  'category',
  'availableIn',
  'recordType',
  'associatedClass',
  'description',
]

describe('estrutura do catálogo de habilidades', () => {
  it('mantém somente os campos definidos para um registro de catálogo', () => {
    expect(ABILITY_CATALOG).toHaveLength(1)
    const entry = ABILITY_CATALOG[0]!
    expect(Object.keys(entry).sort()).toEqual([...catalogKeys].sort())
    expect(entry.id).toBe(entry.catalogId)
    expect(entry.sourceVersion).toBe('1.3')
    expect(entry.recordType).toBe('class-power')
    const { availableIn: _availableIn, ...ability } = entry
    expect(AgentAbilitySchema.safeParse(ability).success).toBe(true)
  })

  it('filtra por categoria e consulta textual sem alterar o catálogo', () => {
    expect(searchAbilityCatalog('combatant')).toHaveLength(1)
    expect(searchAbilityCatalog('specialist')).toEqual([])
    expect(searchAbilityCatalog('combatant', 'inexistente')).toEqual([])
    expect(ABILITY_CATALOG).toHaveLength(1)
  })
})
