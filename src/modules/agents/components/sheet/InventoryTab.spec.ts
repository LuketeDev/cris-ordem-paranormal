import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createAgent } from '@/modules/agents/domain/agent.factory'
import InventoryTab from './InventoryTab.vue'

describe('InventoryTab catálogo estrutural', () => {
  afterEach(() => document.body.replaceChildren())
  it('mantém a entrada-modelo e as categorias vazias disponíveis para cadastro manual', async () => {
    const agent = createAgent({ name: 'Agente', playerName: 'Jogador', ownerId: 'owner', origin: 'academico', characterClass: 'combatant' })
    const wrapper = mount(InventoryTab, { props: { agent }, attachTo: document.body })
    await wrapper.findAll('button').find((button) => button.text() === 'Adicionar item')!.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Item de exemplo')
    expect(document.body.textContent).toContain('registros cadastrados')
    wrapper.unmount()
  })
})
