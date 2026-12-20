/** Catálogo de itens. As entradas devem ser cadastradas manualmente. */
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

/**
 * Uma entrada-modelo para orientar os cadastros. Para armas, mantenha as
 * propriedades mecânicas esperadas por InventoryTab ao criar novas entradas.
 */
export const ITEM_CATALOG: readonly ItemCatalogEntry[] = Object.freeze([
  {
    id: 'item-exemplo',
    name: 'Item de exemplo',
    section: 'weapon',
    subcategory: 'Exemplo · Corpo a corpo',
    equipmentCategory: 'I',
    spaces: 1,
    summary: 'Substitua pela descrição do item.',
    properties: {
      weaponType: 'melee',
      proficiencyGroup: 'simple',
      proficiencySkill: 'luta',
      attackTypes: ['melee'],
      grip: 'one-handed',
      agile: false,
      damage: '1d6',
      critical: '20/×2',
      damageType: 'impact',
      range: 'melee',
    },
    pending: [],
  },
])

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
