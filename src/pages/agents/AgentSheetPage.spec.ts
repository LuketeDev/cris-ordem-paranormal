import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AgentSheetPage from './AgentSheetPage.vue'
import { createAgent } from '@/modules/agents/domain/agent.factory'
import type { Agent } from '@/modules/agents/domain/agent.types'

const mocks = vi.hoisted(() => ({
  getById: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  update: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  portraitCreateObjectUrl: vi.fn<(path: string) => Promise<string>>().mockResolvedValue('blob:portrait-preview'),
  portraitRevokeObjectUrl: vi.fn<(url: string) => void>(),
  downloadAgentJson: vi.fn<(agent: Agent) => void>(),
  push: vi.fn<(...args: unknown[]) => Promise<void>>(),
  replace: vi.fn<(...args: unknown[]) => Promise<void>>(),
  route: { params: { id: 'agent-1' }, query: {} },
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}))

vi.mock('@/modules/agents/services/agent-portrait-storage.service', () => ({
  agentPortraitStorage: {
    createObjectUrl: mocks.portraitCreateObjectUrl,
    revokeObjectUrl: mocks.portraitRevokeObjectUrl,
  },
}))

vi.mock('@/modules/agents/services/agent.service', () => ({
  agentService: { getById: mocks.getById, update: mocks.update },
  AgentOwnershipError: class AgentOwnershipError extends Error {},
  getAgentUpdateErrorMessage: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'unavailable'
      ? 'Falha de conexão. Suas alterações continuam nesta tela; tente salvar novamente.'
      : error instanceof Error ? error.message : 'Erro ao salvar.',
}))

vi.mock('@/modules/agents/domain/agent-json', () => ({
  downloadAgentJson: mocks.downloadAgentJson,
}))

describe('AgentSheetPage', () => {
  let agent: Agent

  beforeEach(() => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn<() => string>(() => 'agent-1') })
    mocks.route.params.id = 'agent-1'
    mocks.route.query = {}
    mocks.push.mockReset()
    mocks.replace.mockReset()
    agent = createAgent({
      name: 'Maya Rocha',
      playerName: 'Lia',
      ownerId: 'owner-1',
      origin: 'academico',
      characterClass: 'specialist',
    })
    mocks.getById.mockReset().mockResolvedValue(agent)
    mocks.update.mockReset().mockImplementation(async (_id, changes, expected) => ({
      ...(expected as Agent),
      ...(changes as Partial<Agent>),
    }))
    mocks.portraitCreateObjectUrl.mockClear()
    mocks.portraitRevokeObjectUrl.mockClear()
    mocks.downloadAgentJson.mockClear()
  })

  afterEach(() => vi.unstubAllGlobals())

  async function mountSheet() {
    document.body.innerHTML = ''
    const wrapper = mount(AgentSheetPage, { attachTo: document.body })
    await flushPromises()
    return wrapper
  }

  it('loads and displays the owned agent', async () => {
    const wrapper = await mountSheet()

    expect((wrapper.get('input[aria-label="Nome do agente"]').element as HTMLInputElement).value).toBe('Maya Rocha')
    expect((wrapper.get('input[aria-label="Nome do jogador"]').element as HTMLInputElement).value).toBe('Lia')
    expect((wrapper.get('select[aria-label="Classe"]').element as HTMLSelectElement).value).toBe('specialist')
    expect((wrapper.get('select[aria-label="Origem"]').element as HTMLSelectElement).value).toBe('academico')
    expect((wrapper.get('select[aria-label="NEX"]').element as HTMLSelectElement).value).toBe('5')
    expect(wrapper.findAll('select[aria-label="NEX"] option')).toHaveLength(19)
    expect(wrapper.findAll('select[aria-label="NEX"] option').map((option) => option.attributes('value')))
      .toEqual(Array.from({ length: 19 }, (_, index) => String((index + 1) * 5)))
    expect(mocks.getById).toHaveBeenCalledWith('agent-1')
    expect(mocks.getById).toHaveBeenCalledTimes(1)
  })

  it('shows a non-interactive placeholder and never requests Storage when portraits are disabled', async () => {
    agent = { ...agent, portraitPath: 'portraits/owner-1/agent-1/portrait-existing.webp' }

    const wrapper = await mountSheet()

    expect(wrapper.find('[aria-label="Gerenciar portrait do agente"]').exists()).toBe(false)
    expect(mocks.portraitCreateObjectUrl).not.toHaveBeenCalled()
  })

  it('exports the persisted agent instead of unsaved page edits', async () => {
    const wrapper = await mountSheet()
    await wrapper.get('input[aria-label="Nome do agente"]').setValue('Alteração ainda não salva')
    await wrapper.get('[data-testid="export-agent-json"]').trigger('click')
    await flushPromises()

    expect(mocks.getById).toHaveBeenCalledTimes(2)
    expect(mocks.downloadAgentJson).toHaveBeenCalledWith(agent)
  })

  it('shows a user-facing message when exporting fails', async () => {
    mocks.getById.mockResolvedValueOnce(agent).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await mountSheet()
    await wrapper.get('[data-testid="export-agent-json"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Não foi possível exportar a ficha.')
  })

  it('returns to the agents list for missing and inaccessible agents', async () => {
    mocks.getById.mockResolvedValueOnce(null)
    await mountSheet()
    expect(mocks.replace).toHaveBeenCalledWith({
      name: 'agents', query: { notice: 'agent-unavailable' },
    })

    mocks.replace.mockReset()
    mocks.getById.mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: 'permission-denied' }))
    await mountSheet()
    expect(mocks.replace).toHaveBeenCalledWith({
      name: 'agents', query: { notice: 'agent-unavailable' },
    })
  })

  it('shows retry and back controls for a network loading failure', async () => {
    mocks.getById.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }))
    const wrapper = await mountSheet()

    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível carregar')
    expect(wrapper.text()).toContain('Tentar novamente')
    expect(wrapper.text()).toContain('Voltar aos agentes')
  })

  it('edits identity, attributes, and training without applying creation-point limits', async () => {
    const wrapper = await mountSheet()
    await wrapper.get('input[aria-label="Nome do agente"]').setValue('Maya Nova')
    await wrapper.get('input[aria-label="Nome do jogador"]').setValue('Lia Nova')
    await wrapper.get('button[aria-label="Aumentar Agilidade"]').trigger('click')
    await wrapper.get('button[aria-label^="Treinamento em Acrobacia:"]').trigger('click')
    const trainedOption = [...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
      .find((item) => item.textContent?.includes('Treinado'))
    await trainedOption!.click()

    expect(wrapper.find('[aria-label="Agilidade: 2"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Há alterações não salvas.')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      name: 'Maya Nova',
      playerName: 'Lia Nova',
      attributes: expect.objectContaining({ agility: 2 }),
      skills: expect.arrayContaining([expect.objectContaining({ id: 'acrobacia', training: 'trained' })]),
    }), agent)
  })

  it('edits class, origin and NEX in the existing save flow and carries resource deltas forward', async () => {
    agent = {
      ...agent,
      resources: {
        ...agent.resources,
        hitPoints: { current: 10, maximum: agent.resources.hitPoints.maximum + 5 },
      },
    }
    mocks.getById.mockResolvedValueOnce(agent)
    const wrapper = await mountSheet()
    await wrapper.get('select[aria-label="Classe"]').setValue('combatant')
    await wrapper.get('select[aria-label="Origem"]').setValue('artista')
    await wrapper.get('select[aria-label="NEX"]').setValue('10')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      characterClass: 'combatant', origin: 'artista', nex: 10,
      resources: expect.objectContaining({ hitPoints: { current: 19, maximum: 31 } }),
    }), agent)
  })

  it('edits current and maximum resources without resetting current values', async () => {
    const wrapper = await mountSheet()
    await wrapper.get('[role="tab"][aria-selected="false"]:nth-child(2)').trigger('click')
    await wrapper.get('input[aria-label="PV atual"]').setValue('8')
    await wrapper.get('input[aria-label="PV máximo"]').setValue('22')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      resources: expect.objectContaining({ hitPoints: { current: 8, maximum: 22 } }),
    }), agent)
  })

  it('preserves tab state and legacy description while editing description sections', async () => {
    const legacyAgent = { ...agent, description: 'Anotação antiga' }
    mocks.getById.mockResolvedValueOnce(legacyAgent)
    const wrapper = await mountSheet()
    await wrapper.get('[role="tab"][aria-label="Descrição"]').trigger('click')

    expect((wrapper.get('textarea[aria-label="Anotações"]').element as HTMLTextAreaElement).value)
      .toBe('Anotação antiga')
    await wrapper.get('textarea[aria-label="Histórico"]').setValue('Criada em São Paulo')
    await wrapper.get('[role="tab"][aria-label="Combate"]').trigger('click')
    await wrapper.get('[role="tab"][aria-label="Descrição"]').trigger('click')

    expect((wrapper.get('textarea[aria-label="Histórico"]').element as HTMLTextAreaElement).value)
      .toBe('Criada em São Paulo')
    expect((wrapper.get('textarea[aria-label="Anotações"]').element as HTMLTextAreaElement).value)
      .toBe('Anotação antiga')

    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      descriptionSections: expect.objectContaining({
        notes: 'Anotação antiga',
        history: 'Criada em São Paulo',
      }),
    }), legacyAgent)
  })

  it('renders functional inventory and persists an ability occurrence from its tab', async () => {
    const wrapper = await mountSheet()
    await wrapper.get('[role="tab"][aria-label="Inventário"]').trigger('click')

    expect(wrapper.text()).toContain('Carga / capacidade normal')
    expect(wrapper.text()).toContain('Adicionar item')
    await wrapper.get('[role="tab"][aria-label="Habilidades"]').trigger('click')
    await wrapper.findAll('button').find((button) => button.text() === 'Criar habilidade')!.trigger('click')
    const nameInput = document.body.querySelector('[role="dialog"] input') as HTMLInputElement
    nameInput.value = 'Reflexo Rápido'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    const description = document.body.querySelector('[role="dialog"] textarea') as HTMLTextAreaElement
    description.value = 'Descrição da habilidade'
    description.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    ;(document.body.querySelector('[role="dialog"] form') as HTMLFormElement).requestSubmit()
    await flushPromises()
    expect(wrapper.text()).toContain('Reflexo Rápido')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      abilities: [expect.objectContaining({ name: 'Reflexo Rápido', description: 'Descrição da habilidade' })],
    }), agent)
  })

  it('recalculates PV automatically when Calejado is added or removed', async () => {
    const wrapper = await mountSheet()
    const baseMaximum = agent.resources.hitPoints.maximum
    await wrapper.get('[role="tab"][aria-label="Habilidades"]').trigger('click')
    await wrapper.findAll('button').find((button) => button.text() === 'Criar habilidade')!.trigger('click')

    const dialog = document.body.querySelector('[role="dialog"]')!
    const inputs = dialog.querySelectorAll('input')
    inputs[0]!.value = 'Calejado'
    inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    const description = dialog.querySelector('textarea')!
    ;(description as HTMLTextAreaElement).value = 'Recebe PV adicionais por NEX.'
    description.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    ;(dialog.querySelector('form') as HTMLFormElement).requestSubmit()
    await flushPromises()

    expect(wrapper.text()).toContain('Calejado')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      resources: expect.objectContaining({
        hitPoints: { current: agent.resources.hitPoints.current + 1, maximum: baseMaximum + 1 },
      }),
      abilities: [expect.objectContaining({ name: 'Calejado' })],
    }), agent)
  })

  it('creates a combat action and persists it through the normal save flow', async () => {
    const wrapper = await mountSheet()
    await wrapper.get('[role="tab"][aria-label="Combate"]').trigger('click')
    await wrapper.findAll('button').find((button) => button.text() === 'Nova ação')!.trigger('click')
    const nameInput = document.body.querySelector('[role="dialog"] input') as HTMLInputElement
    nameInput.value = 'Golpe de teste'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    ;(document.body.querySelector('[role="dialog"] form') as HTMLFormElement).requestSubmit()
    await flushPromises()
    expect(wrapper.text()).toContain('Golpe de teste')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      attacks: [expect.objectContaining({ name: 'Golpe de teste', damage: '1d6' })],
    }), agent)
  })

  it('edits an existing action in place and keeps its occurrence ID, with all untrained reactions visible', async () => {
    const action = {
      id: 'action-1', name: 'Pistola', damage: '1d6', critical: 20, multiplier: 2,
      attackBonus: 0, abilityBonus: 0, damageType: 'impact' as const, range: 'melee' as const,
      skill: 'luta' as const, damageAttribute: null, additionalDamages: [],
    }
    agent = { ...agent, attacks: [action] }
    mocks.getById.mockResolvedValueOnce(agent)
    const wrapper = await mountSheet()
    await wrapper.get('[role="tab"][aria-label="Combate"]').trigger('click')
    expect(wrapper.text()).toContain('Bloqueio: Fortitude +0')
    expect(wrapper.text()).toContain('Esquiva: Reflexos +0')
    expect(wrapper.text()).toContain('Contra-ataque: Luta +0')

    await wrapper.findAll('button').find((button) => button.text() === 'Editar')!.trigger('click')
    const dialog = document.body.querySelector('[role="dialog"]')!
    const inputs = dialog.querySelectorAll('input')
    inputs[0]!.value = 'Pistola modificada'
    inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    inputs[1]!.value = '2d6+3'
    inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    ;(dialog.querySelector('form') as HTMLFormElement).requestSubmit()
    await flushPromises()
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({
      attacks: [expect.objectContaining({ id: 'action-1', name: 'Pistola modificada', damage: '2d6+3' })],
    }), agent)
  })

  it('shows grouped individual die results in a keyboard-focusable damage tooltip', async () => {
    const action = {
      id: 'action-roll', name: 'Golpe', damage: '2d6+3', critical: 20, multiplier: 2,
      attackBonus: 0, abilityBonus: 0, damageType: 'impact' as const, range: 'melee' as const,
      skill: 'luta' as const, damageAttribute: 'strength' as const, additionalDamages: [],
    }
    agent = { ...agent, attacks: [action] }
    mocks.getById.mockResolvedValueOnce(agent)
    const random = vi.spyOn(Math, 'random').mockReturnValue(0)
    const wrapper = await mountSheet()
    try {
      await wrapper.get('[role="tab"][aria-label="Combate"]').trigger('click')
      await wrapper.findAll('button').find((button) => button.text() === 'Rolar dano')!.trigger('click')
      const result = wrapper.get('[role="status"][aria-live="polite"]')
      expect(result.text()).toContain('2d6=[1, 1] + Força 1')
      expect(result.text()).toContain('2d6+3+1')
      expect(result.text()).toContain('6')
    } finally {
      random.mockRestore()
    }
  })

  it('keeps edits in place and reports a persistence failure', async () => {
    mocks.update.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }))
    const wrapper = await mountSheet()
    await wrapper.get('input[aria-label="Nome do agente"]').setValue('Maya Nova')
    await wrapper.get('[data-testid="save-agent"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Falha de conexão')
    expect((wrapper.get('input[aria-label="Nome do agente"]').element as HTMLInputElement).value)
      .toBe('Maya Nova')
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
