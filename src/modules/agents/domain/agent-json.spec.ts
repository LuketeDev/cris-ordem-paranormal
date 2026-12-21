import { describe, expect, it } from 'vitest'

import { createAgent } from './agent.factory'
import { getAgentExportFilename, parseAgentImportJson, serializeAgentForExport } from './agent-json'
import { AgentSchema } from './agent.schema'
import type { Agent } from './agent.types'

interface JsonRecord {
  [key: string]: unknown
}

interface MutableAgentJson extends JsonRecord {
  attributes: JsonRecord
  skills: JsonRecord[]
  resources: JsonRecord & { hitPoints: JsonRecord }
  combat: JsonRecord
  inventory: unknown[]
  attacks: unknown[]
  abilities: unknown[]
}

function makeAgent(): Agent {
  return createAgent({
    name: "João D'Ávila",
    playerName: 'Lia',
    ownerId: 'private-owner',
    origin: 'academico',
    characterClass: 'specialist',
  })
}

function mutableAgentJson(agent = makeAgent()): MutableAgentJson {
  return JSON.parse(serializeAgentForExport(agent)) as MutableAgentJson
}

describe('agent JSON interchange', () => {
  it('exports all functional fields without Firestore identity, permissions, or portrait references', () => {
    const agent = {
      ...makeAgent(),
      inventoryDetails: {
        prestige: 'Baixa', rank: 'mundano' as const, creditLimit: 'low' as const,
        itemLimits: { I: 5, II: 2, III: 1, IV: 0 },
      },
      ritualDifficultyModifier: 2,
      descriptionSections: { notes: 'Notas', appearance: 'Aparência', personality: 'Personalidade', history: 'Histórico', objective: 'Objetivo' },
    }
    const data = JSON.parse(serializeAgentForExport(agent)) as Record<string, unknown>

    expect(data).toMatchObject({
      name: agent.name,
      playerName: agent.playerName,
      origin: agent.origin,
      characterClass: agent.characterClass,
      nex: agent.nex,
      attributes: agent.attributes,
      skills: agent.skills,
      resources: agent.resources,
      combat: agent.combat,
      inventory: agent.inventory,
      attacks: agent.attacks,
      abilities: agent.abilities,
      rituals: agent.rituals,
      description: agent.description,
      inventoryDetails: agent.inventoryDetails,
      ritualDifficultyModifier: 2,
      descriptionSections: agent.descriptionSections,
    })
    expect(data).not.toHaveProperty('id')
    expect(data).not.toHaveProperty('ownerId')
    expect(data).not.toHaveProperty('permissions')
    expect(data).not.toHaveProperty('documentVersion')
    expect(data).not.toHaveProperty('portraitPath')
    expect(data).not.toHaveProperty('portraitCleanupPath')
    expect(serializeAgentForExport(agent)).toContain('\n  "name"')
  })

  it('normalizes accented names into the requested filename', () => {
    expect(getAgentExportFilename("João D'Ávila")).toBe('ficha_Joao_D_Avila.json')
    expect(getAgentExportFilename('   ')).toBe('ficha_agente.json')
  })

  it('imports valid content while ignoring unknown top-level and nested fields', () => {
    const exported = mutableAgentJson()
    exported.unsupportedInfrastructure = { ownerId: 'attacker', permissions: { canAnyoneEdit: true } }
    exported.attributes.unsupported = 42
    exported.skills[0]!.serverMetadata = 'ignore'
    exported.combat.internalLock = 'ignore'

    const imported = parseAgentImportJson(JSON.stringify(exported))

    expect(imported.name).toBe("João D'Ávila")
    expect(imported.attributes).not.toHaveProperty('unsupported')
    expect(imported.skills[0]).not.toHaveProperty('serverMetadata')
    expect(imported.combat).not.toHaveProperty('internalLock')
    expect(imported).not.toHaveProperty('ownerId')
    expect(imported).not.toHaveProperty('permissions')
    expect(imported).not.toHaveProperty('portraitPath')
  })

  it('applies domain defaults only to omitted content fields', () => {
    const imported = parseAgentImportJson(JSON.stringify({
      name: 'Agente',
      playerName: 'Jogador',
      origin: 'academico',
      characterClass: 'combatant',
      attributes: { agility: 2 },
      unknown: true,
    }))

    expect(imported.nex).toBe(5)
    expect(imported.attributes).toEqual({ agility: 2, strength: 1, intellect: 1, presence: 1, vigor: 1 })
    expect(imported.skills).toHaveLength(28)
    expect(imported.skills.every((skill) => skill.training === 'untrained')).toBe(true)
    expect(imported.resources).toEqual({
      hitPoints: { current: 21, maximum: 21 },
      effortPoints: { current: 3, maximum: 3 },
      sanity: { current: 12, maximum: 12 },
    })
    expect(imported.combat.defense).toBe(0)
    expect(imported.inventory).toEqual([])
    expect(imported.abilities).toEqual([])
    expect(imported.rituals).toEqual([])
    expect(imported.attacks).toEqual([])
  })

  it('preserves content and duplicates while assigning independent IDs and remapping weapon links', () => {
    const exported = mutableAgentJson()
    exported.nex = 25
    exported.resources.hitPoints = { current: 31, maximum: 35 }
    exported.inventory = [
      {
        id: 'weapon-old', kind: 'weapon', name: 'Fuzil', proficiency: 'pontaria', weaponType: 'firearm',
        grip: 'two-handed', damage: '2d8', secondaryDamage: '', critical: 19, multiplier: 3,
        damageType: 'ballistic', range: 'long', category: 'II', spaces: 2, modifications: ['accurate'],
        description: '', combatActionId: 'attack-old',
      },
      {
        id: 'item-old', kind: 'general', name: 'Kit', category: 'I', spaces: 1,
        tag: 'utility', modifications: [], description: '',
      },
      {
        id: 'item-old', kind: 'general', name: 'Kit duplicado', category: 'I', spaces: 1,
        tag: 'utility', modifications: [], description: '',
      },
    ]
    exported.attacks = [{
      id: 'attack-old', sourceInventoryItemId: 'weapon-old', name: 'Fuzil', damage: '2d8',
      critical: 19, multiplier: 3, attackBonus: 5, abilityBonus: 2, damageType: 'ballistic',
      range: 'long', skill: 'pontaria', damageAttribute: 'agility',
      additionalDamages: [{ id: 'damage-old', expression: '1d6', type: 'fire' }],
    }]
    exported.abilities = [
      { id: 'ability-old', name: 'Técnica', description: 'Texto válido' },
      { id: 'ability-old', name: 'Técnica', description: 'Texto duplicado válido' },
    ]

    const imported = parseAgentImportJson(JSON.stringify(exported))
    const weapon = imported.inventory[0]!
    const attack = imported.attacks[0]!

    expect(imported.nex).toBe(25)
    expect(imported.resources.hitPoints).toEqual({ current: 31, maximum: 35 })
    expect(imported.inventory).toHaveLength(3)
    expect(imported.inventory[1]!.name).toBe('Kit')
    expect(imported.inventory[2]!.name).toBe('Kit duplicado')
    expect(new Set(imported.inventory.map((item) => item.id)).size).toBe(3)
    expect(weapon).toMatchObject({ kind: 'weapon', combatActionId: attack.id })
    expect(attack.sourceInventoryItemId).toBe(weapon.id)
    expect(attack.additionalDamages[0]!.id).not.toBe('damage-old')
    expect(imported.abilities[0]!.id).not.toBe('ability-old')
    expect(imported.abilities[0]!.id).not.toBe(imported.abilities[1]!.id)
  })

  it('round-trips a representative persisted sheet through the production serializer and parser', () => {
    const source = AgentSchema.parse({
      ...makeAgent(),
      nex: 35,
      attributes: { agility: 3, strength: 2, intellect: 4, presence: 3, vigor: 2 },
      skills: makeAgent().skills.map((skill) => skill.id === 'pontaria'
        ? { ...skill, training: 'veteran' as const }
        : skill),
      resources: {
        hitPoints: { current: 42, maximum: 48 },
        effortPoints: { current: 21, maximum: 25 },
        sanity: { current: 29, maximum: 31 },
      },
      combat: {
        ...makeAgent().combat,
        defense: 18,
        resistances: { fire: 5 },
        proficiencies: ['armas de fogo'],
      },
      inventory: [{
        id: 'source-weapon', kind: 'weapon', name: 'Fuzil', proficiency: 'pontaria',
        weaponType: 'firearm', grip: 'two-handed', damage: '2d8', secondaryDamage: '1d6',
        critical: 19, multiplier: 3, damageType: 'ballistic', range: 'long', category: 'III',
        spaces: 2, modifications: ['accurate', 'laser-sight'], description: 'Arma personalizada',
        combatActionId: 'source-attack',
      }],
      attacks: [{
        id: 'source-attack', sourceInventoryItemId: 'source-weapon', name: 'Fuzil', damage: '2d8',
        critical: 19, multiplier: 3, attackBonus: 15, abilityBonus: 3, damageType: 'ballistic',
        range: 'long', skill: 'pontaria', damageAttribute: 'agility', imageUrl: 'https://example.com/attack.png',
        additionalDamages: [{ id: 'source-extra', expression: '1d6', type: 'fire' }],
      }],
      abilities: [{ id: 'source-ability', name: 'Mira treinada', category: 'specialist', description: 'Descrição da habilidade.' }],
      rituals: [{
        id: 'source-ritual', name: 'Perturbação', element: 'energy', circle: '2', execution: 'standard',
        range: 'short', area: 'Alvo único', target: 'Uma criatura', duration: 'Instantânea',
        description: 'Descrição completa', resistance: 'Vontade reduz à metade', dice: '4d6',
        diceDisciple: '6d6', diceTrue: '8d6', description: 'Descrição do ritual.',
      }],
      inventoryDetails: {
        prestige: 'Baixa', rank: 'operator', creditLimit: 'medium',
        itemLimits: { I: 5, II: 3, III: 2, IV: 1 },
      },
      ritualDifficultyModifier: 2,
      description: 'Descrição geral',
      descriptionSections: {
        notes: 'Anotações', appearance: 'Aparência', personality: 'Personalidade',
        history: 'Histórico', objective: 'Objetivo',
      },
    })

    const exportedJson = serializeAgentForExport(source)
    const imported = parseAgentImportJson(exportedJson)

    expect(imported.name).toBe(source.name)
    expect(imported.playerName).toBe(source.playerName)
    expect(imported.origin).toBe(source.origin)
    expect(imported.characterClass).toBe(source.characterClass)
    expect(imported.nex).toBe(source.nex)
    expect(imported.attributes).toEqual(source.attributes)
    expect(imported.skills).toEqual(source.skills)
    expect(imported.resources).toEqual(source.resources)
    expect(imported.combat).toEqual(source.combat)
    expect(imported.inventory).toHaveLength(1)
    expect(imported.inventory[0]).toMatchObject({
      ...source.inventory[0],
      id: expect.not.stringMatching(/^source-/),
      combatActionId: imported.attacks[0]!.id,
    })
    expect(imported.attacks[0]).toMatchObject({
      ...source.attacks[0],
      id: imported.attacks[0]!.id,
      sourceInventoryItemId: imported.inventory[0]!.id,
      additionalDamages: [{ ...source.attacks[0]!.additionalDamages[0], id: expect.not.stringMatching(/^source-/) }],
    })
    expect(imported.attacks[0]!.id).not.toBe(source.attacks[0]!.id)
    expect(imported.abilities[0]!.id).not.toBe(source.abilities[0]!.id)
    expect(imported.rituals[0]!.id).not.toBe(source.rituals[0]!.id)
    expect(imported.abilities[0]!.description).toBe(source.abilities[0]!.description)
    expect(imported.rituals[0]!.description).toBe(source.rituals[0]!.description)
    expect(imported.inventoryDetails).toEqual(source.inventoryDetails)
    expect(imported.ritualDifficultyModifier).toBe(source.ritualDifficultyModifier)
    expect(imported.description).toBe(source.description)
    expect(imported.descriptionSections).toEqual(source.descriptionSections)
    expect(imported).not.toHaveProperty('id')
    expect(imported).not.toHaveProperty('ownerId')
    expect(imported).not.toHaveProperty('permissions')
    expect(imported).not.toHaveProperty('portraitPath')
  })

  it.each([
    ['corrupted JSON', '{'],
    ['missing required identity data', JSON.stringify({ characterClass: 'specialist' })],
    ['incompatible attribute type', JSON.stringify({ name: 'A', playerName: 'B', origin: 'academico', characterClass: 'specialist', attributes: { agility: 'two' } })],
    ['invalid ritual values', JSON.stringify({ name: 'A', playerName: 'B', origin: 'academico', characterClass: 'specialist', rituals: [{ name: 'Ritual', circle: '9' }] })],
  ])('rejects %s before any caller can persist it', (_label, json) => {
    expect(() => parseAgentImportJson(json)).toThrow(/.+/)
  })
})
