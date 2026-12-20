import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AgentsPage from './AgentsPage.vue'
import { AgentDocumentError } from '@/modules/agents/repositories/agent.repository.errors'

const mocks = vi.hoisted(() => ({
  push: vi.fn<(...args: unknown[]) => Promise<void>>(),
  listByOwner: vi.fn<() => Promise<unknown[]>>(),
  duplicate: vi.fn<(id: string) => Promise<unknown>>(),
  delete: vi.fn<(id: string) => Promise<void>>(),
  importAgent: vi.fn<(data: unknown) => Promise<{ id: string }>>(),
  portraitCreateObjectUrl: vi.fn<(path: string) => Promise<string>>().mockResolvedValue('blob:portrait-preview'),
  portraitRevokeObjectUrl: vi.fn<(url: string) => void>(),
  route: { query: {} as Record<string, unknown> },
}))

vi.mock('@/modules/auth/stores/auth.store', () => ({
  useAuthStore: () => ({ user: { uid: 'test-user' } }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
  useRoute: () => mocks.route,
}))

vi.mock('@/modules/agents/services/agent.service', () => ({
  agentService: { listByOwner: mocks.listByOwner, duplicate: mocks.duplicate, delete: mocks.delete, importAgent: mocks.importAgent },
  AgentImportOperationError: class AgentImportOperationError extends Error {
    constructor(readonly stage: 'agent-validation' | 'firestore-persistence', readonly causeValue: unknown) {
      super('Import operation failed')
    }
  },
}))

vi.mock('@/modules/agents/services/agent-portrait-storage.service', () => ({
  agentPortraitStorage: {
    createObjectUrl: mocks.portraitCreateObjectUrl,
    revokeObjectUrl: mocks.portraitRevokeObjectUrl,
  },
}))

describe('AgentsPage', () => {
  afterEach(() => vi.restoreAllMocks())

  beforeEach(() => {
    mocks.push.mockReset()
    mocks.listByOwner.mockReset().mockResolvedValue([])
    mocks.duplicate.mockReset()
    mocks.delete.mockReset().mockResolvedValue(undefined)
    mocks.importAgent.mockReset().mockResolvedValue({ id: 'imported-agent' })
    mocks.route.query = {}
    mocks.portraitCreateObjectUrl.mockClear()
    mocks.portraitRevokeObjectUrl.mockClear()
  })

  function mountPage() {
    return mount(AgentsPage, {
      global: {
        stubs: {
          AgentsPageHeader: {
            template: '<div><button @click="$emit(\'create\')">Novo Agente</button><button data-testid="open-import" @click="$emit(\'import\')">Importar Agente</button></div>',
            emits: ['create', 'import'],
          },
          AgentGrid: {
            props: ['agents'],
            template: '<div data-testid="agent-grid"><span>{{ agents.length }}</span><button @click="$emit(\'open\', \'agent-1\')">Abrir ficha</button><button @click="$emit(\'duplicate\', agents[0].id)">Duplicar item</button><button @click="$emit(\'delete\', agents[0].id)">Excluir item</button></div>',
            emits: ['open', 'duplicate', 'delete'],
          },
        },
      },
    })
  }

  it('navigates to the creation wizard from Novo Agente', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('button').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'agent-create' })
  })

  it('shows loading and then renders Firestore agents in the existing grid', async () => {
    let resolveAgents!: (agents: unknown[]) => void
    mocks.listByOwner.mockReturnValue(new Promise((resolve) => { resolveAgents = resolve }))
    const wrapper = mountPage()

    expect(wrapper.get('[role="status"]').text()).toContain('Carregando')
    resolveAgents([{
      id: 'agent-1', name: 'Ana', playerName: 'Lia', createdAt: '2026-12-01T00:00:00.000Z',
      ownerId: 'user-1', origin: 'academico', characterClass: 'specialist', nex: 5,
      attributes: { agility: 1, strength: 1, intellect: 1, presence: 1, vigor: 1 }, skills: [],
      resources: {}, combat: {}, abilities: [], rituals: [], inventory: [], attacks: [],
      description: '', permissions: {}, documentVersion: 1,
    }])
    await flushPromises()

    expect(wrapper.get('[data-testid="agent-grid"] span').text()).toBe('1')
    expect(mocks.listByOwner).toHaveBeenCalledTimes(1)
  })

  it('shows an empty state', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Você ainda não tem agentes.')
  })

  it('keeps the placeholder and does not request portrait files when the feature is disabled', async () => {
    mocks.listByOwner.mockResolvedValueOnce([{
      id: 'agent-1', name: 'Ana', playerName: 'Lia', createdAt: '2026-12-01T00:00:00.000Z',
      ownerId: 'user-1', origin: 'academico', characterClass: 'specialist', nex: 5,
      attributes: { agility: 1, strength: 1, intellect: 1, presence: 1, vigor: 1 }, skills: [],
      resources: {}, combat: {}, abilities: [], rituals: [], inventory: [], attacks: [],
      description: '', permissions: {}, documentVersion: 1,
      portraitPath: 'portraits/user-1/agent-1/portrait-existing.webp',
    }])

    const wrapper = mountPage()
    await flushPromises()

    expect(mocks.portraitCreateObjectUrl).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="agent-grid"] span').text()).toBe('1')
  })

  it('imports a valid JSON file and opens the new agent sheet', async () => {
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-testid="open-import"]').trigger('click')
    const input = wrapper.get('[data-testid="agent-import-file"]')
    expect(input.attributes('accept')).toContain('.json')
    expect(input.attributes('multiple')).toBeUndefined()
    const json = JSON.stringify({
      name: 'Imported', playerName: 'Lia', origin: 'academico', characterClass: 'specialist',
    })
    const file = new File([json], 'agent.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { configurable: true, value: async () => json })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    await flushPromises()

    expect(mocks.importAgent).toHaveBeenCalledWith(expect.objectContaining({ name: 'Imported' }))
    expect(mocks.push).toHaveBeenCalledWith({ name: 'agent-sheet', params: { id: 'imported-agent' } })
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('shows the fixed error and never persists or navigates for invalid JSON', async () => {
    const diagnostic = vi.spyOn(console, 'error').mockImplementation(() => {})
    const wrapper = mountPage()
    await flushPromises()
    const input = wrapper.get('[data-testid="agent-import-file"]')
    const file = new File(['{'], 'broken.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { configurable: true, value: async () => '{' })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Não foi possível importar o arquivo.')
    expect(mocks.importAgent).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(diagnostic).toHaveBeenCalledWith('[C.R.I.S.] Falha na importação de ficha JSON', expect.objectContaining({
      stage: 'json-parse',
      errorType: 'SyntaxError',
    }))
    expect(JSON.stringify(diagnostic.mock.calls)).not.toContain('{"name":"Imported"')
    diagnostic.mockRestore()
  })

  it('keeps the same interface message but logs Firestore permission errors only in development diagnostics', async () => {
    const diagnostic = vi.spyOn(console, 'error').mockImplementation(() => {})
    const firebaseError = Object.assign(new Error('permission denied'), { code: 'permission-denied' })
    const persistenceError = new (await import('@/modules/agents/services/agent.service')).AgentImportOperationError(
      'firestore-persistence', firebaseError,
    )
    mocks.importAgent.mockRejectedValueOnce(persistenceError)
    const wrapper = mountPage()
    await flushPromises()
    const input = wrapper.get('[data-testid="agent-import-file"]')
    const file = new File(['{}'], 'agent.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { configurable: true, value: async () => JSON.stringify({
      name: 'Imported', playerName: 'Lia', origin: 'academico', characterClass: 'specialist',
    }) })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Não foi possível importar o arquivo.')
    expect(diagnostic).toHaveBeenCalledWith('[C.R.I.S.] Falha na importação de ficha JSON', expect.objectContaining({
      stage: 'firestore-persistence',
      errorType: 'Error',
      firebaseCode: 'permission-denied',
    }))
    expect(wrapper.text()).not.toContain('permission-denied')
    diagnostic.mockRestore()
  })

  it('shows a loading failure', async () => {
    mocks.listByOwner.mockRejectedValue(new Error('permission-denied'))
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível carregar')
    expect(wrapper.attributes('aria-busy')).toBe('false')
  })

  it.each([
    ['permission-denied', 'recusou o acesso'],
    ['failed-precondition', 'índice composto'],
    ['unavailable', 'indisponível'],
  ])('shows a recoverable error for %s and ends loading', async (code, message) => {
    mocks.listByOwner.mockRejectedValue(Object.assign(new Error(code), { code: `firestore/${code}` }))
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain(message)
    expect(wrapper.attributes('aria-busy')).toBe('false')
    expect(wrapper.findAll('button').some((button) => button.text() === 'Tentar novamente')).toBe(true)
  })

  it('shows document validation errors instead of treating invalid documents as an empty list', async () => {
    mocks.listByOwner.mockRejectedValue(new AgentDocumentError('invalid schema'))
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('formato esperado')
    expect(wrapper.text()).not.toContain('Você ainda não tem agentes.')
    expect(wrapper.attributes('aria-busy')).toBe('false')
  })

  it('times out a pending attempt, supports manual retry, and ignores an older result', async () => {
    vi.useFakeTimers()
    let resolveFirst!: (agents: unknown[]) => void
    let resolveSecond!: (agents: unknown[]) => void
    mocks.listByOwner
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve }))
      .mockReturnValueOnce(new Promise((resolve) => { resolveSecond = resolve }))
    const wrapper = mountPage()

    try {
      await vi.advanceTimersByTimeAsync(20_000)
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toContain('demorando mais que o esperado')
      expect(wrapper.attributes('aria-busy')).toBe('false')

      await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')!.trigger('click')
      expect(mocks.listByOwner).toHaveBeenCalledTimes(2)
      resolveSecond([])
      await flushPromises()
      expect(wrapper.text()).toContain('Você ainda não tem agentes.')

      resolveFirst([{
        id: 'late-agent', name: 'Atrasado', createdAt: '2026-12-01T00:00:00.000Z', characterClass: 'specialist',
      }])
      await flushPromises()
      expect(wrapper.find('[data-testid="agent-grid"]').exists()).toBe(false)
      expect(wrapper.text()).toContain('Você ainda não tem agentes.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('opens the sheet route from an agent card and explains unavailable sheets', async () => {
    mocks.listByOwner.mockResolvedValue([{
      id: 'agent-1', name: 'Ana', createdAt: '2026-12-01T00:00:00.000Z',
      characterClass: 'specialist',
    }])
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-testid="agent-grid"] button').trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'agent-sheet', params: { id: 'agent-1' } })

    mocks.route.query = { notice: 'agent-unavailable' }
    const notice = mountPage()
    await flushPromises()
    expect(notice.text()).toContain('não existe mais ou não está disponível')
  })

  it('appends a duplicated agent only after the service confirms persistence', async () => {
    const original = {
      id: 'agent-1', name: 'Ana', createdAt: '2026-12-01T00:00:00.000Z',
      characterClass: 'specialist', ownerId: 'user-1', origin: 'academico', nex: 5,
    }
    mocks.listByOwner.mockResolvedValue([original])
    mocks.duplicate.mockResolvedValue({ ...original, id: 'agent-copy', name: 'Ana (Cópia)', createdAt: '2026-12-02T00:00:00.000Z' })
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === 'Duplicar item')!.trigger('click')
    await flushPromises()
    expect(mocks.duplicate).toHaveBeenCalledWith('agent-1')
    expect(wrapper.get('[data-testid="agent-grid"] span').text()).toBe('2')
  })

  it('requires the exact delete confirmation and removes the card only after server success', async () => {
    const original = {
      id: 'agent-1', name: 'Ana', createdAt: '2026-12-01T00:00:00.000Z', characterClass: 'specialist',
    }
    mocks.listByOwner.mockResolvedValue([original])
    let resolveDelete!: () => void
    mocks.delete.mockReturnValue(new Promise((resolve) => { resolveDelete = resolve }))
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === 'Excluir item')!.trigger('click')
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
    const modalInput = document.body.querySelector('input[aria-label="Digite REMOVER para confirmar"]') as HTMLInputElement
    const confirmButton = Array.from(document.body.querySelectorAll('button')).find((button) => button.textContent?.includes('Excluir agente')) as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
    modalInput.value = ' remover'
    modalInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect(confirmButton.disabled).toBe(true)
    modalInput.value = 'REMOVER'
    modalInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect(confirmButton.disabled).toBe(false)
    confirmButton.click()
    await flushPromises()
    expect(wrapper.get('[data-testid="agent-grid"] span').text()).toBe('1')
    resolveDelete()
    await flushPromises()
    expect(wrapper.text()).toContain('Você ainda não tem agentes.')
  })
})
