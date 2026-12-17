import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import AgentGrid from './AgentGrid.vue'

describe('AgentGrid', () => {
  it('renders all agents', () => {
    const wrapper = mount(AgentGrid, {
      props: {
        agents: [
          {
            id: '1',
            name: 'Ícaro Vidal',
            characterClass: 'Combatente',
            createdAt: '2026-12-01',
          },
          {
            id: '2',
            name: 'Helena Duarte',
            characterClass: 'Especialista',
            createdAt: '2026-12-02',
          },
        ],
      },
    })

    expect(wrapper.text()).toContain('Ícaro Vidal')
    expect(wrapper.text()).toContain('Helena Duarte')
    expect(wrapper.findAllComponents({ name: 'BaseCard' })).toHaveLength(2)
  })

  it('renders an empty grid when there are no agents', () => {
    const wrapper = mount(AgentGrid, {
      props: { agents: [] },
    })

    expect(wrapper.findAll('img')).toHaveLength(0)
  })
})
