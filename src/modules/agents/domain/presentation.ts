import { SKILL_DEFINITIONS, type SkillId } from './agent.types'
import type {
  AttackRange,
  DamageType,
  EquipmentCategory,
  InventoryKind,
  ParanormalSubtype,
  WeaponGrip,
  WeaponType,
} from './agent-content.types'
import { ITEM_CATALOG } from '../data/item-catalog'

const inventoryKindLabels: Record<InventoryKind, string> = {
  weapon: 'Arma', ammunition: 'Munição', protection: 'Proteção', general: 'Item geral', cursed: 'Item amaldiçoado',
}
const weaponTypeLabels: Record<WeaponType, string> = {
  melee: 'Corpo a corpo', firearm: 'Arma de fogo', thrown: 'Arremesso', shot: 'Disparo', other: 'Outra',
}
const weaponGripLabels: Record<WeaponGrip, string> = {
  light: 'Leve', 'one-handed': 'Uma mão', 'two-handed': 'Duas mãos',
}
const attackRangeLabels: Record<AttackRange, string> = {
  melee: 'Corpo a corpo', short: 'Curto (9 m)', medium: 'Médio (18 m)', long: 'Longo (36 m)', extreme: 'Extremo (90 m)',
}
const damageTypeLabels: Record<DamageType, string> = {
  ballistic: 'Balístico', cutting: 'Corte', electricity: 'Eletricidade', fire: 'Fogo', cold: 'Frio',
  impact: 'Impacto', mental: 'Mental', paranormal: 'Paranormal', piercing: 'Perfuração', chemical: 'Químico',
}
const elementLabels: Record<ParanormalSubtype, string> = {
  knowledge: 'Conhecimento', energy: 'Energia', death: 'Morte', blood: 'Sangue', fear: 'Medo',
}
const categoryLabels: Record<EquipmentCategory, string> = {
  '0': 'Categoria 0', I: 'Categoria I', II: 'Categoria II', III: 'Categoria III', IV: 'Categoria IV',
}

export const getInventoryKindLabel = (value: InventoryKind): string => inventoryKindLabels[value] ?? 'Tipo de item não identificado'
export const getWeaponTypeLabel = (value: WeaponType): string => weaponTypeLabels[value] ?? 'Tipo de arma não identificado'
export const getWeaponGripLabel = (value: WeaponGrip): string => weaponGripLabels[value] ?? 'Empunhadura não identificada'
export const getAttackRangeLabel = (value: AttackRange): string => attackRangeLabels[value] ?? 'Alcance não identificado'
export const getDamageTypeLabel = (value: DamageType): string => {
  const catalogAlias = value as string
  if (catalogAlias === 'cut') return 'Corte'
  if (catalogAlias === 'energy') return 'Energia'
  return damageTypeLabels[value] ?? 'Tipo de dano não identificado'
}
export const getParanormalElementLabel = (value: ParanormalSubtype): string => elementLabels[value] ?? 'Elemento não identificado'
export const getEquipmentCategoryLabel = (value: EquipmentCategory): string => categoryLabels[value] ?? 'Categoria não identificada'
export const getSkillLabel = (value: SkillId): string => SKILL_DEFINITIONS[value]?.name ?? 'Perícia não identificada'

const catalogPropertyLabels: Record<string, string> = {
  agile: 'Ágil', ammunitionType: 'Tipo de munição', attackTypes: 'Formas de ataque', compatibleWeapons: 'Armas compatíveis',
  coneMeters: 'Cone', critical: 'Crítico', damage: 'Dano', damageType: 'Tipo de dano', defenseBonus: 'Bônus de Defesa',
  duration: 'Duração', element: 'Elemento', extraCapacitySpaces: 'Espaços adicionais', grip: 'Empunhadura',
  initialCharges: 'Cargas iniciais', itemType: 'Tipo de item', loadPenalty: 'Penalidade por carga', mentalDamage: 'Dano mental',
  peCost: 'Custo de PE', peGainDice: 'Recuperação de PE', proficiencyGroup: 'Categoria de proficiência',
  proficiencySkill: 'Proficiência', protectionType: 'Tipo de proteção', radiusMeters: 'Raio', range: 'Alcance',
  requiresGrip: 'Empunhadura exigida', resistances: 'Resistências', savingThrow: 'Teste de resistência', skill: 'Perícia',
  skillBonus: 'Bônus em perícia', temporaryPe: 'PE temporários', unarmedDamage: 'Dano desarmado',
  unarmedDamageBonus: 'Bônus de dano desarmado', unique: 'Único', uses: 'Usos', vulnerabilities: 'Vulnerabilidades',
  weaponType: 'Tipo de arma',
}
const proficiencyGroupLabels: Record<string, string> = { simple: 'Simples', tactical: 'Tática', heavy: 'Pesada' }
const protectionTypeLabels: Record<string, string> = { light: 'Leve', heavy: 'Pesada' }
const itemTypeLabels: Record<string, string> = { operational: 'Operacional', paranormal: 'Paranormal', explosive: 'Explosivo', accessory: 'Acessório' }
const ammunitionTypeLabels: Record<string, string> = {
  'short-bullets': 'Balas curtas', 'long-bullets': 'Balas longas', shells: 'Cartuchos', fuel: 'Combustível', arrows: 'Flechas', rocket: 'Foguete',
}

function displayCatalogValue(key: string, value: unknown): string {
  if (key === 'weaponType' && typeof value === 'string') return weaponTypeLabels[value as WeaponType] ?? 'Não informado'
  if (key === 'grip' && typeof value === 'string') return weaponGripLabels[value as WeaponGrip] ?? 'Não informado'
  if (key === 'range' && typeof value === 'string') return attackRangeLabels[value as AttackRange] ?? 'Não informado'
  if (key === 'damageType' && typeof value === 'string') return getDamageTypeLabel(value as DamageType)
  if (key === 'element' && typeof value === 'string') return elementLabels[value as ParanormalSubtype] ?? 'Não informado'
  if ((key === 'proficiencySkill' || key === 'skill') && typeof value === 'string') return SKILL_DEFINITIONS[value as SkillId]?.name ?? 'Não informado'
  if (key === 'proficiencyGroup' && typeof value === 'string') return proficiencyGroupLabels[value] ?? 'Não informado'
  if (key === 'protectionType' && typeof value === 'string') return protectionTypeLabels[value] ?? 'Não informado'
  if (key === 'itemType' && typeof value === 'string') return itemTypeLabels[value] ?? 'Não informado'
  if (key === 'ammunitionType' && typeof value === 'string') return ammunitionTypeLabels[value] ?? 'Não informado'
  if (key === 'attackTypes' && Array.isArray(value)) return value.map((entry) => {
    if (entry === 'melee') return 'Corpo a corpo'
    if (entry === 'thrown') return 'Arremesso'
    if (entry === 'shot' || entry === 'ranged') return 'Disparo'
    if (entry === 'fire') return 'Fogo'
    return 'Não informado'
  }).join(', ')
  if (key === 'compatibleWeapons' && Array.isArray(value)) return value.map((id) => typeof id === 'string' ? ITEM_CATALOG.find((item) => item.id === id)?.name ?? 'Arma não identificada' : 'Arma não identificada').join(', ')
  if (Array.isArray(value)) return value.map((entry) => {
    if (typeof entry !== 'string') return String(entry)
    return damageTypeLabels[entry as DamageType] ?? elementLabels[entry as ParanormalSubtype] ?? entry
  }).join(', ')
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).map(([type, amount]) =>
      `${damageTypeLabels[type as DamageType] ?? elementLabels[type as ParanormalSubtype] ?? 'Outro'} ${String(amount)}`,
    ).join(', ')
  }
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não'
  if (value === null || value === undefined) return 'Não informado'
  return String(value)
}

export function getCatalogPropertyEntries(properties: Readonly<Record<string, unknown>>): { label: string; value: string }[] {
  return Object.entries(properties).flatMap(([key, value]) => {
    const label = catalogPropertyLabels[key]
    return label ? [{ label, value: displayCatalogValue(key, value) }] : []
  })
}

