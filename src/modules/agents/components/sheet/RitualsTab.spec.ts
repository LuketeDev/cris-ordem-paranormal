import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { createAgent } from '../../domain/agent.factory'
import RitualsTab from './RitualsTab.vue'

describe('RitualsTab DT', () => {
  it('edits one final DT field and preserves its modifier when automatic DT changes', async () => {
    const agent = createAgent({
      name: 'Agente', playerName: 'Pessoa', ownerId: 'owner', origin: 'academico', characterClass: 'occultist',
    })
    const wrapper = mount(RitualsTab, { props: { agent } })
    expect(wrapper.findAll('input[type="number"]')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Automática')
    expect(wrapper.text()).not.toContain('DT manual')

    const input = wrapper.get('input[type="number"]')
    await input.setValue('30')
    await input.trigger('change')
    expect(wrapper.emitted('ritualDifficultyModifier')?.[0]).toEqual([18])

    await wrapper.setProps({ agent: { ...agent, ritualDifficultyModifier: 18, nex: 10 } })
    expect((wrapper.get('input[type="number"]').element as HTMLInputElement).value).toBe('31')
  })
})
