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
    expect(ABILITY_CATALOG.length).toBeGreaterThan(100)
    expect(new Set(ABILITY_CATALOG.map(({ id }) => id)).size).toBe(ABILITY_CATALOG.length)
    const entry = ABILITY_CATALOG.find(({ id }) => id === 'ataque-especial')!
    expect(Object.keys(entry).every((key) => catalogKeys.includes(key))).toBe(true)
    expect(Object.keys(entry)).toContain('availableIn')
    expect(entry.id).toBe(entry.catalogId)
    expect(entry.sourceVersion).toBe('1.3')
    expect(entry.recordType).toBe('class-power')
    const { availableIn: _availableIn, ...ability } = entry
    expect(AgentAbilitySchema.safeParse(ability).success).toBe(true)
  })

  it('filtra por categoria e consulta textual sem alterar o catálogo', () => {
    expect(searchAbilityCatalog('combatant')).toContainEqual(expect.objectContaining({ id: 'ataque-especial' }))
    expect(searchAbilityCatalog('combatant', 'Ataque Especial')).toContainEqual(
      expect.objectContaining({ id: 'ataque-especial', name: 'Ataque Especial' }),
    )
    expect(searchAbilityCatalog('combatant', 'inexistente')).toEqual([])
    expect(ABILITY_CATALOG.length).toBeGreaterThan(100)
  })
})
