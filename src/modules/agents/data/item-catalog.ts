import itemCatalogJson from './item-catalog.json'

/** Catálogo de itens. Cadastros ficam em item-catalog.json. */
export type CatalogSection = 'weapon' | 'ammunition' | 'protection' | 'accessory' | 'explosive' | 'operational' | 'paranormal' | 'modification' | 'cursed-modification' | 'cursed-special'
export type CatalogElement = 'knowledge' | 'energy' | 'death' | 'blood' | 'fear' | 'varia'

export interface ItemCatalogEntry {
  id: string
  name: string
  section: CatalogSection
  subcategory: string
  equipmentCategory: '0' | 'I' | 'II' | 'III' | 'IV' | 'unknown'
  spaces: number | 'none' | 'unknown'
  summary: string
  properties: Readonly<Record<string, string | number | boolean | null | string[]>>
  element?: CatalogElement
  sourcePage?: number
  pending: readonly string[]
}

export const ITEM_CATALOG: readonly ItemCatalogEntry[] = Object.freeze(
  itemCatalogJson as ItemCatalogEntry[],
)

export const ITEM_CATALOG_SECTIONS: readonly { id: CatalogSection; label: string }[] = Object.freeze([
  { id: 'weapon', label: 'Armas' },
  { id: 'ammunition', label: 'Munições' },
  { id: 'protection', label: 'Proteções' },
  { id: 'accessory', label: 'Acessórios' },
  { id: 'explosive', label: 'Explosivos' },
  { id: 'operational', label: 'Itens operacionais' },
  { id: 'paranormal', label: 'Itens paranormais' },
  { id: 'modification', label: 'Modificações' },
  { id: 'cursed-modification', label: 'Maldições' },
  { id: 'cursed-special', label: 'Itens amaldiçoados especiais' },
])

export function searchCatalog(section: CatalogSection, query = ''): ItemCatalogEntry[] {
  const needle = query.trim().toLocaleLowerCase('pt-BR')
  return ITEM_CATALOG.filter((item) => item.section === section
    && (!needle || `${item.name} ${item.subcategory} ${item.summary}`.toLocaleLowerCase('pt-BR').includes(needle)))
}
