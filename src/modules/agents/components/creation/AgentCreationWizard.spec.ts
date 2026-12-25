import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AgentCreationWizard from './AgentCreationWizard.vue'
import { AGENT_ORIGINS } from '@/modules/agents/data/origins'

const mocks = vi.hoisted(() => ({
  push: vi.fn<(...args: unknown[]) => Promise<void>>(),
  replace: vi.fn<(...args: unknown[]) => Promise<void>>(),
  create: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  getAgentCreationErrorMessage: (error: unknown) =>
    error instanceof Error ? 'Não foi possível salvar o agente. Tente novamente.' : 'Erro ao salvar.',
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}))

vi.mock('@/modules/agents/services/agent.service', () => ({
  agentService: { create: mocks.create },
  getAgentCreationErrorMessage: mocks.getAgentCreationErrorMessage,
}))

describe('AgentCreationWizard', () => {
  beforeEach(() => {
    mocks.push.mockReset()
    mocks.replace.mockReset()
    mocks.create.mockReset().mockResolvedValue({
      id: 'agent-new-1', name: 'Maya Rocha', playerName: 'Lia', ownerId: 'user-123',
      origin: 'academico', characterClass: 'specialist', nex: 5,
      resources: {
        hitPoints: { current: 17, maximum: 17 },
        effortPoints: { current: 4, maximum: 4 },
        sanity: { current: 16, maximum: 16 },
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function mountWizard() {
    return mount(AgentCreationWizard)
  }

  function getButton(wrapper: VueWrapper, label: string) {
    const button = wrapper.findAll('button').find((candidate) =>
      candidate.text().trim().replace(/^\d+\s*/, '').startsWith(label),
    )
    if (!button) throw new Error(`Button not found: ${label}`)
    return button
  }

  async function chooseOrigin(wrapper: VueWrapper, label: string) {
    const origin = wrapper.findAll('details').find((candidate) => candidate.text().includes(label))
    if (!origin) throw new Error(`Origin not found: ${label}`)
    await origin.get('button').trigger('click')
  }

  it('starts from domain attributes and permits moving through incomplete steps', async () => {
    const wrapper = mountWizard()

    expect(wrapper.text()).toContain('Pontos disponíveis')
    expect(wrapper.text()).toContain('4')
    expect(wrapper.find('[aria-label="Agilidade: 1"]').exists()).toBe(true)
    await getButton(wrapper, 'Continuar').trigger('click')
    await getButton(wrapper, 'Continuar').trigger('click')
    await getButton(wrapper, 'Continuar').trigger('click')

    expect(wrapper.text()).toContain('Toques finais')
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('spends points, respects the creation maximum, and grants the zero attribute point', async () => {
    const wrapper = mountWizard()
    const increaseAgility = wrapper.get('button[aria-label="Aumentar Agilidade"]')
    await increaseAgility.trigger('click')
    await increaseAgility.trigger('click')
    expect(wrapper.find('[aria-label="Agilidade: 3"]').exists()).toBe(true)
    expect(increaseAgility.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Pontos disponíveis')
    expect(wrapper.find('strong[aria-live="polite"]').text()).toBe('2')

    await wrapper.get('button[aria-label="Diminuir Força"]').trigger('click')
    expect(wrapper.text()).toContain('Valor 0 concede 1 ponto adicional.')
    expect(wrapper.find('[aria-label="Força: 0"]').exists()).toBe(true)
    expect(wrapper.get('button[aria-label="Aumentar Intelecto"]').attributes('disabled')).toBeUndefined()

    await wrapper.get('button[aria-label="Diminuir Vigor"]').trigger('click')
    expect(wrapper.find('[aria-label="Vigor: 1"]').exists()).toBe(true)
  })

  it('keeps attributes and origin selection while moving between steps', async () => {
    const wrapper = mountWizard()
    await wrapper.get('button[aria-label="Aumentar Agilidade"]').trigger('click')
    await getButton(wrapper, 'Continuar').trigger('click')
    await chooseOrigin(wrapper, 'Acadêmico')
    await getButton(wrapper, 'Atributos').trigger('click')

    expect(wrapper.find('[aria-label="Agilidade: 2"]').exists()).toBe(true)
    await getButton(wrapper, 'Toques Finais').trigger('click')
    expect(wrapper.text()).toContain('Acadêmico')
  })

  it('offers the 26 v1.3 origins by name without granting benefits', async () => {
    const wrapper = mountWizard()
    await getButton(wrapper, 'Continuar').trigger('click')

    expect(AGENT_ORIGINS).toHaveLength(26)
    expect(wrapper.findAll('details')).toHaveLength(26)
    expect(wrapper.text()).toContain('Teórico da Conspiração')
    expect(wrapper.text()).not.toContain('Saber é Poder')
  })

  it('advances automatically after class selection and previews class resources', async () => {
    const wrapper = mountWizard()
    await getButton(wrapper, 'Classe').trigger('click')
    await getButton(wrapper, 'Combatente').trigger('click')

    expect(wrapper.text()).toContain('Toques finais')
    expect(wrapper.text()).toContain('Combatente')
    expect(wrapper.text()).toContain('21')
    expect(wrapper.text()).toContain('3')
    expect(wrapper.text()).toContain('12')
  })

  it('requires origin, class, and names at finalization', async () => {
    const wrapper = mountWizard()
    await getButton(wrapper, 'Toques Finais').trigger('click')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Selecione uma origem.')
    expect(wrapper.text()).toContain('Selecione uma classe.')
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('validates with the schema, persists through the service, and navigates after success', async () => {
    const wrapper = mountWizard()
    await getButton(wrapper, 'Origem').trigger('click')
    await chooseOrigin(wrapper, 'Acadêmico')
    await getButton(wrapper, 'Classe').trigger('click')
    await getButton(wrapper, 'Especialista').trigger('click')
    await wrapper.get('#agent-name').setValue('Maya Rocha')
    await wrapper.get('#player-name').setValue('Lia')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const created = wrapper.emitted('created')?.[0]?.[0]
    expect(created).toMatchObject({
      id: 'agent-new-1',
      name: 'Maya Rocha',
      playerName: 'Lia',
      ownerId: 'user-123',
      origin: 'academico',
      characterClass: 'specialist',
      nex: 5,
      resources: {
        hitPoints: { current: 17, maximum: 17 },
        effortPoints: { current: 4, maximum: 4 },
        sanity: { current: 16, maximum: 16 },
      },
    })
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Maya Rocha', playerName: 'Lia', origin: 'academico', characterClass: 'specialist',
    }))
    expect(mocks.create.mock.calls[0]?.[0]).not.toHaveProperty('ownerId')
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'agents' })
    expect(wrapper.find('[role="status"]').text()).toContain('Agente salvo com sucesso')
  })

  it('keeps the form available and reports failure when persistence fails', async () => {
    mocks.create.mockRejectedValueOnce(new Error('permission-denied'))
    const wrapper = mountWizard()
    await getButton(wrapper, 'Toques Finais').trigger('click')
    await getButton(wrapper, 'Origem').trigger('click')
    await chooseOrigin(wrapper, 'Acadêmico')
    await getButton(wrapper, 'Classe').trigger('click')
    await getButton(wrapper, 'Especialista').trigger('click')
    await wrapper.get('#agent-name').setValue('Maya Rocha')
    await wrapper.get('#player-name').setValue('Lia')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível salvar')
    expect(wrapper.get('#agent-name').element).toHaveProperty('value', 'Maya Rocha')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('discards state when unmounted and starts the next creation from defaults', async () => {
    const first = mountWizard()
    await first.get('button[aria-label="Aumentar Agilidade"]').trigger('click')
    expect(first.find('[aria-label="Agilidade: 2"]').exists()).toBe(true)
    first.unmount()

    const next = mountWizard()
    expect(next.find('[aria-label="Agilidade: 1"]').exists()).toBe(true)
    expect(next.text()).toContain('Pontos disponíveis')
    expect(next.find('#agent-name').exists()).toBe(false)
  })

  it('returns to the agents route when cancelled from the first step', async () => {
    const wrapper = mountWizard()
    await getButton(wrapper, 'Cancelar').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'agents' })
  })
})
