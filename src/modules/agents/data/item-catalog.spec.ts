import { describe, expect, it } from 'vitest'
import { ITEM_CATALOG, ITEM_CATALOG_SECTIONS, searchCatalog } from './item-catalog'

describe('estrutura do catálogo de itens', () => {
  it('mantém uma entrada-modelo com identificador único e propriedades de arma', () => {
    expect(ITEM_CATALOG).toHaveLength(1)
    const item = ITEM_CATALOG[0]!
    expect(item.id).toBeTruthy()
    expect(item.properties).toMatchObject({ weaponType: 'melee', proficiencySkill: 'luta', damage: '1d6' })
    expect(new Set(ITEM_CATALOG.map(({ id }) => id)).size).toBe(ITEM_CATALOG.length)
  })

  it('expõe todas as seções mesmo quando ainda não possuem entradas', () => {
    expect(ITEM_CATALOG_SECTIONS.map(({ id }) => id)).toEqual([
      'weapon', 'ammunition', 'protection', 'accessory', 'explosive',
      'operational', 'paranormal', 'modification', 'cursed-modification', 'cursed-special',
    ])
    expect(searchCatalog('weapon')).toHaveLength(1)
    expect(searchCatalog('ammunition')).toEqual([])
    expect(searchCatalog('weapon', 'não existe')).toEqual([])
  })
})
