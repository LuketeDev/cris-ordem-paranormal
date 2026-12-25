import { describe, expect, it } from 'vitest'
import { AgentRitualSchema } from '../domain/agent-content.schema'
import { getRitualCatalog, ritualCatalog } from './ritual-catalog'

describe('estrutura do catálogo de rituais', () => {
  it('mantém uma entrada-modelo válida para servir de base aos cadastros', () => {
    expect(ritualCatalog.length).toBeGreaterThan(80)
    expect(new Set(ritualCatalog.map(({ catalogId }) => catalogId)).size).toBe(ritualCatalog.length)
    const entry = ritualCatalog.find((candidate) => candidate.catalogId === 'alterar-destino')!
    const { catalogId, sourcePage, ...ritual } = entry

    expect(catalogId).toBe('alterar-destino')
    expect(AgentRitualSchema.safeParse({ id: 'ritual-modelo', ...ritual }).success).toBe(true)
    expect(ritual.name).toBe('Alterar Destino')
    expect(ritual.element).toBe('energy')
  })

  it('expõe o catálogo sem permitir mutação acidental da lista', () => {
    expect(getRitualCatalog()).toBe(ritualCatalog)
    expect(getRitualCatalog().length).toBeGreaterThan(80)
  })
})
