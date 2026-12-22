import type { Agent, AgentAttributes } from './agent.types'
import type { AgentInventoryItem, InventoryDetails } from './agent-content.types'

export interface InventoryCapacity {
  currentLoad: number
  normalCapacity: number
  maximumCapacity: number
  overloaded: boolean
  defensePenalty: number
  affectedSkillPenalty: number
  movementPenalty: number
}

export function getInventoryCapacity(
  items: AgentInventoryItem[],
  strength: number,
): InventoryCapacity {
  const normalCapacity = strength === 0 ? 2 : strength * 5
  const currentLoad = items.reduce((sum, item) => sum + item.spaces, 0)
  const overloaded = currentLoad > normalCapacity
  return {
    currentLoad,
    normalCapacity,
    maximumCapacity: normalCapacity * 2,
    overloaded,
    defensePenalty: overloaded ? 5 : 0,
    affectedSkillPenalty: overloaded ? 5 : 0,
    movementPenalty: overloaded ? 3 : 0,
  }
}

export function canCarryInventoryItem(
  items: AgentInventoryItem[],
  item: AgentInventoryItem,
  strength: number,
): boolean {
  return (
    getInventoryCapacity([...items, item], strength).currentLoad <=
    getInventoryCapacity(items, strength).maximumCapacity
  )
}

export function getManualInventoryDetails(value?: InventoryDetails): InventoryDetails {
  return (
    value ?? {
      prestige: '',
      rank: 'mundano',
      creditLimit: 'low',
      itemLimits: { I: 0, II: 0, III: 0, IV: 0 },
    }
  )
}

export function calculateDefense(agent: Agent, inventory: AgentInventoryItem[]): number {
  const equipment = inventory.reduce(
    (sum, item) => (item.kind === 'protection' && item.equipped ? sum + item.defense : sum),
    0,
  )
  const capacity = getInventoryCapacity(inventory, agent.attributes.strength)
  return (
    10 +
    agent.attributes.agility +
    equipment +
    agent.combat.defenseBonus -
    (agent.combat.defensePenalty ?? 0) -
    capacity.defensePenalty
  )
}

export function getInventoryItemIndex(items: AgentInventoryItem[], itemId: string): number {
  return items.findIndex((item) => item.id === itemId)
}

export function getInventoryItemsByCategory<T extends AgentInventoryItem['kind']>(
  items: AgentInventoryItem[],
  category: T | 'all',
  search: string,
): AgentInventoryItem[] {
  const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR')
  return items
    .filter((item) => category === 'all' || item.kind === category)
    .filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(normalizedSearch))
    .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
}

export function getCapacityForAttributes(
  attributes: AgentAttributes,
  items: AgentInventoryItem[],
): InventoryCapacity {
  return getInventoryCapacity(items, attributes.strength)
}

export type AgentWithInventory = Pick<Agent, 'inventory' | 'attributes'>
