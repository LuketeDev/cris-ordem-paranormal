import type { AgentAbility, AgentCombatAction, AgentInventoryItem, AgentRitual, WeaponItem } from './agent-content.types'

export function createOccurrenceId(): string {
  return crypto.randomUUID()
}

export function copyInventoryOccurrence<T extends AgentInventoryItem>(template: T): T {
  const copy = structuredClone(template)
  const next = { ...copy, id: createOccurrenceId() } as T
  if (next.kind === 'weapon') delete next.combatActionId
  if (next.kind === 'protection') next.equipped = false
  return next
}

export function copyAbilityOccurrence(template: AgentAbility): AgentAbility {
  return { ...structuredClone(template), id: createOccurrenceId() }
}

export function copyRitualOccurrence(template: AgentRitual): AgentRitual {
  return { ...structuredClone(template), id: createOccurrenceId() }
}

export function createCombatActionFromWeapon(weapon: WeaponItem): AgentCombatAction {
  return {
    id: createOccurrenceId(),
    sourceInventoryItemId: weapon.id,
    name: weapon.name,
    damage: weapon.damage,
    critical: weapon.critical,
    multiplier: weapon.multiplier,
    attackBonus: 0,
    abilityBonus: 0,
    damageType: weapon.damageType,
    ...(weapon.paranormalSubtype ? { paranormalSubtype: weapon.paranormalSubtype } : {}),
    range: weapon.range,
    skill: weapon.proficiency,
    damageAttribute: null,
    additionalDamages: weapon.secondaryDamage.trim()
      ? [{
          id: createOccurrenceId(),
          expression: weapon.secondaryDamage,
          type: weapon.damageType,
          ...(weapon.paranormalSubtype ? { paranormalSubtype: weapon.paranormalSubtype } : {}),
        }]
      : [],
    ...(weapon.imageUrl ? { imageUrl: weapon.imageUrl } : {}),
  }
}

export function removeInventoryOccurrence(
  inventory: AgentInventoryItem[],
  attacks: AgentCombatAction[],
  itemId: string,
): { inventory: AgentInventoryItem[]; attacks: AgentCombatAction[] } {
  const item = inventory.find((candidate) => candidate.id === itemId)
  const linkedAttackId = item?.kind === 'weapon' ? item.combatActionId : undefined
  return {
    inventory: inventory.filter((candidate) => candidate.id !== itemId),
    attacks: attacks.filter((attack) =>
      attack.id !== linkedAttackId && attack.sourceInventoryItemId !== itemId,
    ),
  }
}

export function removeCombatActionOccurrence(
  inventory: AgentInventoryItem[],
  attacks: AgentCombatAction[],
  actionId: string,
): { inventory: AgentInventoryItem[]; attacks: AgentCombatAction[] } {
  return {
    inventory: inventory.map((item) =>
      item.kind === 'weapon' && item.combatActionId === actionId
        ? (({ combatActionId: _removed, ...unlinked }) => unlinked)(item) as AgentInventoryItem
        : item,
    ),
    attacks: attacks.filter((attack) => attack.id !== actionId),
  }
}

export function removeOccurrence<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id)
}

export function replaceOccurrence<T extends { id: string }>(items: T[], item: T): T[] {
  return items.map((candidate) => candidate.id === item.id ? item : candidate)
}
