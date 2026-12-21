import { describe, expect, it } from 'vitest'
import { createAgent } from './agent.factory'
import {
  AgentCombatActionSchema,
  AgentAbilitySchema,
  AgentRitualSchema,
} from './agent-content.schema'
import {
  createCombatActionFromWeapon,
  copyAbilityOccurrence,
  copyInventoryOccurrence,
  removeCombatActionOccurrence,
  removeInventoryOccurrence,
} from './agent-content.factory'
import {
  calculateAttackBonus,
  calculateCombatReactions,
  rollAttackDamage,
} from './combat.calculations'
import {
  calculateDefense,
  getInventoryCapacity,
  getInventoryItemsByCategory,
} from './inventory.calculations'
import { getAutomaticRitualDifficulty, getRitualDifficulty } from './ritual.calculations'
import type { WeaponItem } from './agent-content.types'

const agent = () =>
  createAgent({
    name: 'Teste',
    playerName: 'Pessoa',
    ownerId: 'user-1',
    origin: 'origem',
    characterClass: 'combatant',
  })
const weapon: WeaponItem = {
  id: 'weapon-a',
  kind: 'weapon',
  name: 'Faca',
  proficiency: 'luta',
  weaponType: 'melee',
  grip: 'one-handed',
  damage: '3d8+2',
  secondaryDamage: '1d6+1',
  critical: 17,
  multiplier: 3,
  damageType: 'cutting',
  range: 'melee',
  category: 'I',
  spaces: 1,
  modifications: [],
  description: '',
}

describe('combat domain', () => {
  it('uses training plus independent manual action bonuses', () => {
    const character = agent()
    character.skills = character.skills.map((skill) =>
      skill.id === 'luta' ? { ...skill, training: 'trained' } : skill,
    )
    const action = { ...createCombatActionFromWeapon(weapon), attackBonus: 2, abilityBonus: 3 }
    expect(calculateAttackBonus(action, character)).toBe(10)
  })

  it('multiplies only base dice on a critical and keeps attribute and extra damage fixed', () => {
    const character = agent()
    character.attributes.strength = 2
    const action = { ...createCombatActionFromWeapon(weapon), damageAttribute: 'strength' as const }
    const rolled = rollAttackDamage(action, character, true, () => 8)
    expect(rolled.components[0]).toMatchObject({
      rolls: Array(9).fill(8),
      modifier: 2,
      attributeModifier: 2,
      total: 76,
    })
    expect(rolled.components[1]).toMatchObject({
      rolls: [6],
      modifier: 1,
      attributeModifier: 0,
      total: 7,
    })
    expect(rolled.total).toBe(83)
  })

  it('keeps all reactions visible and reports zero bonuses when untrained', () => {
    const untrained = calculateCombatReactions(agent())
    expect(untrained.block).toMatchObject({ available: false, damageReduction: 0 })
    expect(untrained.dodge).toMatchObject({ available: false, defenseBonus: 0 })
    expect(untrained.counterattack).toMatchObject({ available: false, attackBonus: 0 })
    const character = agent()
    character.skills = character.skills.map((skill) =>
      ['fortitude', 'reflexos', 'luta'].includes(skill.id)
        ? { ...skill, training: 'trained' }
        : skill,
    )
    expect(calculateCombatReactions(character)).toEqual({
      block: { available: true, damageReduction: 5 },
      dodge: { available: true, defenseBonus: 5 },
      counterattack: { available: true, attackBonus: 5 },
    })
  })

  it('preserves individual dice in source-expression order and separates fixed bonuses', () => {
    const character = agent()
    character.attributes.strength = 4
    const action = {
      ...createCombatActionFromWeapon(weapon),
      damage: '2d6+3-1d4',
      damageAttribute: 'strength' as const,
    }
    let rollIndex = 0
    const values = [2, 5, 3]
    const rolled = rollAttackDamage(action, character, false, () => values[rollIndex++]!)
    expect(rolled.components[0]!.diceGroups).toEqual([
      { expression: '+2d6', rolls: [2, 5] },
      { expression: '-1d4', rolls: [-3] },
    ])
    expect(rolled.components[0]).toMatchObject({ modifier: 3, attributeModifier: 4 })
  })

  it('validates action damage expressions and paranormal subtypes', () => {
    const action = createCombatActionFromWeapon(weapon)
    expect(AgentCombatActionSchema.safeParse({ ...action, damage: 'nope' }).success).toBe(false)
    expect(
      AgentCombatActionSchema.safeParse({
        ...action,
        damageType: 'paranormal',
        paranormalSubtype: undefined,
      }).success,
    ).toBe(false)
  })
})

describe('inventory domain', () => {
  it('calculates load, maximum and overload penalties', () => {
    expect(getInventoryCapacity([], 0)).toMatchObject({
      normalCapacity: 2,
      maximumCapacity: 4,
      overloaded: false,
    })
    expect(getInventoryCapacity([{ ...weapon, spaces: 6 }], 1)).toMatchObject({
      currentLoad: 6,
      normalCapacity: 5,
      maximumCapacity: 10,
      overloaded: true,
      defensePenalty: 5,
      affectedSkillPenalty: 5,
      movementPenalty: 3,
    })
  })

  it('sorts by category and searches within that category', () => {
    const items = [
      { ...weapon, id: 'z', name: 'Zulu' },
      { ...weapon, id: 'a', name: 'Alfa' },
    ]
    expect(getInventoryItemsByCategory(items, 'weapon', 'al')).toEqual([
      expect.objectContaining({ name: 'Alfa' }),
    ])
  })

  it('copies occurrences independently and removes only linked references', () => {
    const linked = createCombatActionFromWeapon(weapon)
    const linkedWeapon = { ...weapon, combatActionId: linked.id }
    const copy = copyInventoryOccurrence(linkedWeapon)
    expect(copy.id).not.toBe(linkedWeapon.id)
    expect(copy).not.toHaveProperty('combatActionId')
    const otherWeapon = { ...weapon, id: 'weapon-b' }
    const result = removeInventoryOccurrence([linkedWeapon, otherWeapon], [linked], linkedWeapon.id)
    expect(result.inventory).toEqual([otherWeapon])
    expect(result.attacks).toEqual([])
    expect(
      removeCombatActionOccurrence([linkedWeapon], [linked], linked.id).inventory[0],
    ).not.toHaveProperty('combatActionId')
  })

  it('calculates defense from agility and equipped protection', () => {
    const character = agent()
    character.attributes.agility = 2
    expect(
      calculateDefense(character, [
        {
          kind: 'protection',
          id: 'p',
          name: 'Colete',
          defense: 5,
          category: 'I',
          spaces: 1,
          modifications: [],
          imageUrl: undefined,
          description: '',
          equipped: true,
        },
      ]),
    ).toBe(17)
  })
})

describe('abilities and rituals', () => {
  it('copies ability occurrences independently and validates required fields', () => {
    const ability = { id: 'one', name: 'Talento', description: 'Descrição' }
    const copy = copyAbilityOccurrence(ability)
    expect(copy.id).not.toBe(ability.id)
    expect(AgentAbilitySchema.safeParse({ ...ability, description: '' }).success).toBe(false)
  })

  it('calculates ritual difficulty using NEX bonus and preserves a manual delta', () => {
    expect(getAutomaticRitualDifficulty(5, 3)).toBe(14)
    expect(getAutomaticRitualDifficulty(99, 5)).toBe(35)
    expect(getRitualDifficulty(99, 5, 2)).toBe(37)
    expect(
      AgentRitualSchema.safeParse({
        id: 'r',
        name: '',
        element: 'knowledge',
        circle: '1',
        execution: 'standard',
        range: 'personal',
        area: '',
        target: '',
        duration: '',
        description: '',
        resistance: '',
        dice: '',
        diceDisciple: '',
        diceTrue: '',
      }).success,
    ).toBe(false)
  })
})
