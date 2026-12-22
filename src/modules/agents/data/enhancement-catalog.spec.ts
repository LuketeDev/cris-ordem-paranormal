import { describe, expect, it } from 'vitest'

import { ENHANCEMENT_CATALOG, EnhancementCatalogEntrySchema, getCompatibleEnhancements, getEnhancement } from './enhancement-catalog'
import type { AgentInventoryItem } from '../domain/agent-content.types'

describe('catálogo de melhorias e maldições', () => {
  it('carrega estrutura válida e IDs únicos', () => {
    expect(ENHANCEMENT_CATALOG.length).toBeGreaterThan(0)
    expect(new Set(ENHANCEMENT_CATALOG.map(({ id }) => id)).size).toBe(ENHANCEMENT_CATALOG.length)
    expect(ENHANCEMENT_CATALOG.every((entry) => EnhancementCatalogEntrySchema.safeParse(entry).success)).toBe(true)
  })

  it('pesquisa por ID e filtra compatibilidade do item', () => {
    expect(getEnhancement('accurate')?.name).toBe('Certeira')
    const weapon = { kind: 'weapon', weaponType: 'melee' } as AgentInventoryItem
    const compatible = getCompatibleEnhancements(weapon)
    expect(compatible.map(({ id }) => id)).toContain('accurate')
    expect(compatible.map(({ id }) => id)).not.toContain('silencer')
    expect(compatible.map(({ id }) => id)).not.toContain('dum-dum')
  })
})
