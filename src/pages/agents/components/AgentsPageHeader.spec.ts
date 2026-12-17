import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import AgentsPageHeader from './AgentsPageHeader.vue'

describe('AgentsPageHeader', () => {
  it('renders the page title', () => {
    const wrapper = mount(AgentsPageHeader, {
      props: { searchValue: '' },
    })

    expect(wrapper.text()).toContain('Meus Agentes')
  })

  it('renders both action buttons', () => {
    const wrapper = mount(AgentsPageHeader, {
      props: { searchValue: '' },
    })

    expect(wrapper.text()).toContain('Importar Agente')
    expect(wrapper.text()).toContain('Novo Agente')
  })

  it('emits search only when the form is submitted', async () => {
    const wrapper = mount(AgentsPageHeader, {
      props: { searchValue: 'Ícaro Vidal' },
    })

    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('search')?.[0]).toEqual(['Ícaro Vidal'])
  })

  it('emits create when the create button is clicked', async () => {
    const wrapper = mount(AgentsPageHeader, {
      props: { searchValue: '' },
    })

    await wrapper.get('button:last-of-type').trigger('click')

    expect(wrapper.emitted('create')).toBeTruthy()
  })

  it('emits import when the import button is clicked', async () => {
    const wrapper = mount(AgentsPageHeader, {
      props: { searchValue: '' },
    })

    await wrapper.get('button:first-of-type').trigger('click')

    expect(wrapper.emitted('import')).toBeTruthy()
  })
})
