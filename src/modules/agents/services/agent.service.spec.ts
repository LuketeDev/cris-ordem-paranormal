import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  auth: { currentUser: null as { uid: string } | null },
  repositoryCreate: vi.fn<(agent: Agent) => Promise<void>>(),
  repositoryDelete: vi.fn<(characterId: string, ownerId: string) => Promise<void>>(),
  repositoryGetById: vi.fn<(characterId: string) => Promise<Agent | null>>(),
  repositoryListByOwner: vi.fn<(ownerId: string) => Promise<Agent[]>>(),
  repositoryUpdate: vi.fn<(characterId: string, ownerId: string, changes: AgentChanges, expected: Agent) => Promise<Agent>>(),
  portraitUpload: vi.fn<(ownerId: string, agentId: string, image: Blob) => Promise<string>>(),
  portraitCopy: vi.fn<(path: string, ownerId: string, sourceAgentId: string, targetAgentId: string) => Promise<string>>(),
  portraitRemove: vi.fn<(path: string, ownerId: string, agentId: string) => Promise<void>>(),
}))

vi.mock('@/infrastructure/firebase/client', () => ({ auth: mocks.auth }))
vi.mock('@/modules/agents/repositories/firestore-agent.repository', () => ({
  AgentConflictError: class AgentConflictError extends Error {},
  AgentNotFoundError: class AgentNotFoundError extends Error {},
  FirestoreAgentRepository: class {
    create = mocks.repositoryCreate
    getById = mocks.repositoryGetById
    listByOwner = mocks.repositoryListByOwner
    update = mocks.repositoryUpdate
  },
}))
vi.mock('./agent-portrait-storage.service', () => ({
  agentPortraitStorage: {
    upload: mocks.portraitUpload,
    copy: mocks.portraitCopy,
    remove: mocks.portraitRemove,
    createObjectUrl: vi.fn<(path: string) => Promise<string>>(),
    revokeObjectUrl: vi.fn<(url: string) => void>(),
  },
}))

import type { AgentRepository } from '../repositories/agent.repository'
import { createAgent } from '../domain/agent.factory'
import type { Agent, AgentChanges, AgentFunctionalData } from '../domain/agent.types'
import type { AgentPortraitStorage } from './agent-portrait-storage.service'
import {
  AgentOwnershipError,
  AgentImportOperationError,
  AgentService,
  getAgentCreationErrorMessage,
  getAgentUpdateErrorMessage,
  UnauthenticatedAgentError,
} from './agent.service'

describe('AgentService', () => {
  let repository: AgentRepository

  beforeEach(() => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn<() => string>(() => 'agent-from-service') })
    mocks.auth.currentUser = { uid: 'authenticated-owner' }
    mocks.repositoryCreate.mockReset().mockResolvedValue(undefined)
    mocks.repositoryDelete.mockReset().mockResolvedValue(undefined)
    mocks.repositoryGetById.mockReset().mockResolvedValue(null)
    mocks.repositoryListByOwner.mockReset().mockResolvedValue([])
    mocks.repositoryUpdate.mockReset()
    mocks.portraitUpload.mockReset().mockResolvedValue('portraits/authenticated-owner/agent-from-service/portrait-new.webp')
    mocks.portraitCopy.mockReset().mockResolvedValue('portraits/authenticated-owner/agent-from-service/portrait-copy.webp')
    mocks.portraitRemove.mockReset().mockResolvedValue(undefined)
    repository = {
      create: mocks.repositoryCreate,
      delete: mocks.repositoryDelete,
      getById: mocks.repositoryGetById,
      listByOwner: mocks.repositoryListByOwner,
      update: mocks.repositoryUpdate,
    }
  })

  afterEach(() => vi.unstubAllGlobals())

  function createService(
    userId: string | null = 'authenticated-owner',
    portraits?: AgentPortraitStorage,
    portraitsEnabled = true,
  ) {
    return new AgentService(repository, () => userId, portraits, () => portraitsEnabled)
  }

  const request = {
    name: 'Maya Rocha',
    playerName: 'Lia',
    origin: 'academico',
    characterClass: 'specialist' as const,
  }

  it('validates, builds, and persists a new entity with the authenticated owner ID', async () => {
    const service = createService()

    const agent = await service.create(request)

    expect(agent.ownerId).toBe('authenticated-owner')
    expect(agent.id).toBe('agent-from-service')
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(agent)
  })

  it('imports full functional data as a fresh owned agent with default permissions and no portrait', async () => {
    const source = { ...createAgent({ ...request, ownerId: 'export-owner' }), id: 'source-agent' }
    const {
      id: _id,
      ownerId: _ownerId,
      createdAt: _createdAt,
      permissions: _permissions,
      documentVersion: _documentVersion,
      portraitPath: _portraitPath,
      portraitCleanupPath: _portraitCleanupPath,
      ...functionalData
    } = source

    const imported = await createService().importAgent(functionalData satisfies AgentFunctionalData)

    expect(imported.id).toBe('agent-from-service')
    expect(imported.id).not.toBe(source.id)
    expect(imported.ownerId).toBe('authenticated-owner')
    expect(imported.name).toBe('Maya Rocha (Cópia)')
    expect(imported.permissions).toEqual({ private: false, canDMEdit: true, canAnyoneEdit: false })
    expect(imported).not.toHaveProperty('portraitPath')
    expect(imported).not.toHaveProperty('portraitCleanupPath')
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(imported)
    expect(mocks.repositoryUpdate).not.toHaveBeenCalled()
  })

  it('appends the copy suffix again for repeated imports and rejects invalid data before writing', async () => {
    const source = { ...createAgent({ ...request, ownerId: 'export-owner' }), id: 'source-agent' }
    const {
      id: _id, ownerId: _ownerId, createdAt: _createdAt, permissions: _permissions,
      documentVersion: _documentVersion, portraitPath: _portraitPath,
      portraitCleanupPath: _portraitCleanupPath, ...functionalData
    } = source

    const repeated = await createService().importAgent({
      ...functionalData,
      name: `${functionalData.name} (Cópia)`,
    })
    expect(repeated.name).toBe('Maya Rocha (Cópia) (Cópia)')

    mocks.repositoryCreate.mockClear()
    await expect(createService().importAgent({
      ...functionalData,
      nex: 100,
    })).rejects.toMatchObject({
      name: 'AgentImportOperationError',
      stage: 'agent-validation',
    } satisfies Partial<AgentImportOperationError>)
    expect(mocks.repositoryCreate).not.toHaveBeenCalled()
  })

  it('marks Firestore failures separately from import validation failures', async () => {
    const source = { ...createAgent({ ...request, ownerId: 'export-owner' }), id: 'source-agent' }
    const {
      id: _id, ownerId: _ownerId, createdAt: _createdAt, permissions: _permissions,
      documentVersion: _documentVersion, portraitPath: _portraitPath,
      portraitCleanupPath: _portraitCleanupPath, ...functionalData
    } = source
    const failure = Object.assign(new Error('permission denied'), { code: 'permission-denied' })
    mocks.repositoryCreate.mockRejectedValueOnce(failure)

    await expect(createService().importAgent(functionalData))
      .rejects.toMatchObject({ name: 'AgentImportOperationError', stage: 'firestore-persistence', causeValue: failure })
  })

  it('does not create without an authenticated user', async () => {
    const service = createService(null)

    await expect(service.create(request)).rejects.toBeInstanceOf(UnauthenticatedAgentError)
    expect(mocks.repositoryCreate).not.toHaveBeenCalled()
    await expect(createService(null).getById('agent-1')).rejects.toBeInstanceOf(UnauthenticatedAgentError)
    expect(mocks.repositoryGetById).not.toHaveBeenCalled()
  })

  it('scopes listing to the authenticated owner', async () => {
    await createService().listByOwner()

    expect(mocks.repositoryListByOwner).toHaveBeenCalledWith('authenticated-owner', expect.objectContaining({
      executionId: expect.stringContaining('agent-service-list-'),
      uidPresent: true,
    }))
    await expect(createService(null).listByOwner()).rejects.toBeInstanceOf(UnauthenticatedAgentError)
  })

  it('returns an owned entity and rejects an entity returned for another owner', async () => {
    const ownedAgent = { id: 'one', ownerId: 'authenticated-owner' } as Agent
    mocks.repositoryGetById.mockResolvedValueOnce(ownedAgent)
    await expect(createService().getById('one')).resolves.toBe(ownedAgent)

    mocks.repositoryGetById.mockResolvedValueOnce({ ...ownedAgent, ownerId: 'other-owner' })
    await expect(createService().getById('one')).rejects.toBeInstanceOf(AgentOwnershipError)
  })

  it('validates updates and rejects immutable identity fields', async () => {
    const expected = { id: 'agent-1', ownerId: 'authenticated-owner' } as Agent
    const updated = { ...expected, name: 'Updated name' }
    mocks.repositoryUpdate.mockResolvedValueOnce(updated)

    await expect(createService().update('agent-1', { name: 'Updated name' }, expected))
      .resolves.toBe(updated)
    expect(mocks.repositoryUpdate).toHaveBeenCalledWith(
      'agent-1', 'authenticated-owner', { name: 'Updated name' }, expected,
    )
    await expect(createService().update(
      'agent-1', { ownerId: 'other' } as unknown as AgentChanges, expected,
    )).rejects.toThrow(/Unrecognized key/)
  })

  it('duplicates the entire owned agent with a new identity, timestamp and safe permissions', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'source',
      createdAt: '2025-01-01T00:00:00.000Z',
      abilities: [{ id: 'ability-one', name: 'Habilidade', description: 'Detalhe' }],
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    const copy = await createService().duplicate(source.id)
    expect(copy.id).not.toBe(source.id)
    expect(copy.createdAt).not.toBe(source.createdAt)
    expect(copy.name).toBe('Maya Rocha (Cópia)')
    expect(copy.ownerId).toBe('authenticated-owner')
    expect(copy.permissions).toEqual({ private: true, canDMEdit: false, canAnyoneEdit: false })
    expect(copy.skills).not.toBe(source.skills)
    expect(copy.abilities).toEqual(source.abilities)
    expect(copy.abilities).not.toBe(source.abilities)
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(copy)
  })

  it('deletes only an owned agent through the repository', async () => {
    const source = { id: 'owned', ownerId: 'authenticated-owner' } as Agent
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    await expect(createService().delete(source.id)).resolves.toBeUndefined()
    expect(mocks.repositoryDelete).toHaveBeenCalledWith('owned', 'authenticated-owner')
  })

  it('creates a portraitless copy first, then attaches an independent portrait object', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'source',
      portraitPath: 'portraits/authenticated-owner/source/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.repositoryUpdate.mockImplementation(async (_id, _owner, changes, expected) => ({ ...expected, ...changes }))
    const copy = await createService().duplicate(source.id)
    expect(mocks.portraitCopy).toHaveBeenCalledWith(source.portraitPath, source.ownerId, source.id, copy.id)
    expect(copy.portraitPath).toBe('portraits/authenticated-owner/agent-from-service/portrait-copy.webp')
    expect(copy.portraitPath).not.toBe(source.portraitPath)
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(expect.objectContaining({ id: copy.id, portraitPath: null }))
    expect(mocks.repositoryUpdate).toHaveBeenCalledWith(copy.id, source.ownerId, {
      portraitPath: copy.portraitPath,
    }, expect.objectContaining({ id: copy.id, portraitPath: null }))
  })

  it('removes a portraitless duplicate when copying its storage object fails', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'source', portraitPath: 'portraits/authenticated-owner/source/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.portraitCopy.mockRejectedValueOnce(new Error('storage/unavailable'))
    await expect(createService().duplicate(source.id)).rejects.toThrow('storage/unavailable')
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(expect.objectContaining({ portraitPath: null }))
    expect(mocks.repositoryDelete).toHaveBeenCalledWith('agent-from-service', source.ownerId)
  })

  it('duplicates without a portrait and never accesses Storage when portraits are disabled', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'source', portraitPath: 'portraits/authenticated-owner/source/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)

    const copy = await createService('authenticated-owner', undefined, false).duplicate(source.id)

    expect(copy.portraitPath).toBeNull()
    expect(mocks.repositoryCreate).toHaveBeenCalledWith(expect.objectContaining({ portraitPath: null }))
    expect(mocks.portraitCopy).not.toHaveBeenCalled()
  })

  it('does not read, clean or block deletion on Storage while portraits are disabled', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'source',
      portraitPath: 'portraits/authenticated-owner/source/portrait-old.webp',
      portraitCleanupPath: 'portraits/authenticated-owner/source/portrait-pending.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)

    await expect(createService('authenticated-owner', undefined, false).delete(source.id)).resolves.toBeUndefined()

    expect(mocks.repositoryDelete).toHaveBeenCalledWith(source.id, source.ownerId)
    expect(mocks.portraitRemove).not.toHaveBeenCalled()
  })

  it('refuses direct portrait mutations while the feature is disabled', async () => {
    await expect(createService('authenticated-owner', undefined, false).setPortrait('agent-1', new Blob(['image'])))
      .rejects.toThrow('funcionalidade de portraits está desativada')
    await expect(createService('authenticated-owner', undefined, false).removePortrait('agent-1'))
      .rejects.toThrow('funcionalidade de portraits está desativada')
    expect(mocks.portraitUpload).not.toHaveBeenCalled()
    expect(mocks.portraitRemove).not.toHaveBeenCalled()
  })

  it('keeps the old portrait reference when uploading the replacement fails', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'agent-1', portraitPath: 'portraits/authenticated-owner/agent-1/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    const failure = new Error('unavailable')
    mocks.portraitUpload.mockRejectedValueOnce(failure)
    await expect(createService().setPortrait(source.id, new Blob(['portrait'], { type: 'image/webp' }))).rejects.toBe(failure)
    expect(mocks.repositoryUpdate).not.toHaveBeenCalled()
    expect(mocks.portraitRemove).not.toHaveBeenCalled()
  })

  it('persists the new portrait before retryable cleanup of the previous file', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'agent-1', portraitPath: 'portraits/authenticated-owner/agent-1/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.portraitUpload.mockResolvedValueOnce('portraits/authenticated-owner/agent-1/portrait-new.webp')
    mocks.repositoryUpdate.mockImplementation(async (_id, _owner, changes, expected) => ({ ...expected, ...changes }))
    const updated = await createService().setPortrait(source.id, new Blob(['portrait'], { type: 'image/webp' }))
    expect(updated.portraitPath).toBe('portraits/authenticated-owner/agent-1/portrait-new.webp')
    expect(mocks.repositoryUpdate).toHaveBeenNthCalledWith(1, source.id, source.ownerId, {
      portraitPath: 'portraits/authenticated-owner/agent-1/portrait-new.webp',
      portraitCleanupPath: source.portraitPath,
    }, source)
    expect(mocks.portraitRemove).toHaveBeenCalledWith(source.portraitPath, source.ownerId, source.id)
    expect(mocks.repositoryUpdate).toHaveBeenNthCalledWith(2, source.id, source.ownerId, { portraitCleanupPath: null }, expect.objectContaining({
      portraitPath: 'portraits/authenticated-owner/agent-1/portrait-new.webp',
    }))
  })

  it('removes the reference before storage cleanup and leaves a retry marker on cleanup failure', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'agent-1', portraitPath: 'portraits/authenticated-owner/agent-1/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.repositoryUpdate.mockImplementation(async (_id, _owner, changes, expected) => ({ ...expected, ...changes }))
    mocks.portraitRemove.mockRejectedValueOnce(new Error('offline'))
    const updated = await createService().removePortrait(source.id)
    expect(updated.portraitPath).toBeNull()
    expect(updated.portraitCleanupPath).toBe(source.portraitPath)
    expect(mocks.repositoryUpdate).toHaveBeenCalledWith(source.id, source.ownerId, {
      portraitPath: null,
      portraitCleanupPath: source.portraitPath,
    }, source)
  })

  it('cleans only the agent portrait before deleting that agent document', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'agent-1', portraitPath: 'portraits/authenticated-owner/agent-1/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.repositoryUpdate.mockImplementation(async (_id, _owner, changes, expected) => ({ ...expected, ...changes }))
    await createService().delete(source.id)
    expect(mocks.portraitRemove).toHaveBeenCalledWith(source.portraitPath, source.ownerId, source.id)
    expect(mocks.repositoryDelete).toHaveBeenCalledWith(source.id, source.ownerId)
  })

  it('keeps the agent document when its portrait could not be cleaned up', async () => {
    const source = {
      ...createAgent({ ...request, ownerId: 'authenticated-owner' }),
      id: 'agent-1', portraitPath: 'portraits/authenticated-owner/agent-1/portrait-old.webp',
    }
    mocks.repositoryGetById.mockResolvedValueOnce(source)
    mocks.repositoryUpdate.mockImplementation(async (_id, _owner, changes, expected) => ({ ...expected, ...changes }))
    mocks.portraitRemove.mockRejectedValueOnce(new Error('offline'))
    await expect(createService().delete(source.id)).rejects.toThrow('offline')
    expect(mocks.repositoryDelete).not.toHaveBeenCalled()
  })

  it('propagates persistence failures', async () => {
    const failure = new Error('unavailable')
    mocks.repositoryCreate.mockRejectedValueOnce(failure)

    await expect(createService().create(request)).rejects.toBe(failure)
  })

  it('provides distinct messages for authentication, permission, and network failures', () => {
    expect(getAgentCreationErrorMessage(new UnauthenticatedAgentError())).toContain('Entre novamente')
    expect(getAgentCreationErrorMessage({ code: 'permission-denied' })).toContain('permissão')
    expect(getAgentCreationErrorMessage({ code: 'unavailable' })).toContain('conexão')
    expect(getAgentUpdateErrorMessage({ code: 'permission-denied' })).toContain('permissão')
    expect(getAgentUpdateErrorMessage({ code: 'unavailable' })).toContain('alterações continuam')
  })
})
