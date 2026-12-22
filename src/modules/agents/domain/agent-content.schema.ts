import { z } from 'zod'

import { ATTRIBUTE_IDS, SKILL_IDS } from './agent.types'
import {
  ATTACK_RANGES,
  DAMAGE_TYPES,
  ITEM_MODIFICATIONS,
  PARANORMAL_SUBTYPES,
  type AgentAbilityCategory,
  type EquipmentCategory,
  type RitualCircle,
  type RitualElement,
  type RitualExecution,
  type RitualRange,
  type WeaponType,
  type WeaponProficiency,
  type WeaponAttackType,
  type WeaponGrip,
} from './agent-content.types'
import { parseDamageExpression } from './combat.calculations'
import { ENHANCEMENT_CATALOG } from '../data/enhancement-catalog'

const imageUrl = z.union([z.string().trim().url(), z.literal('')]).optional()
const itemCategory = z.enum(['0', 'I', 'II', 'III', 'IV'] satisfies EquipmentCategory[])
const skillId = z.enum(SKILL_IDS)
const damageType = z.enum(DAMAGE_TYPES)
const subtype = z.enum(PARANORMAL_SUBTYPES)
const attackRange = z.enum(ATTACK_RANGES)
const damageExpression = z
  .string()
  .trim()
  .min(1)
  .refine(
    (expression) => parseDamageExpression(expression) !== null,
    'Informe uma expressão de dano válida, como 2d8+3.',
  )
const catalogFields = {
  catalogId: z.string().trim().min(1).optional(),
  catalogVersion: z.string().optional(),
  catalogPage: z.number().int().positive().optional(),
  subcategory: z.string().optional(),
  catalogProperties: z
    .record(
      z.string(),
      z.json(),
    )
    .optional(),
}
const baseWeaponModifications = [
  ...ITEM_MODIFICATIONS.weapon,
  ...ITEM_MODIFICATIONS.firearm,
  ...ENHANCEMENT_CATALOG.filter((entry) => entry.type === 'improvement' && entry.compatibleWith.includes('weapon')).map(({ id }) => id),
] as readonly string[]
const catalogModificationIds = (kind: 'weapon' | 'ammunition' | 'protection' | 'general') =>
  ENHANCEMENT_CATALOG.filter((entry) => entry.compatibleWith.includes(kind)).map(({ id }) => id)
const curseOppositionPairs: readonly [string, string][] = [
  ['blood', 'knowledge'],
  ['knowledge', 'energy'],
  ['energy', 'death'],
  ['death', 'blood'],
]
const hasOpposingCurseElements = (modifications: readonly string[]): boolean => {
  const elements = modifications
    .filter((id) => id.startsWith('maldicao-'))
    .map((id) => id.split('-')[2])
    .filter((element): element is string => Boolean(element))
  return elements.some((element, index) =>
    elements
      .slice(index + 1)
      .some((other) =>
        curseOppositionPairs.some(
          ([a, b]) => (a === element && b === other) || (a === other && b === element),
        ),
      ),
  )
}
const uniqueValues = (items: readonly string[]) => new Set(items).size === items.length

function validateDamageSubtype(
  value: { damageType: string; paranormalSubtype?: string },
  context: z.RefinementCtx,
  typeField: string,
  subtypeField: string,
): void {
  if (value.damageType === 'paranormal' && !value.paranormalSubtype) {
    context.addIssue({
      code: 'custom',
      path: [subtypeField],
      message: 'Selecione o subtipo paranormal.',
    })
  }
  if (value.damageType !== 'paranormal' && value.paranormalSubtype) {
    context.addIssue({
      code: 'custom',
      path: [subtypeField],
      message: 'O subtipo só se aplica ao dano paranormal.',
    })
  }
  void typeField
}

export const AdditionalDamageSchema = z
  .object({
    id: z.string().trim().min(1),
    expression: damageExpression,
    type: damageType,
    paranormalSubtype: subtype.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    validateDamageSubtype(
      { damageType: value.type, paranormalSubtype: value.paranormalSubtype },
      context,
      'type',
      'paranormalSubtype',
    )
  })

const weaponSchema = z
  .object({
    ...catalogFields,
    id: z.string().trim().min(1),
    kind: z.literal('weapon'),
    name: z.string().trim().min(1),
    proficiency: skillId,
    weaponType: z.enum(['melee', 'firearm', 'thrown', 'shot', 'other'] satisfies WeaponType[]),
    proficiencyGroup: z
      .enum(['simple', 'tactical', 'heavy'] satisfies WeaponProficiency[])
      .optional(),
    attackTypes: z
      .array(z.enum(['melee', 'thrown', 'shot', 'fire'] satisfies WeaponAttackType[]))
      .optional(),
    grip: z.enum(['light', 'one-handed', 'two-handed'] satisfies WeaponGrip[]),
    agile: z.boolean().optional(),
    damage: damageExpression,
    secondaryDamage: z
      .string()
      .refine(
        (expression) => !expression.trim() || parseDamageExpression(expression) !== null,
        'Informe uma expressão de dano secundário válida.',
      ),
    critical: z.number().int().min(2).max(20),
    multiplier: z.number().int().min(2),
    damageType,
    paranormalSubtype: subtype.optional(),
    range: attackRange,
    category: itemCategory,
    spaces: z.number().int().min(0),
    modifications: z.array(z.string().trim().min(1)),
    imageUrl,
    description: z.string(),
    combatActionId: z.string().trim().min(1).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    validateDamageSubtype(
      { damageType: value.damageType, paranormalSubtype: value.paranormalSubtype },
      context,
      'damageType',
      'paranormalSubtype',
    )
    if (!uniqueValues(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Modificações iguais não se acumulam.',
      })
    }
    if (
      value.modifications.some(
        (modification) =>
          !baseWeaponModifications.includes(modification) &&
          !catalogModificationIds('weapon').includes(modification) &&
          !modification.startsWith('maldicao-armas-'),
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'A modificação não é compatível com armas.',
      })
    }
    if (hasOpposingCurseElements(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Maldições de elementos opressores não podem coexistir.',
      })
    }
  })

const ammunitionSchema = z
  .object({
    ...catalogFields,
    id: z.string().trim().min(1),
    kind: z.literal('ammunition'),
    name: z.string().trim().min(1),
    category: itemCategory,
    spaces: z.number().int().min(0),
    modifications: z.array(z.string().trim().min(1)),
    imageUrl,
    description: z.string(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.modifications.some((id) =>
      !ITEM_MODIFICATIONS.ammunition.includes(id as never) && !catalogModificationIds('ammunition').includes(id),
    )) {
      context.addIssue({ code: 'custom', path: ['modifications'], message: 'A modificação não é compatível com munições.' })
    }
    if (!uniqueValues(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Modificações iguais não se acumulam.',
      })
    }
    if (value.modifications.length && !['Balas curtas', 'Balas longas'].includes(value.name)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Dum Dum e Explosiva só podem ser aplicadas a balas curtas ou longas.',
      })
    }
  })

const protectionSchema = z
  .object({
    ...catalogFields,
    id: z.string().trim().min(1),
    kind: z.literal('protection'),
    name: z.string().trim().min(1),
    defense: z.number().int(),
    category: itemCategory,
    spaces: z.number().int().min(0),
    modifications: z.array(z.string().trim().min(1)),
    imageUrl,
    description: z.string(),
    equipped: z.boolean(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!uniqueValues(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Modificações iguais não se acumulam.',
      })
    }
    if (
      value.modifications.some(
        (id) =>
          !ITEM_MODIFICATIONS.protection.includes(id as never) &&
          !catalogModificationIds('protection').includes(id) &&
          !id.startsWith('maldicao-protecoes-'),
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'A modificação não é compatível com proteções.',
      })
    }
    if (
      value.modifications.some(
        (id) => id.startsWith('maldicao-') && !id.startsWith('maldicao-protecoes-'),
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Maldição incompatível com proteções.',
      })
    }
    if (value.modifications.includes('anti-bomb') || value.modifications.includes('armored')) {
      const heavy =
        value.name.toLocaleLowerCase('pt-BR').includes('pesada') ||
        value.catalogProperties?.armorType === 'heavy'
      if (!heavy)
        context.addIssue({
          code: 'custom',
          path: ['modifications'],
          message: 'Antibombas e Blindada exigem proteção pesada.',
        })
    }
    if (value.modifications.includes('discrete')) {
      const light =
        value.name.toLocaleLowerCase('pt-BR').includes('leve') ||
        value.catalogProperties?.armorType === 'light'
      if (!light)
        context.addIssue({
          code: 'custom',
          path: ['modifications'],
          message: 'Discreta exige proteção leve.',
        })
    }
    if (value.modifications.includes('discrete') && value.modifications.includes('reinforced')) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Reforçada e Discreta não podem coexistir.',
      })
    }
    if (hasOpposingCurseElements(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Maldições de elementos opressores não podem coexistir.',
      })
    }
  })

const generalItemSchema = z
  .object({
    ...catalogFields,
    id: z.string().trim().min(1),
    kind: z.literal('general'),
    name: z.string().trim().min(1),
    category: itemCategory,
    spaces: z.number().int().min(0),
    tag: z.string(),
    modifications: z.array(z.string()),
    imageUrl,
    description: z.string(),
  })
  .strict()
  .superRefine((value, context) => {
    const curseMods = value.modifications.filter((id) => id.startsWith('maldicao-'))
    if (
      curseMods.some((id) => !id.startsWith('maldicao-acessorios-')) ||
      (curseMods.length > 0 && value.subcategory !== 'Acessório')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Maldições de acessórios só podem ser aplicadas a acessórios.',
      })
    }
    if (hasOpposingCurseElements(value.modifications)) {
      context.addIssue({
        code: 'custom',
        path: ['modifications'],
        message: 'Maldições de elementos opressores não podem coexistir.',
      })
    }
  })

const cursedItemSchema = z
  .object({
    ...catalogFields,
    id: z.string().trim().min(1),
    kind: z.literal('cursed'),
    name: z.string().trim().min(1),
    element: z.enum([...PARANORMAL_SUBTYPES, 'varia']),
    category: itemCategory,
    spaces: z.number().int().min(0),
    countsAsCurse: z.literal(true).optional(),
    imageUrl,
    description: z.string(),
  })
  .strict()

export const AgentInventoryItemSchema = z.discriminatedUnion('kind', [
  weaponSchema,
  ammunitionSchema,
  protectionSchema,
  generalItemSchema,
  cursedItemSchema,
])

export const AgentCombatActionSchema = z
  .object({
    id: z.string().trim().min(1),
    sourceInventoryItemId: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1),
    damage: damageExpression,
    critical: z.number().int().min(2).max(20),
    multiplier: z.number().int().min(2),
    attackBonus: z.number().int(),
    abilityBonus: z.number().int(),
    damageType,
    paranormalSubtype: subtype.optional(),
    range: attackRange,
    skill: skillId,
    damageAttribute: z.enum(ATTRIBUTE_IDS).nullable(),
    additionalDamages: z.array(AdditionalDamageSchema),
    imageUrl,
  })
  .strict()
  .superRefine((value, context) => {
    validateDamageSubtype(
      { damageType: value.damageType, paranormalSubtype: value.paranormalSubtype },
      context,
      'damageType',
      'paranormalSubtype',
    )
    if (!uniqueIds(value.additionalDamages)) {
      context.addIssue({
        code: 'custom',
        path: ['additionalDamages'],
        message: 'Cada dano adicional precisa ter um ID único.',
      })
    }
  })

const abilityCategory = z.enum([
  'combatant',
  'specialist',
  'occultist',
  'origin',
  'paranormal-power',
] satisfies AgentAbilityCategory[])

export const AgentAbilitySchema = z
  .object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1),
    category: abilityCategory.optional(),
    description: z.string().trim().min(1, 'A descrição da habilidade é obrigatória.'),
    imageUrl,
    catalogId: z.string().trim().min(1).optional(),
    sourcePage: z.number().int().positive().optional(),
    sourceVersion: z.literal('1.3').optional(),
    recordType: z
      .enum(['class-feature', 'class-power', 'track', 'origin-power', 'paranormal-power'])
      .optional(),
    associatedClass: z.enum(['combatant', 'specialist', 'occultist']).optional(),
    associatedOrigin: z.string().trim().min(1).optional(),
    track: z.string().trim().min(1).optional(),
    element: z.enum(['knowledge', 'energy', 'death', 'blood', 'fear']).optional(),
    nexMinimum: z.union([z.number().int().min(5).max(95).multipleOf(5), z.literal(99)]).optional(),
    costPE: z.union([z.number().nonnegative(), z.string().trim().min(1)]).optional(),
    action: z.string().trim().min(1).optional(),
    duration: z.string().trim().min(1).optional(),
    range: z.string().trim().min(1).optional(),
    target: z.string().trim().min(1).optional(),
    requirements: z.array(z.string().trim().min(1)).optional(),
    grantedSkills: z.array(z.string().trim().min(1)).optional(),
    variants: z.array(z.string().trim().min(1)).optional(),
  })
  .strict()

export const AgentRitualSchema = z
  .object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1, 'Informe o nome do ritual.'),
    element: z.enum([
      'knowledge',
      'energy',
      'death',
      'blood',
      'fear',
      'varia',
    ] satisfies RitualElement[]),
    circle: z.enum(['1', '2', '3', '4'] satisfies RitualCircle[]),
    execution: z.enum([
      'free',
      'movement',
      'reaction',
      'standard',
      'full-round',
      'minutes',
      'hours',
      'days',
    ] satisfies RitualExecution[]),
    range: z.enum([
      'personal',
      'touch',
      'short',
      'medium',
      'long',
      'extreme',
      'unlimited',
    ] satisfies RitualRange[]),
    area: z.string(),
    target: z.string(),
    duration: z.string(),
    resistance: z.string(),
    dice: z.string(),
    diceDisciple: z.string(),
    diceTrue: z.string(),
    imageUrl,
    description: z.string().trim().min(1, 'A descrição do ritual é obrigatória.'),
  })
  .strict()

export const InventoryDetailsSchema = z
  .object({
    prestige: z.string(),
    rank: z.enum([
      'mundano',
      'recruit',
      'operator',
      'special-operations-agent',
      'operations-officer',
      'elite-agent',
    ]),
    creditLimit: z.enum(['low', 'medium', 'high', 'unlimited']),
    itemLimits: z
      .object({ I: z.number(), II: z.number(), III: z.number(), IV: z.number() })
      .strict(),
  })
  .strict()

const uniqueIds = <T extends { id: string }>(items: T[]): boolean =>
  new Set(items.map((item) => item.id)).size === items.length

export function occurrenceIdsAreUnique(agent: {
  inventory: { id: string }[]
  attacks: { id: string }[]
  abilities: { id: string }[]
  rituals: { id: string }[]
}): boolean {
  return (
    uniqueIds(agent.inventory) &&
    uniqueIds(agent.attacks) &&
    uniqueIds(agent.abilities) &&
    uniqueIds(agent.rituals)
  )
}

export function inventoryCombatLinksAreValid(agent: {
  inventory: { id: string; kind: string; combatActionId?: string }[]
  attacks: { id: string; sourceInventoryItemId?: string }[]
}): boolean {
  return (
    agent.inventory.every((item) => {
      if (item.kind !== 'weapon' || !item.combatActionId) return true
      return agent.attacks.some(
        (action) => action.id === item.combatActionId && action.sourceInventoryItemId === item.id,
      )
    }) &&
    agent.attacks.every((action) => {
      if (!action.sourceInventoryItemId) return true
      return agent.inventory.some(
        (item) =>
          item.id === action.sourceInventoryItemId &&
          item.kind === 'weapon' &&
          item.combatActionId === action.id,
      )
    })
  )
}
