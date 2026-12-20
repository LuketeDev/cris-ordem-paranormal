import { describe, expect, it } from 'vitest'
import { AgentAbilitySchema } from '../domain/agent-content.schema'
import { ABILITY_CATALOG, searchAbilityCatalog } from './ability-catalog'

describe('estrutura do catálogo de habilidades', () => {
  it('mantém uma entrada-modelo válida e identificável', () => {
    expect(ABILITY_CATALOG).toHaveLength(1)
    const { availableIn: _availableIn, ...entry } = ABILITY_CATALOG[0]!
    expect(AgentAbilitySchema.safeParse(entry).success).toBe(true)
    expect(entry.catalogId).toBeTruthy()
    expect(entry.recordType).toBe('class-power')
  })

  it('filtra por categoria e consulta textual sem alterar o catálogo', () => {
    expect(searchAbilityCatalog('combatant')).toHaveLength(1)
    expect(searchAbilityCatalog('specialist')).toEqual([])
    expect(searchAbilityCatalog('combatant', 'inexistente')).toEqual([])
    expect(ABILITY_CATALOG).toHaveLength(1)
  })
})
