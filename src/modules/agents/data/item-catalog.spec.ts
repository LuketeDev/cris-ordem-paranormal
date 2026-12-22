import { describe, expect, it } from 'vitest'
import { ITEM_CATALOG, ITEM_CATALOG_SECTIONS, searchCatalog } from './item-catalog'

describe('estrutura do catálogo de itens', () => {
  it('mantém o catálogo preenchido com identificadores únicos e armas válidas', () => {
    expect(ITEM_CATALOG.length).toBeGreaterThan(1)
    const item = ITEM_CATALOG.find(({ section }) => section === 'weapon')!
    expect(item.id).toBeTruthy()
    expect(item.properties).toMatchObject({ weaponType: expect.any(String), proficiencySkill: expect.any(String) })
    expect(new Set(ITEM_CATALOG.map(({ id }) => id)).size).toBe(ITEM_CATALOG.length)
  })

  it('expõe as seções atuais e filtra as entradas existentes', () => {
    expect(ITEM_CATALOG_SECTIONS.map(({ id }) => id)).toEqual([
      'weapon', 'ammunition', 'protection', 'general', 'modification',
      'cursed-modification', 'cursed-special',
    ])
    expect(searchCatalog('weapon').length).toBeGreaterThan(1)
    expect(searchCatalog('general').length).toBeGreaterThan(0)
    expect(searchCatalog('weapon', 'não existe')).toEqual([])
  })
})
