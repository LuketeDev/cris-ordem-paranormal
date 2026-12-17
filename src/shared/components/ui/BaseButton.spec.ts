import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import BaseButton from './BaseButton.vue'

describe('BaseButton', () => {
  it('renders its content', () => {
    const wrapper = mount(BaseButton, {
      slots: {
        default: 'Novo Agente',
      },
    })

    expect(wrapper.text()).toBe('Novo Agente')
  })

  it('uses primary variant by default', () => {
    const wrapper = mount(BaseButton)

    expect(wrapper.classes()).toContain('bg-primary')
  })

  it('supports secondary variant', () => {
    const wrapper = mount(BaseButton, {
      props: {
        variant: 'secondary',
      },
    })

    expect(wrapper.classes()).toContain('border-primary')
  })

  it('supports small size', () => {
    const wrapper = mount(BaseButton, {
      props: {
        size: 'sm',
      },
    })

    expect(wrapper.classes()).toContain('text-xs')
  })

  it('can be disabled', () => {
    const wrapper = mount(BaseButton, {
      props: {
        disabled: true,
      },
    })

    expect(wrapper.attributes('disabled')).toBeDefined()
  })
})
