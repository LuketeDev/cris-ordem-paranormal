import { AgentSchema, AgentAttributesSchema } from './agent.schema'
import {
  getAgentAutomaticResources,
  getAgentCreationDefaults,
  INITIAL_ATTRIBUTES,
  INITIAL_NEX,
} from './agent.defaults'
import { AGENT_ORIGINS } from '../data/origins'
import type { Agent, AgentFunctionalData } from './agent.types'

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export class AgentJsonImportError extends Error {
  constructor(
    readonly stage: 'json-parse' | 'validation',
    readonly causeValue: unknown,
  ) {
    super(stage === 'json-parse' ? 'Arquivo JSON inválido.' : 'Dados da ficha incompatíveis.')
    this.name = 'AgentJsonImportError'
  }
}

function pick(record: UnknownRecord, keys: readonly string[]): UnknownRecord {
  return Object.fromEntries(keys.filter((key) => key in record).map((key) => [key, record[key]]))
}

function withDefaults(value: unknown, defaults: UnknownRecord, keys: readonly string[]): unknown {
  if (value === undefined) return structuredClone(defaults)
  if (!isRecord(value)) return value
  return { ...structuredClone(defaults), ...pick(value, keys) }
}

function cleanList(value: unknown, keys: readonly string[]): unknown {
  return Array.isArray(value)
    ? value.map((entry) => (isRecord(entry) ? pick(entry, keys) : entry))
    : value
}

function cleanInventory(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  const fieldsByKind: Record<string, readonly string[]> = {
    weapon: [
      'id',
      'kind',
      'name',
      'spaces',
      'imageUrl',
      'description',
      'catalogId',
      'catalogVersion',
      'catalogPage',
      'subcategory',
      'catalogProperties',
      'proficiency',
      'weaponType',
      'grip',
      'damage',
      'secondaryDamage',
      'critical',
      'multiplier',
      'damageType',
      'paranormalSubtype',
      'range',
      'category',
      'modifications',
      'combatActionId',
    ],
    ammunition: [
      'id',
      'kind',
      'name',
      'spaces',
      'imageUrl',
      'description',
      'catalogId',
      'catalogVersion',
      'catalogPage',
      'subcategory',
      'catalogProperties',
      'category',
      'modifications',
    ],
    protection: [
      'id',
      'kind',
      'name',
      'spaces',
      'imageUrl',
      'description',
      'catalogId',
      'catalogVersion',
      'catalogPage',
      'subcategory',
      'catalogProperties',
      'defense',
      'category',
      'modifications',
      'equipped',
    ],
    general: [
      'id',
      'kind',
      'name',
      'spaces',
      'imageUrl',
      'description',
      'catalogId',
      'catalogVersion',
      'catalogPage',
      'subcategory',
      'catalogProperties',
      'category',
      'tag',
      'modifications',
    ],
    cursed: [
      'id',
      'kind',
      'name',
      'spaces',
      'imageUrl',
      'description',
      'catalogId',
      'catalogVersion',
      'catalogPage',
      'subcategory',
      'catalogProperties',
      'element',
      'category',
      'countsAsCurse',
    ],
  }
  return value.map((entry) => {
    if (!isRecord(entry)) return entry
    const fields = fieldsByKind[String(entry.kind)] ?? ['kind']
    return pick(entry, fields)
  })
}

const ATTACK_FIELDS = [
  'id',
  'sourceInventoryItemId',
  'name',
  'damage',
  'critical',
  'multiplier',
  'attackBonus',
  'abilityBonus',
  'damageType',
  'paranormalSubtype',
  'range',
  'skill',
  'damageAttribute',
  'imageUrl',
  'additionalDamages',
] as const

function cleanAttacks(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value.map((entry) => {
    if (!isRecord(entry)) return entry
    const attack = pick(entry, ATTACK_FIELDS)
    if (Array.isArray(attack.additionalDamages)) {
      attack.additionalDamages = cleanList(attack.additionalDamages, [
        'id',
        'expression',
        'type',
        'paranormalSubtype',
      ])
    }
    return attack
  })
}

function freshId(): string {
  return crypto.randomUUID()
}

function reidentifyOccurrences(data: UnknownRecord): void {
  const inventoryIds = new Map<string, string>()
  const attackIds = new Map<string, string>()

  if (Array.isArray(data.inventory)) {
    data.inventory = data.inventory.map((entry) => {
      if (!isRecord(entry)) return entry
      const oldId = typeof entry.id === 'string' ? entry.id : undefined
      const id = freshId()
      if (oldId) inventoryIds.set(oldId, id)
      return { ...entry, id }
    })
  }
  if (Array.isArray(data.attacks)) {
    data.attacks = data.attacks.map((entry) => {
      if (!isRecord(entry)) return entry
      const oldId = typeof entry.id === 'string' ? entry.id : undefined
      const id = freshId()
      if (oldId) attackIds.set(oldId, id)
      return {
        ...entry,
        id,
        ...(Array.isArray(entry.additionalDamages)
          ? {
              additionalDamages: entry.additionalDamages.map((damage) =>
                isRecord(damage) ? { ...damage, id: freshId() } : damage,
              ),
            }
          : {}),
      }
    })
  }
  if (Array.isArray(data.inventory)) {
    data.inventory = data.inventory.map((entry) => {
      if (!isRecord(entry)) return entry
      return entry.kind === 'weapon' && typeof entry.combatActionId === 'string'
        ? { ...entry, combatActionId: attackIds.get(entry.combatActionId) ?? entry.combatActionId }
        : entry
    })
  }
  if (Array.isArray(data.attacks)) {
    data.attacks = data.attacks.map((entry) => {
      if (!isRecord(entry)) return entry
      return typeof entry.sourceInventoryItemId === 'string'
        ? {
            ...entry,
            sourceInventoryItemId:
              inventoryIds.get(entry.sourceInventoryItemId) ?? entry.sourceInventoryItemId,
          }
        : entry
    })
  }
  for (const key of ['abilities', 'rituals'] as const) {
    if (Array.isArray(data[key])) {
      data[key] = data[key].map((entry) => (isRecord(entry) ? { ...entry, id: freshId() } : entry))
    }
  }
}

function normalizeAgentImportData(parsed: unknown): AgentFunctionalData {
  if (!isRecord(parsed)) throw new TypeError('O JSON da ficha precisa ser um objeto.')

  const characterClass = parsed.characterClass
  if (
    characterClass !== 'combatant' &&
    characterClass !== 'specialist' &&
    characterClass !== 'occultist'
  ) {
    throw new TypeError('Classe ausente ou inválida.')
  }
  if (
    typeof parsed.origin !== 'string' ||
    !AGENT_ORIGINS.some((origin) => origin.id === parsed.origin)
  ) {
    throw new TypeError('Origem ausente ou inválida.')
  }

  const nex = parsed.nex === undefined ? INITIAL_NEX : parsed.nex
  const attributes = AgentAttributesSchema.parse(
    withDefaults(parsed.attributes, INITIAL_ATTRIBUTES, [
      'agility',
      'strength',
      'intellect',
      'presence',
      'vigor',
    ]),
  )
  const creationDefaults = getAgentCreationDefaults(characterClass, attributes)
  const automaticResources = getAgentAutomaticResources(characterClass, attributes, nex as number)
  const combatDefaults = creationDefaults.combat
  const data: UnknownRecord = {
    name: parsed.name,
    playerName: parsed.playerName,
    origin: parsed.origin,
    characterClass,
    nex,
    attributes,
    skills: cleanList(parsed.skills === undefined ? creationDefaults.skills : parsed.skills, [
      'id',
      'training',
      'otherBonus',
    ]),
    resources: withDefaults(parsed.resources, automaticResources, [
      'hitPoints',
      'effortPoints',
      'sanity',
    ]),
    combat: withDefaults(parsed.combat, combatDefaults, [
      'defense',
      'defenseBonus',
      'resistances',
      'proficiencies',
      'protection',
      'block',
      'dodge',
      'counterattack',
      'defensePenalty',
    ]),
    abilities: cleanList(parsed.abilities === undefined ? [] : parsed.abilities, [
      'id',
      'name',
      'category',
      'description',
      'imageUrl',
      'catalogId',
      'sourcePage',
      'sourceVersion',
      'recordType',
      'associatedClass',
      'associatedOrigin',
      'track',
      'element',
      'nexMinimum',
      'costPE',
      'action',
      'duration',
      'range',
      'target',
      'requirements',
      'grantedSkills',
      'variants',
    ]),
    rituals: cleanList(parsed.rituals === undefined ? [] : parsed.rituals, [
      'id',
      'name',
      'element',
      'circle',
      'execution',
      'range',
      'area',
      'target',
      'duration',
      'description',
      'resistance',
      'dice',
      'diceDisciple',
      'diceTrue',
      'imageUrl',
      'description',
    ]),
    inventory: cleanInventory(parsed.inventory === undefined ? [] : parsed.inventory),
    attacks: cleanAttacks(parsed.attacks === undefined ? [] : parsed.attacks),
    description: parsed.description === undefined ? '' : parsed.description,
  }

  if (isRecord(data.resources)) {
    for (const key of ['hitPoints', 'effortPoints', 'sanity'] as const) {
      data.resources[key] = withDefaults(data.resources[key], automaticResources[key], [
        'current',
        'maximum',
      ])
    }
  }
  if (isRecord(data.combat)) {
    data.combat.resistances = data.combat.resistances ?? {}
    data.combat.proficiencies = data.combat.proficiencies ?? []
  }
  if (parsed.descriptionSections !== undefined) {
    data.descriptionSections = withDefaults(
      parsed.descriptionSections,
      {
        notes: '',
        appearance: '',
        personality: '',
        history: '',
        objective: '',
      },
      ['notes', 'appearance', 'personality', 'history', 'objective'],
    )
  }
  if (parsed.inventoryDetails !== undefined) {
    if (isRecord(parsed.inventoryDetails)) {
      const details = pick(parsed.inventoryDetails, [
        'prestige',
        'rank',
        'creditLimit',
        'itemLimits',
      ])
      if (isRecord(details.itemLimits))
        details.itemLimits = pick(details.itemLimits, ['I', 'II', 'III', 'IV'])
      data.inventoryDetails = details
    } else {
      data.inventoryDetails = parsed.inventoryDetails
    }
  }
  if (parsed.ritualDifficultyModifier !== undefined)
    data.ritualDifficultyModifier = parsed.ritualDifficultyModifier

  reidentifyOccurrences(data)

  const validated = AgentSchema.parse({
    ...data,
    id: 'import-validation',
    ownerId: 'import-validation',
    createdAt: new Date(0).toISOString(),
    portraitPath: null,
    portraitCleanupPath: null,
    permissions: { private: false, canDMEdit: true, canAnyoneEdit: false },
    documentVersion: 1,
  })
  const {
    name,
    playerName,
    origin,
    characterClass: validatedClass,
    nex: validatedNex,
    attributes: validatedAttributes,
    skills,
    resources,
    combat,
    abilities,
    rituals,
    inventory,
    attacks,
    inventoryDetails,
    ritualDifficultyModifier,
    description,
    descriptionSections,
  } = validated
  return {
    name,
    playerName,
    origin,
    characterClass: validatedClass,
    nex: validatedNex,
    attributes: validatedAttributes,
    skills,
    resources,
    combat,
    abilities,
    rituals,
    inventory,
    attacks,
    ...(inventoryDetails ? { inventoryDetails } : {}),
    ...(ritualDifficultyModifier !== undefined ? { ritualDifficultyModifier } : {}),
    description,
    ...(descriptionSections ? { descriptionSections } : {}),
  }
}

export function parseAgentImportJson(json: string): AgentFunctionalData {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch (error) {
    throw new AgentJsonImportError('json-parse', error)
  }
  try {
    return normalizeAgentImportData(parsed)
  } catch (error) {
    throw new AgentJsonImportError('validation', error)
  }
}

export function serializeAgentForExport(agent: Agent): string {
  const valid = AgentSchema.parse(agent)
  const data: AgentFunctionalData = {
    name: valid.name,
    playerName: valid.playerName,
    origin: valid.origin,
    characterClass: valid.characterClass,
    nex: valid.nex,
    attributes: valid.attributes,
    skills: valid.skills,
    resources: valid.resources,
    combat: valid.combat,
    abilities: valid.abilities,
    rituals: valid.rituals,
    inventory: valid.inventory,
    attacks: valid.attacks,
    ...(valid.inventoryDetails ? { inventoryDetails: valid.inventoryDetails } : {}),
    ...(valid.ritualDifficultyModifier !== undefined
      ? { ritualDifficultyModifier: valid.ritualDifficultyModifier }
      : {}),
    description: valid.description,
    ...(valid.descriptionSections ? { descriptionSections: valid.descriptionSections } : {}),
  }
  return JSON.stringify(data, null, 2)
}

export function getAgentExportFilename(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, '_')
    .replace(/[^A-Za-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
  return `ficha_${normalized || 'agente'}.json`
}

export function downloadAgentJson(agent: Agent): void {
  const blob = new Blob([serializeAgentForExport(agent)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = getAgentExportFilename(agent.name)
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
