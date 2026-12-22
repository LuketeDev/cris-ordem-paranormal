import type { AttributeId, SkillId } from './agent.types'

export const DAMAGE_TYPES = [
  'ballistic',
  'cutting',
  'electricity',
  'fire',
  'cold',
  'impact',
  'mental',
  'paranormal',
  'piercing',
  'chemical',
] as const
export type DamageType = (typeof DAMAGE_TYPES)[number]

export const PARANORMAL_SUBTYPES = ['knowledge', 'energy', 'fear', 'death', 'blood'] as const
export type ParanormalSubtype = (typeof PARANORMAL_SUBTYPES)[number]

export const ATTACK_RANGES = ['melee', 'short', 'medium', 'long', 'extreme'] as const
export type AttackRange = (typeof ATTACK_RANGES)[number]

export interface AdditionalDamage {
  id: string
  expression: string
  type: DamageType
  paranormalSubtype?: ParanormalSubtype
}

export type CatalogPropertyValue =
  | string
  | number
  | boolean
  | null
  | CatalogPropertyValue[]
  | { [key: string]: CatalogPropertyValue }
export type CatalogProperties = Record<string, CatalogPropertyValue>

export interface AgentCombatAction {
  id: string
  sourceInventoryItemId?: string
  name: string
  damage: string
  critical: number
  multiplier: number
  attackBonus: number
  abilityBonus: number
  damageType: DamageType
  paranormalSubtype?: ParanormalSubtype
  range: AttackRange
  skill: SkillId
  damageAttribute: AttributeId | null
  additionalDamages: AdditionalDamage[]
  imageUrl?: string
}

export const ITEM_MODIFICATIONS = {
  weapon: ['accurate', 'cruel', 'discrete', 'dangerous', 'tactical'],
  firearm: [
    'extended',
    'heavy-caliber',
    'compensator',
    'automatic-bolt',
    'laser-sight',
    'telescopic-sight',
    'silencer',
    'thermal-vision',
  ],
  ammunition: ['dum-dum', 'explosive'],
  protection: ['anti-bomb', 'armored', 'discrete', 'reinforced'],
} as const

export const ACCESSORY_MODIFICATIONS = [
  'mod-acessorio-aprimorado',
  'mod-acessorio-discreto',
  'mod-acessorio-funcao-adicional',
  'mod-acessorio-instrumental',
] as const

export type WeaponModification =
  (typeof ITEM_MODIFICATIONS.weapon)[number] | (typeof ITEM_MODIFICATIONS.firearm)[number]
/** Persisted IDs are strings so JSON catalog entries can be added without a type edit. */
export type AmmunitionModification = string
export type ProtectionModification = (typeof ITEM_MODIFICATIONS.protection)[number]
export type GeneralModification = string
export type EquipmentCategory = '0' | 'I' | 'II' | 'III' | 'IV'
export type ItemCategory = 'I' | 'II' | 'III' | 'IV'
export type WeaponType = 'melee' | 'firearm' | 'thrown' | 'shot' | 'other'
export type WeaponGrip = 'light' | 'one-handed' | 'two-handed'
export type WeaponProficiency = 'simple' | 'tactical' | 'heavy'
export type WeaponAttackType = 'melee' | 'thrown' | 'shot' | 'fire'

interface InventoryItemBase {
  id: string
  name: string
  spaces: number
  imageUrl?: string
  description: string
  catalogId?: string
  catalogVersion?: string
  catalogPage?: number
  subcategory?: string
  catalogProperties?: CatalogProperties
}

export interface WeaponItem extends InventoryItemBase {
  kind: 'weapon'
  proficiency: SkillId
  proficiencyGroup?: WeaponProficiency
  weaponType: WeaponType
  attackTypes?: WeaponAttackType[]
  grip: WeaponGrip
  agile?: boolean
  damage: string
  secondaryDamage: string
  critical: number
  multiplier: number
  damageType: DamageType
  paranormalSubtype?: ParanormalSubtype
  range: AttackRange
  category: EquipmentCategory
  modifications: string[]
  combatActionId?: string
}

export interface AmmunitionItem extends InventoryItemBase {
  kind: 'ammunition'
  category: EquipmentCategory
  modifications: AmmunitionModification[]
}

export interface ProtectionItem extends InventoryItemBase {
  kind: 'protection'
  defense: number
  category: EquipmentCategory
  modifications: string[]
  equipped: boolean
}

export interface GeneralItem extends InventoryItemBase {
  kind: 'general'
  category: EquipmentCategory
  tag: string
  modifications: GeneralModification[]
}

export interface CursedItem extends InventoryItemBase {
  kind: 'cursed'
  element: ParanormalSubtype | 'varia'
  category: EquipmentCategory
  countsAsCurse?: true
}

export type AgentInventoryItem =
  WeaponItem | AmmunitionItem | ProtectionItem | GeneralItem | CursedItem
export type InventoryKind = AgentInventoryItem['kind']

export type AgentAbilityCategory =
  'combatant' | 'specialist' | 'occultist' | 'origin' | 'paranormal-power'

export interface AgentAbility {
  id: string
  name: string
  category?: AgentAbilityCategory
  description: string
  imageUrl?: string
  catalogId?: string
  sourcePage?: number
  sourceVersion?: '1.3'
  recordType?: 'class-feature' | 'class-power' | 'track' | 'origin-power' | 'paranormal-power'
  associatedClass?: 'combatant' | 'specialist' | 'occultist'
  associatedOrigin?: string
  track?: string
  element?: ParanormalSubtype
  nexMinimum?: number
  costPE?: number | string
  action?: string
  duration?: string
  range?: string
  target?: string
  requirements?: string[]
  grantedSkills?: string[]
  variants?: string[]
}

export type RitualElement = ParanormalSubtype | 'varia'
export type RitualCircle = '1' | '2' | '3' | '4'
export type RitualExecution =
  'free' | 'movement' | 'reaction' | 'standard' | 'full-round' | 'minutes' | 'hours' | 'days'
export type RitualRange =
  'personal' | 'touch' | 'short' | 'medium' | 'long' | 'extreme' | 'unlimited'

export interface AgentRitual {
  id: string
  name: string
  element: RitualElement
  circle: RitualCircle
  execution: RitualExecution
  range: RitualRange
  area: string
  target: string
  duration: string
  description: string
  resistance: string
  dice: string
  diceDisciple: string
  diceTrue: string
  imageUrl?: string
}

export type AgentRank =
  | 'mundano'
  | 'recruit'
  | 'operator'
  | 'special-operations-agent'
  | 'operations-officer'
  | 'elite-agent'
export type CreditLimit = 'low' | 'medium' | 'high' | 'unlimited'

export interface InventoryDetails {
  prestige: string
  rank: AgentRank
  creditLimit: CreditLimit
  itemLimits: Record<ItemCategory, number>
}
