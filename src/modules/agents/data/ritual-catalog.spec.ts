import { describe, expect, it } from 'vitest'
import { AgentRitualSchema } from '../domain/agent-content.schema'
import { getRitualCatalog, ritualCatalog } from './ritual-catalog'

describe('estrutura do catálogo de rituais', () => {
  it('mantém uma entrada-modelo válida para servir de base aos cadastros', () => {
    expect(ritualCatalog).toHaveLength(1)

    const entry = ritualCatalog[0]!
    const { catalogId, sourcePage, ...ritual } = entry

    expect(catalogId).toBe('ritual-exemplo')
    expect(AgentRitualSchema.safeParse({ id: 'ritual-modelo', ...ritual }).success).toBe(true)
    expect(ritual.diceDisciple).toBeTruthy()
    expect(ritual.diceTrue).toBeTruthy()
  })

  it('expõe o catálogo sem permitir mutação acidental da lista', () => {
    expect(getRitualCatalog()).toBe(ritualCatalog)
    expect(getRitualCatalog()).toHaveLength(1)
  })
})
