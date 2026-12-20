import { SKILL_TRAINING_BONUS, type Agent, type AgentAttributes, type SkillId } from './agent.types'
import type { AgentCombatAction, AdditionalDamage, DamageType } from './agent-content.types'

export interface DamageExpression {
  dice: { quantity: number; sides: number; sign: 1 | -1 }[]
  modifier: number
}

export interface DamageComponentResult {
  expression: string
  type: DamageType
  rolls: number[]
  diceGroups: { expression: string; rolls: number[] }[]
  modifier: number
  attributeModifier: number
  total: number
}

export interface CombatDamageResult {
  critical: boolean
  components: DamageComponentResult[]
  total: number
}

const DAMAGE_EXPRESSION_PATTERN = /^\s*[+-]?\s*(?:\d*\s*d\s*\d+|\d+)(?:\s*[+-]\s*(?:\d*\s*d\s*\d+|\d+))*\s*$/i

export function parseDamageExpression(expression: string): DamageExpression | null {
  if (!DAMAGE_EXPRESSION_PATTERN.test(expression)) return null

  const dice: DamageExpression['dice'] = []
  let modifier = 0
  const termPattern = /([+-]?)\s*(?:(\d*)\s*d\s*(\d+)|(\d+))/gi
  let match: RegExpExecArray | null
  while ((match = termPattern.exec(expression)) !== null) {
    const sign: 1 | -1 = match[1] === '-' ? -1 : 1
    if (match[2] !== undefined || match[3] !== undefined) {
      const quantity = match[2] ? Number(match[2]) : 1
      const sides = Number(match[3])
      if (quantity < 1 || quantity > 100 || sides < 2 || sides > 1000) return null
      dice.push({ quantity, sides, sign })
    } else {
      const value = Number(match[4])
      if (value > 100_000) return null
      modifier += sign * value
    }
  }
  return { dice, modifier }
}

function randomDie(sides: number, randomInt?: (maximum: number) => number): number {
  const value = randomInt ? randomInt(sides) : Math.floor(Math.random() * sides) + 1
  return Math.max(1, Math.min(sides, Math.floor(value)))
}

function rollComponent(
  expression: string,
  type: DamageType,
  multiplier: number,
  flatModifier: number,
  randomInt?: (maximum: number) => number,
): DamageComponentResult {
  const parsed = parseDamageExpression(expression)
  if (!parsed) throw new Error(`Expressão de dano inválida: ${expression}`)
  const rolls: number[] = []
  const diceGroups: DamageComponentResult['diceGroups'] = []
  let diceTotal = 0
  for (const die of parsed.dice) {
    const groupRolls: number[] = []
    for (let index = 0; index < die.quantity * multiplier; index += 1) {
      const result = randomDie(die.sides, randomInt) * die.sign
      rolls.push(result)
      groupRolls.push(result)
      diceTotal += result
    }
    const sign = die.sign === -1 ? '-' : '+'
    diceGroups.push({
      expression: `${sign}${die.quantity}d${die.sides}`,
      rolls: groupRolls,
    })
  }
  const modifier = parsed.modifier
  return { expression, type, rolls, diceGroups, modifier, attributeModifier: flatModifier, total: diceTotal + modifier + flatModifier }
}

export function calculateAttackBonus(action: AgentCombatAction, agent: Agent): number {
  const skill = agent.skills.find((candidate) => candidate.id === action.skill)
  return (skill ? SKILL_TRAINING_BONUS[skill.training] : 0)
    + action.attackBonus
    + action.abilityBonus
}

export function rollCombatActionDamage(
  action: AgentCombatAction,
  attributes: AgentAttributes,
  critical: boolean,
  randomInt?: (maximum: number) => number,
): CombatDamageResult {
  const attributeModifier = action.damageAttribute ? attributes[action.damageAttribute] : 0
  const components = [
    rollComponent(action.damage, action.damageType, critical ? action.multiplier : 1, attributeModifier, randomInt),
    ...action.additionalDamages.map((extra: AdditionalDamage) =>
      rollComponent(extra.expression, extra.type, 1, 0, randomInt),
    ),
  ]
  return {
    critical,
    components,
    total: components.reduce((sum, component) => sum + component.total, 0),
  }
}

export interface CombatReactions {
  block: { available: boolean; damageReduction: number }
  dodge: { available: boolean; defenseBonus: number }
  counterattack: { available: boolean; attackBonus: number }
}

function trainedSkill(agent: Agent, skillId: SkillId): number | null {
  const skill = agent.skills.find((candidate) => candidate.id === skillId)
  return skill && skill.training !== 'untrained' ? SKILL_TRAINING_BONUS[skill.training] : null
}

export function calculateCombatReactions(agent: Agent): CombatReactions {
  const fortitude = trainedSkill(agent, 'fortitude')
  const reflexes = trainedSkill(agent, 'reflexos')
  const fight = trainedSkill(agent, 'luta')
  return {
    block: { available: fortitude !== null, damageReduction: fortitude ?? 0 },
    dodge: { available: reflexes !== null, defenseBonus: reflexes ?? 0 },
    counterattack: { available: fight !== null, attackBonus: fight ?? 0 },
  }
}

export function rollAttackDamage(
  action: AgentCombatAction,
  agent: Agent,
  critical: boolean,
  randomInt?: (maximum: number) => number,
): CombatDamageResult {
  return rollCombatActionDamage(action, agent.attributes, critical, randomInt)
}
