import { describe, expect, it } from 'vitest'

import {
  getAttackRangeLabel,
  getCatalogPropertyEntries,
  getDamageTypeLabel,
  getInventoryKindLabel,
  getParanormalElementLabel,
  getSkillLabel,
  getWeaponGripLabel,
  getWeaponTypeLabel,
} from './presentation'
import { ATTRIBUTE_IDS, SKILL_IDS } from './agent.types'
import { ATTACK_RANGES, DAMAGE_TYPES, PARANORMAL_SUBTYPES, type InventoryKind, type WeaponGrip, type WeaponType } from './agent-content.types'

describe('rótulos de apresentação', () => {
  it('define rótulos em português para os valores do domínio', () => {
    const kinds: InventoryKind[] = ['weapon', 'ammunition', 'protection', 'general', 'cursed']
    const weaponTypes: WeaponType[] = ['melee', 'firearm', 'thrown', 'shot', 'other']
    const grips: WeaponGrip[] = ['light', 'one-handed', 'two-handed']
    expect(kinds.map(getInventoryKindLabel)).not.toContain('weapon')
    expect(weaponTypes.map(getWeaponTypeLabel)).not.toContain('melee')
    expect(grips.map(getWeaponGripLabel)).not.toContain('one-handed')
    expect(ATTACK_RANGES.map(getAttackRangeLabel)).not.toContain('melee')
    expect(DAMAGE_TYPES.map(getDamageTypeLabel)).not.toContain('ballistic')
    expect(PARANORMAL_SUBTYPES.map(getParanormalElementLabel)).not.toContain('knowledge')
    expect(SKILL_IDS.map(getSkillLabel).every((label) => !SKILL_IDS.includes(label as never))).toBe(true)
    expect(ATTRIBUTE_IDS).toHaveLength(5)
  })

  it('não exibe nomes de propriedades técnicas sem rótulo conhecido', () => {
    expect(getCatalogPropertyEntries({ weaponType: 'melee', hiddenInternalKey: 'weaponSubtype' })).toEqual([
      { label: 'Tipo de arma', value: 'Corpo a corpo' },
    ])
  })
})
