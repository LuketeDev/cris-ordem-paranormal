import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createAgent } from '@/modules/agents/domain/agent.factory'
import type { AgentAbility } from '@/modules/agents/domain/agent-content.types'
import AbilitiesTab from './AbilitiesTab.vue'

describe('AbilitiesTab', () => {
  afterEach(() => document.body.replaceChildren())
  const agent = () => createAgent({ name: 'Agente', playerName: 'Jogador', ownerId: 'owner', origin: 'academico', characterClass: 'combatant' })

  it('exibe a entrada-modelo e mantém o modal aberto ao adicionar cópias independentes', async () => {
    const wrapper = mount(AbilitiesTab, { props: { agent: agent() }, attachTo: document.body })
    await wrapper.findAll('button').find((button) => button.text() === 'Adicionar do catálogo')!.trigger('click')
    await flushPromises()
    const add = document.body.querySelector<HTMLButtonElement>('[aria-label="Adicionar Habilidade de exemplo"]')!
    await add.click(); await add.click()
    const copies = wrapper.emitted('abilities')!.map(([items]) => items as AgentAbility[])
    expect(copies[0]!.at(-1)!.id).not.toBe(copies[1]!.at(-1)!.id)
    expect(copies[0]!.at(-1)).toMatchObject({ name: 'Habilidade de exemplo', category: 'combatant' })
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
    wrapper.unmount()
  })

  it('mantém a aba pessoal funcional por meio de cópias das habilidades da ficha', async () => {
    const custom: AgentAbility = { id: 'mine-1', name: 'Habilidade pessoal', description: 'Efeito pessoal.' }
    const wrapper = mount(AbilitiesTab, { props: { agent: { ...agent(), abilities: [custom] } }, attachTo: document.body })
    await wrapper.findAll('button').find((button) => button.text() === 'Adicionar do catálogo')!.trigger('click')
    await flushPromises()
    await [...document.body.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((button) => button.textContent === 'Minhas Habilidades')!.click()
    await document.body.querySelector<HTMLButtonElement>('[aria-label="Adicionar cópia de Habilidade pessoal"]')!.click()
    const added = wrapper.emitted('abilities')![0]![0] as AgentAbility[]
    expect(added.at(-1)!.id).not.toBe(custom.id)
    wrapper.unmount()
  })
})
