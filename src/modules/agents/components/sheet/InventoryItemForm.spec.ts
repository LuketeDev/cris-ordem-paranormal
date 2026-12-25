import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import InventoryItemForm from './InventoryItemForm.vue'

describe('InventoryItemForm modifications', () => {
  it('allows ammunition modifications during item creation and preserves them on save', async () => {
    const creating = mount(InventoryItemForm, { props: { kind: 'ammunition', initial: null } })
    expect(creating.text()).toContain('Modificações')
    const modifications = creating.get('select[multiple]')
    await modifications.setValue(['explosive'])
    await creating.get('input').setValue('Balas curtas')
    await creating.get('form').trigger('submit')
    expect(creating.emitted('save')?.[0]?.[0]).toMatchObject({ kind: 'ammunition', modifications: ['explosive'] })

    const savedItem = {
      id: 'ammo-1', kind: 'ammunition' as const, name: 'Munição', category: 'I' as const,
      spaces: 1, modifications: ['explosive' as const], description: '',
    }
    const editing = mount(InventoryItemForm, { props: { kind: 'ammunition', initial: savedItem } })
    expect(editing.text()).toContain('Modificações')
    expect((editing.get('select[multiple]').element as HTMLSelectElement).value).toBe('explosive')
  })
})
