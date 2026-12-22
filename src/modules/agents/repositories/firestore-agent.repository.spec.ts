import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface TransactionSnapshotDouble {
  exists(): boolean
  id?: string
  data?: () => unknown
}

interface TransactionDouble {
  get(reference: unknown): Promise<TransactionSnapshotDouble>
  update(reference: unknown, data: unknown): void
  delete(reference: unknown): void
}

const mocks = vi.hoisted(() => ({
  collection: vi.fn<(...args: unknown[]) => unknown>(() => ({ kind: 'collection' })),
  doc: vi.fn<(...args: unknown[]) => unknown>(() => ({ kind: 'document' })),
  getDoc: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  getDocs: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  orderBy: vi.fn<(...args: unknown[]) => unknown>(() => ({ kind: 'orderBy' })),
  query: vi.fn<(...args: unknown[]) => unknown>(() => ({ kind: 'query' })),
  batchSet: vi.fn<(...args: unknown[]) => void>(),
  batchCommit: vi.fn<() => Promise<void>>(),
  writeBatch: vi.fn<() => { set: (...args: unknown[]) => void; commit: () => Promise<void> }>(),
  runTransaction: vi.fn<(_db: unknown, operation: (transaction: TransactionDouble) => Promise<unknown>) => Promise<unknown>>(),
  setDoc: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  transaction: {
    get: vi.fn<(reference: unknown) => Promise<TransactionSnapshotDouble>>(),
    update: vi.fn<(reference: unknown, data: unknown) => void>(),
    delete: vi.fn<(reference: unknown) => void>(),
  },
  where: vi.fn<(...args: unknown[]) => unknown>(() => ({ kind: 'where' })),
}))

vi.mock('firebase/firestore', () => mocks)
vi.mock('@/infrastructure/firebase/client', () => ({
  db: { kind: 'db' },
  auth: { currentUser: { uid: 'owner-1' } },
  firebaseApp: { options: { projectId: 'demo-cris' } },
}))

import { createAgent } from '../domain/agent.factory'
import type { Agent } from '../domain/agent.types'
import { serializeAgentChanges } from './agent.firestore-mapping'
import { deserializeAgentV2, serializeAgentSkillSets, serializeAgentV2Parent, SKILL_SET_IDS } from './agent.skill-sets'
import {
  AgentConflictError,
  AgentDocumentError,
  AgentNotFoundError,
  FirestoreAgentRepository,
} from './firestore-agent.repository'

function makeAgent(): Agent {
  return createAgent({
    name: 'Maya Rocha',
    playerName: 'Lia',
    ownerId: 'owner-1',
    origin: 'academico',
    characterClass: 'specialist',
  })
}

function mockV2UpdateReads(agent: Agent, changed?: Partial<Agent>): void {
  const parent = serializeAgentV2Parent({ ...agent, ...changed })
  const groups = serializeAgentSkillSets({ ...agent, ...changed })
  mocks.getDoc.mockResolvedValue({ exists: () => true, data: () => parent })
  mocks.transaction.get
    .mockResolvedValueOnce({ exists: () => true, id: agent.id, data: () => parent })
    .mockResolvedValueOnce({ exists: () => true, data: () => groups.core })
    .mockResolvedValueOnce({ exists: () => true, data: () => groups.knowledge })
    .mockResolvedValueOnce({ exists: () => true, data: () => groups.field })
    .mockResolvedValueOnce({ exists: () => true, data: () => groups.social })
}

describe('FirestoreAgentRepository', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn<() => string>(() => 'agent-1') })
    vi.clearAllMocks()
    mocks.setDoc.mockResolvedValue(undefined)
    mocks.batchCommit.mockResolvedValue(undefined)
    mocks.writeBatch.mockReturnValue({ set: mocks.batchSet, commit: mocks.batchCommit })
    mocks.transaction.get.mockResolvedValue({ exists: () => false })
    mocks.runTransaction.mockImplementation((_db, operation) => operation(mocks.transaction))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('serializes only a domain-schema-valid entity and writes it to the matching document ID', async () => {
    const repository = new FirestoreAgentRepository()
    const agent = makeAgent()

    await repository.create(agent)

    expect(mocks.doc).toHaveBeenCalledWith({ kind: 'db' }, 'characters', agent.id)
    expect(mocks.writeBatch).toHaveBeenCalledWith({ kind: 'db' })
    expect(mocks.batchSet).toHaveBeenCalledTimes(5)
    expect(mocks.batchCommit).toHaveBeenCalledOnce()
    const groups = serializeAgentSkillSets(agent)
    expect(deserializeAgentV2(agent.id, serializeAgentV2Parent(agent), groups)).toEqual(agent)
    expect(serializeAgentV2Parent(agent)).not.toHaveProperty('skills')
    expect(SKILL_SET_IDS).toHaveLength(4)
  })


  it('lists only the owner query in ascending creation order and deserializes documents', async () => {
    const agent = makeAgent()
    const groups = serializeAgentSkillSets(agent)
    mocks.getDocs.mockResolvedValue({ docs: [{ id: agent.id, data: () => serializeAgentV2Parent(agent) }] })
    for (const groupId of SKILL_SET_IDS) {
      mocks.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => groups[groupId] })
    }
    const repository = new FirestoreAgentRepository()

    await expect(repository.listByOwner('owner-1')).resolves.toEqual([agent])
    expect(mocks.getDocs).toHaveBeenCalledTimes(1)
    expect(mocks.where).toHaveBeenCalledWith('ownerId', '==', 'owner-1')
    expect(mocks.orderBy).toHaveBeenCalledWith('createdAt', 'asc')
    expect(mocks.query).toHaveBeenCalledWith(
      { kind: 'collection' },
      { kind: 'where' },
      { kind: 'orderBy' },
    )
  })

  it('returns null for a missing document', async () => {
    mocks.getDoc.mockResolvedValue({ exists: () => false })
    const repository = new FirestoreAgentRepository()

    await expect(repository.getById('missing')).resolves.toBeNull()
  })

  it('updates only changed top-level fields inside a transaction', async () => {
    const agent = makeAgent()
    mockV2UpdateReads(agent)
    const repository = new FirestoreAgentRepository()

    const updated = await repository.update(agent.id, agent.ownerId, { name: 'Maya Nova' }, agent)

    expect(updated.name).toBe('Maya Nova')
    expect(mocks.transaction.update).toHaveBeenCalledWith({ kind: 'document' }, { name: 'Maya Nova' })
  })

  it('deletes an existing document only after verifying the owner in a transaction', async () => {
    const agent = makeAgent()
    mockV2UpdateReads(agent)
    const repository = new FirestoreAgentRepository()
    await expect(repository.delete(agent.id, agent.ownerId)).resolves.toBeUndefined()
    expect(mocks.transaction.delete).toHaveBeenCalledWith({ kind: 'document' })

    mocks.transaction.delete.mockClear()
    mockV2UpdateReads(agent)
    await expect(repository.delete(agent.id, 'other-owner')).rejects.toBeInstanceOf(AgentDocumentError)
    expect(mocks.transaction.delete).not.toHaveBeenCalled()
  })

  it('does not serialize skill changes into the parent document patch', () => {
    const agent = makeAgent()
    const changedSkills = agent.skills.map((skill, index) => index === 0
      ? { ...skill, training: 'trained' as const }
      : skill)
    expect(serializeAgentChanges({ skills: changedSkills })).toEqual({})
  })

  it('rejects stale edits and missing documents without writing', async () => {
    const agent = makeAgent()
    const repository = new FirestoreAgentRepository()
    mockV2UpdateReads(agent, { name: 'Changed elsewhere' })
    await expect(repository.update(agent.id, agent.ownerId, { name: 'Local edit' }, agent))
      .rejects.toBeInstanceOf(AgentConflictError)
    expect(mocks.transaction.update).not.toHaveBeenCalled()

    mocks.getDoc.mockResolvedValueOnce({ exists: () => false })
    await expect(repository.update(agent.id, agent.ownerId, { name: 'Local edit' }, agent))
      .rejects.toBeInstanceOf(AgentNotFoundError)
  })

  it('rejects malformed v2 documents and mismatched document IDs', () => {
    const agent = makeAgent()
    const parent = serializeAgentV2Parent(agent)
    const groups = serializeAgentSkillSets(agent)

    expect(() => deserializeAgentV2(agent.id, { ...parent, nex: 'bad' }, groups)).toThrow(AgentDocumentError)
    let validationError: unknown
    try { deserializeAgentV2(agent.id, { ...parent, nex: 'bad' }, groups) } catch (error) { validationError = error }
    expect(validationError).toBeInstanceOf(AgentDocumentError)
    expect((validationError as AgentDocumentError).message).toContain('nex')
    expect(() => deserializeAgentV2(agent.id, { ...parent, extraField: true }, groups)).toThrow(AgentDocumentError)
    expect(() => deserializeAgentV2('different-id', parent, groups)).toThrow(AgentDocumentError)
    expect(() => deserializeAgentV2(agent.id, null, groups)).toThrow(AgentDocumentError)
  })

  it('rejects an invalid query document instead of returning a partial or empty list', async () => {
    const agent = makeAgent()
    mocks.getDocs.mockResolvedValue({
      size: 1,
      docs: [{ id: agent.id, data: () => ({ ...serializeAgentV2Parent(agent), nex: 'invalid' }) }],
    })
    const groups = serializeAgentSkillSets(agent)
    mocks.getDoc.mockResolvedValue({ exists: () => true, data: () => groups.core })
    const repository = new FirestoreAgentRepository()

    await expect(repository.listByOwner('owner-1')).rejects.toBeInstanceOf(AgentDocumentError)
  })

  it('propagates permission and network errors instead of returning incomplete data', async () => {
    const repository = new FirestoreAgentRepository()
    const failure = Object.assign(new Error('permission-denied'), { code: 'permission-denied' })
    mocks.getDocs.mockRejectedValue(failure)

    await expect(repository.listByOwner('owner-1')).rejects.toBe(failure)

    const indexFailure = Object.assign(new Error('index missing'), { code: 'failed-precondition' })
    mocks.getDocs.mockRejectedValue(indexFailure)
    await expect(repository.listByOwner('owner-1')).rejects.toBe(indexFailure)

    const networkFailure = Object.assign(new Error('offline'), { code: 'unavailable' })
    mocks.getDoc.mockRejectedValue(networkFailure)
    await expect(repository.getById('agent-1')).rejects.toBe(networkFailure)
  })
})
