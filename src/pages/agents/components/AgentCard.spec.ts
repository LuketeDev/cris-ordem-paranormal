import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import AgentCard from './AgentCard.vue'

const agent = {
  id: 'agent-1',
  name: 'Ícaro Vidal',
  characterClass: 'Combatente',
  createdAt: '2026-12-01T12:00:00.000Z',
}

describe('AgentCard', () => {
  it('renders agent information', () => {
    const wrapper = mount(AgentCard, { props: agent })

    expect(wrapper.text()).toContain('Ícaro Vidal')
    expect(wrapper.text()).toContain('Combatente')
    expect(wrapper.text()).toContain('Criado em')
  })

  it('renders initials when portrait is absent', () => {
    const wrapper = mount(AgentCard, { props: agent })

    expect(wrapper.text()).toContain('IV')
  })

  it('renders portrait when portraitUrl is provided', () => {
    const wrapper = mount(AgentCard, {
      props: {
        ...agent,
        portraitUrl: 'https://example.com/portrait.jpg',
      },
    })

    expect(wrapper.find('img').exists()).toBe(true)
    expect(wrapper.find('img').attributes('src')).toBe('https://example.com/portrait.jpg')
  })

  it('opens the actions menu', async () => {
    const wrapper = mount(AgentCard, { props: agent })

    await wrapper.get('[aria-label="Ações do agente"]').trigger('click')

    expect(wrapper.text()).toContain('Compartilhar')
    expect(wrapper.text()).toContain('Duplicar')
    expect(wrapper.text()).toContain('Deletar')
  })

  it('emits open when the sheet button is clicked', async () => {
    const wrapper = mount(AgentCard, { props: agent })

    await wrapper.get('[data-testid="agent-open"]').trigger('click')

    expect(wrapper.emitted('open')?.[0]).toEqual(['agent-1'])
  })

  it('emits share when the share action is clicked', async () => {
    const wrapper = mount(AgentCard, { props: agent })

    await wrapper.get('[data-testid="agent-actions-toggle"]').trigger('click')
    await wrapper.get('[data-testid="agent-share"]').trigger('click')

    expect(wrapper.emitted('share')?.[0]).toEqual(['agent-1'])
  })

  it('emits duplicate when the duplicate action is clicked', async () => {
    const wrapper = mount(AgentCard, { props: agent })

    await wrapper.get('[data-testid="agent-actions-toggle"]').trigger('click')
    await wrapper.get('[data-testid="agent-duplicate"]').trigger('click')

    expect(wrapper.emitted('duplicate')?.[0]).toEqual(['agent-1'])
  })

  it('emits delete when the delete action is clicked', async () => {
    const wrapper = mount(AgentCard, { props: agent })

    await wrapper.get('[data-testid="agent-actions-toggle"]').trigger('click')
    await wrapper.get('[data-testid="agent-delete"]').trigger('click')

    expect(wrapper.emitted('delete')?.[0]).toEqual(['agent-1'])
  })
})
