import { afterEach, describe, expect, it, vi } from 'vitest'

import { getAgentCreationDefaults, INITIAL_ATTRIBUTES } from './agent.defaults'
import { createAgent } from './agent.factory'
import { AgentChangesSchema, AgentCreationSchema, AgentSchema } from './agent.schema'
import {
  SKILL_IDS,
  SKILL_DEFINITIONS,
  SKILL_TRAINING_BONUS,
  type AgentAttributes,
  type AgentCreationInput,
} from './agent.types'

const validInput: AgentCreationInput = {
  name: 'Agente de Teste',
  playerName: 'Jogador de Teste',
  ownerId: 'user-1',
  origin: 'academico',
  characterClass: 'combatant',
  attributes: { ...INITIAL_ATTRIBUTES },
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('agent domain defaults', () => {
  it('starts attributes at one with four points available and NEX 5%', () => {
    const defaults = getAgentCreationDefaults('combatant')

    expect(defaults.attributes).toEqual({
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
    })
    expect(defaults.attributePointsAvailable).toBe(4)
    expect(defaults.nex).toBe(5)
  })

  it('provides the class initial resources using Vigor and Presence', () => {
    expect(getAgentCreationDefaults('combatant').resources).toEqual({
      hitPoints: { current: 21, maximum: 21 },
      effortPoints: { current: 3, maximum: 3 },
      sanity: { current: 12, maximum: 12 },
    })
    expect(getAgentCreationDefaults('specialist').resources).toEqual({
      hitPoints: { current: 17, maximum: 17 },
      effortPoints: { current: 4, maximum: 4 },
      sanity: { current: 16, maximum: 16 },
    })
    expect(getAgentCreationDefaults('occultist').resources).toEqual({
      hitPoints: { current: 13, maximum: 13 },
      effortPoints: { current: 5, maximum: 5 },
      sanity: { current: 20, maximum: 20 },
    })
  })

  it('creates all 28 skills untrained without automatic training', () => {
    const skills = getAgentCreationDefaults('specialist').skills

    expect(SKILL_IDS).toHaveLength(28)
    expect(skills.map((skill) => skill.id)).toEqual(SKILL_IDS)
    expect(skills.every((skill) => skill.training === 'untrained')).toBe(true)
  })

  it('automatically trains the selected origin skills without granting class skills', () => {
    const agent = createAgent({
      ...validInput,
      origin: 'academico',
      characterClass: 'combatant',
    })

    expect(agent.skills.filter((skill) => skill.training === 'trained').map((skill) => skill.id))
      .toEqual(['ciencias', 'investigacao'])
    expect(agent.skills).toHaveLength(SKILL_IDS.length)
  })

  it('automatically trains the skill pair for each fixed origin', () => {
    const expected: Record<string, string[]> = {
      'agente-de-saude': ['intuicao', 'medicina'],
      artista: ['artes', 'enganacao'],
      atleta: ['acrobacia', 'atletismo'],
      chef: ['fortitude', 'profissao'],
      criminoso: ['crime', 'furtividade'],
      'cultista-arrependido': ['ocultismo', 'religiao'],
      desgarrado: ['fortitude', 'sobrevivencia'],
      engenheiro: ['profissao', 'tecnologia'],
      executivo: ['diplomacia', 'profissao'],
      investigador: ['investigacao', 'percepcao'],
      lutador: ['luta', 'reflexos'],
      magnata: ['diplomacia', 'pilotagem'],
      mercenario: ['iniciativa', 'intimidacao'],
      militar: ['pontaria', 'tatica'],
      operario: ['fortitude', 'profissao'],
      policial: ['percepcao', 'pontaria'],
      religioso: ['religiao', 'vontade'],
      'servidor-publico': ['intuicao', 'vontade'],
      'teorico-da-conspiracao': ['investigacao', 'ocultismo'],
      ti: ['investigacao', 'tecnologia'],
      'trabalhador-rural': ['adestramento', 'sobrevivencia'],
      trambiqueiro: ['crime', 'enganacao'],
      universitario: ['atualidades', 'investigacao'],
      vitima: ['reflexos', 'vontade'],
    }

    for (const [origin, skillIds] of Object.entries(expected)) {
      const agent = createAgent({ ...validInput, origin })
      expect(agent.skills.filter((skill) => skill.training === 'trained').map((skill) => skill.id))
        .toEqual(skillIds)
    }
  })

  it('maps each stable skill identifier to its official name and base attribute', () => {
    expect(Object.keys(SKILL_DEFINITIONS)).toEqual(SKILL_IDS)
    expect(SKILL_DEFINITIONS).toEqual({
      acrobacia: { name: 'Acrobacia', attribute: 'agility' },
      adestramento: { name: 'Adestramento', attribute: 'presence' },
      artes: { name: 'Artes', attribute: 'presence' },
      atletismo: { name: 'Atletismo', attribute: 'strength' },
      atualidades: { name: 'Atualidades', attribute: 'intellect' },
      ciencias: { name: 'Ciências', attribute: 'intellect' },
      crime: { name: 'Crime', attribute: 'agility' },
      diplomacia: { name: 'Diplomacia', attribute: 'presence' },
      enganacao: { name: 'Enganação', attribute: 'presence' },
      fortitude: { name: 'Fortitude', attribute: 'vigor' },
      furtividade: { name: 'Furtividade', attribute: 'agility' },
      iniciativa: { name: 'Iniciativa', attribute: 'agility' },
      intimidacao: { name: 'Intimidação', attribute: 'presence' },
      intuicao: { name: 'Intuição', attribute: 'presence' },
      investigacao: { name: 'Investigação', attribute: 'intellect' },
      luta: { name: 'Luta', attribute: 'strength' },
      medicina: { name: 'Medicina', attribute: 'intellect' },
      ocultismo: { name: 'Ocultismo', attribute: 'intellect' },
      percepcao: { name: 'Percepção', attribute: 'presence' },
      pilotagem: { name: 'Pilotagem', attribute: 'agility' },
      pontaria: { name: 'Pontaria', attribute: 'agility' },
      profissao: { name: 'Profissão', attribute: 'intellect' },
      reflexos: { name: 'Reflexos', attribute: 'agility' },
      religiao: { name: 'Religião', attribute: 'presence' },
      sobrevivencia: { name: 'Sobrevivência', attribute: 'intellect' },
      tatica: { name: 'Tática', attribute: 'intellect' },
      tecnologia: { name: 'Tecnologia', attribute: 'intellect' },
      vontade: { name: 'Vontade', attribute: 'presence' },
    })
  })

  it('maps each training grade to its fixed bonus', () => {
    expect(SKILL_TRAINING_BONUS).toEqual({ untrained: 0, trained: 5, veteran: 10, expert: 15 })
  })

  it('grants one additional point when one attribute is reduced to zero', () => {
    const attributes: AgentAttributes = {
      agility: 0,
      strength: 3,
      intellect: 3,
      presence: 2,
      vigor: 1,
    }

    expect(getAgentCreationDefaults('combatant', attributes).attributePointsAvailable).toBe(0)
  })

  it('starts content empty and permissions with the required defaults', () => {
    const defaults = getAgentCreationDefaults('occultist')

    expect(defaults.abilities).toEqual([])
    expect(defaults.rituals).toEqual([])
    expect(defaults.inventory).toEqual([])
    expect(defaults.attacks).toEqual([])
    expect(defaults.permissions).toEqual({ private: false, canDMEdit: true, canAnyoneEdit: false })
  })
})

describe('agent schemas', () => {
  it('accepts only known origins in edits and permits the supported class and NEX range', () => {
    expect(AgentChangesSchema.safeParse({ origin: 'academico', characterClass: 'occultist', nex: 99 }).success).toBe(true)
    expect(AgentChangesSchema.safeParse({ origin: 'unknown-origin' }).success).toBe(false)
    expect(AgentChangesSchema.safeParse({ nex: 100 }).success).toBe(false)
  })
  it('accepts valid creation data and requires an origin and class', () => {
    expect(AgentCreationSchema.safeParse(validInput).success).toBe(true)
    expect(AgentCreationSchema.safeParse({ ...validInput, origin: '  ' }).success).toBe(false)
    expect(
      AgentCreationSchema.safeParse({ ...validInput, characterClass: '' }).success,
    ).toBe(false)
  })

  it('rejects attributes above the creation maximum or over the point budget', () => {
    expect(
      AgentCreationSchema.safeParse({
        ...validInput,
        attributes: { ...INITIAL_ATTRIBUTES, agility: 4 },
      }).success,
    ).toBe(false)
    expect(
      AgentCreationSchema.safeParse({
        ...validInput,
        attributes: { agility: 3, strength: 3, intellect: 3, presence: 2, vigor: 1 },
      }).success,
    ).toBe(false)
  })

  it('accepts the extra point budget from one zero attribute and rejects multiple zeroes', () => {
    const validDistribution: AgentAttributes = {
      agility: 0,
      strength: 3,
      intellect: 3,
      presence: 2,
      vigor: 1,
    }
    expect(AgentCreationSchema.safeParse({ ...validInput, attributes: validDistribution }).success).toBe(true)
    expect(
      AgentCreationSchema.safeParse({
        ...validInput,
        attributes: { ...validDistribution, vigor: 0 },
      }).success,
    ).toBe(false)
  })

  it('rejects invalid skill grades and resource ranges in general agent data', () => {
    const agent = createAgent(validInput)
    expect(AgentSchema.safeParse({ ...agent, nex: 4 }).success).toBe(false)
    expect(
      AgentSchema.safeParse({
        ...agent,
        resources: {
          ...agent.resources,
          sanity: { current: 13, maximum: 12 },
        },
      }).success,
    ).toBe(false)
    expect(
      AgentSchema.safeParse({
        ...agent,
        skills: agent.skills.map((skill, index) =>
          index === 0 ? { ...skill, training: 'master' } : skill,
        ),
      }).success,
    ).toBe(false)
  })
})

describe('createAgent', () => {
  it('creates valid independent agents with unique IDs and no shared references', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-02T03:04:05.000Z'))
    const randomUUID = vi.fn<() => string>()
      .mockReturnValueOnce('agent-1')
      .mockReturnValueOnce('agent-2')
    vi.stubGlobal('crypto', { randomUUID })

    const first = createAgent(validInput)
    const second = createAgent(validInput)

    expect(first.id).not.toBe(second.id)
    expect(first.createdAt).toBe('2026-01-02T03:04:05.000Z')
    expect(AgentSchema.safeParse(first).success).toBe(true)
    expect(first).not.toHaveProperty('portraitPath')
    expect(first.permissions).toEqual({ private: false, canDMEdit: true, canAnyoneEdit: false })

    first.skills[0]!.training = 'expert'
    first.attributes.agility = 3
    first.resources.hitPoints.current = 0
    first.combat.resistances.fire = 10
    first.combat.proficiencies.push('arma-teste')
    first.permissions.private = true
    first.abilities.push({ id: 'ability-1', name: 'Habilidade', category: 'origin', description: 'Descrição.' })
    first.rituals.push({
      id: 'ritual-1', name: 'Ritual', element: 'knowledge', circle: '1', execution: 'standard',
      range: 'personal', area: '', target: '', duration: '', description: '', resistance: '',
      dice: '', diceDisciple: '', diceTrue: '', description: 'Descrição.',
    })
    first.inventory.push({
      id: 'item-1', kind: 'general', name: 'Item', category: 'I', spaces: 1,
      tag: '', modifications: [], description: '',
    })
    first.attacks.push({
      id: 'attack-1', name: 'Ação', damage: '1d6', critical: 20, multiplier: 2,
      attackBonus: 0, abilityBonus: 0, damageType: 'impact', range: 'melee', skill: 'luta',
      damageAttribute: null, additionalDamages: [],
    })

    expect(second.skills[0]!.training).toBe('untrained')
    expect(second.attributes.agility).toBe(1)
    expect(second.resources.hitPoints.current).toBe(second.resources.hitPoints.maximum)
    expect(second.combat.resistances).toEqual({})
    expect(second.combat.proficiencies).toEqual([])
    expect(second.permissions.private).toBe(false)
    expect(second.abilities).toEqual([])
    expect(second.rituals).toEqual([])
    expect(second.inventory).toEqual([])
    expect(second.attacks).toEqual([])
  })

  it('applies the default attributes when omitted from creation input', () => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn<() => string>().mockReturnValue('agent-defaults') })
    const { attributes: _attributes, ...inputWithoutAttributes } = validInput

    expect(createAgent(inputWithoutAttributes).attributes).toEqual(INITIAL_ATTRIBUTES)
  })

  it('does not accept storage portrait references in creation payloads', () => {
    expect(AgentCreationSchema.safeParse({ ...validInput, portraitPath: 'portraits/owner/agent/portrait.webp' }).success)
      .toBe(false)
  })
})
