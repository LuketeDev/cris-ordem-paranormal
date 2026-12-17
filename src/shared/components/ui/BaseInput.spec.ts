import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import BaseInput from './BaseInput.vue'

describe('BaseInput', () => {
  it('renders the input', () => {
    const wrapper = mount(BaseInput)

    expect(wrapper.find('input').exists()).toBe(true)
  })

  it('renders its label', () => {
    const wrapper = mount(BaseInput, {
      props: {
        label: 'PERSONAGEM',
      },
    })

    expect(wrapper.text()).toContain('PERSONAGEM')
  })

  it('renders the placeholder', () => {
    const wrapper = mount(BaseInput, {
      props: {
        placeholder: 'Buscar',
      },
    })

    expect(wrapper.find('input').attributes('placeholder')).toBe('Buscar')
  })

  it('uses filled variant', () => {
    const wrapper = mount(BaseInput, {
      props: {
        variant: 'filled',
      },
    })

    expect(wrapper.find('input').classes()).toContain('bg-[var(--color-input)]')
  })

  it('emits updated string value', async () => {
    const wrapper = mount(BaseInput)

    await wrapper.find('input').setValue('Anna Laís')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Anna Laís'])
  })

  it('emits updated numeric value', async () => {
    const wrapper = mount(BaseInput, {
      props: {
        type: 'number',
      },
    })

    await wrapper.find('input').setValue('30')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([30])
  })

  it('renders validation error', () => {
    const wrapper = mount(BaseInput, {
      props: {
        error: 'Campo obrigatório',
      },
    })

    expect(wrapper.text()).toContain('Campo obrigatório')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
  })

  it('can be disabled', () => {
    const wrapper = mount(BaseInput, {
      props: {
        disabled: true,
      },
    })

    expect(wrapper.find('input').attributes('disabled')).toBeDefined()
  })
})
