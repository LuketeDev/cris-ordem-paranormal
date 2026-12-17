import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import BaseCard from './BaseCard.vue'

describe('BaseCard', () => {
  it('renders its content', () => {
    const wrapper = mount(BaseCard, {
      slots: {
        default: 'Informações do agente',
      },
    })

    expect(wrapper.text()).toContain('Informações do agente')
  })

  it('uses default variant', () => {
    const wrapper = mount(BaseCard)

    expect(wrapper.classes()).toContain('bg-surface')
    expect(wrapper.classes()).toContain('shadow-card')
  })

  it('supports outlined variant', () => {
    const wrapper = mount(BaseCard, {
      props: {
        variant: 'outlined',
      },
    })

    expect(wrapper.classes()).toContain('border')
  })

  it('supports interactive variant', () => {
    const wrapper = mount(BaseCard, {
      props: {
        variant: 'interactive',
      },
    })

    expect(wrapper.classes()).toContain('hover:bg-surface-hover')
  })

  it('supports no padding', () => {
    const wrapper = mount(BaseCard, {
      props: {
        padding: 'none',
      },
    })

    expect(wrapper.classes()).toContain('p-0')
  })

  it('supports large padding', () => {
    const wrapper = mount(BaseCard, {
      props: {
        padding: 'lg',
      },
    })

    expect(wrapper.classes()).toContain('p-6')
  })
})
