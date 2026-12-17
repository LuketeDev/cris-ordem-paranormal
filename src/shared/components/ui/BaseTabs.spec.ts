import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import BaseTabs from './BaseTabs.vue'

const tabs = [
  { value: 'attributes', label: 'Atributos' },
  { value: 'combat', label: 'Combate' },
  { value: 'inventory', label: 'Inventário' },
]

describe('BaseTabs', () => {
  it('renders all tabs', () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'attributes' },
    })

    expect(wrapper.text()).toContain('Atributos')
    expect(wrapper.text()).toContain('Combate')
    expect(wrapper.text()).toContain('Inventário')
  })

  it('marks the selected tab', () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'combat' },
    })

    const selected = wrapper.find('[aria-selected="true"]')

    expect(selected.text()).toBe('Combate')
  })

  it('emits update:modelValue when a tab is clicked', async () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'attributes' },
    })

    await wrapper.find('[data-value="combat"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['combat'])
  })

  it('does not select disabled tabs', async () => {
    const wrapper = mount(BaseTabs, {
      props: {
        tabs: [...tabs, { value: 'disabled', label: 'Indisponível', disabled: true }],
        modelValue: 'attributes',
      },
    })

    await wrapper.find('[data-value="disabled"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('supports ArrowRight navigation', async () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'attributes' },
    })

    await wrapper.find('[role="tablist"]').trigger('keydown', {
      key: 'ArrowRight',
    })

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['combat'])
  })

  it('supports ArrowLeft navigation with wraparound', async () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'attributes' },
    })

    await wrapper.find('[role="tablist"]').trigger('keydown', {
      key: 'ArrowLeft',
    })

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['inventory'])
  })

  it('supports Home and End navigation', async () => {
    const wrapper = mount(BaseTabs, {
      props: { tabs, modelValue: 'combat' },
    })

    await wrapper.find('[role="tablist"]').trigger('keydown', {
      key: 'Home',
    })

    await wrapper.find('[role="tablist"]').trigger('keydown', {
      key: 'End',
    })

    expect(wrapper.emitted('update:modelValue')).toEqual([['attributes'], ['inventory']])
  })
})
