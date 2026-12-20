import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore'

import { db } from '@/infrastructure/firebase/client'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from '@/shared/utils/diagnostics'
import type { DiagnosticContext } from '@/shared/utils/diagnostics'

import { AgentSchema } from '../domain/agent.schema'
import type { Agent, AgentChanges } from '../domain/agent.types'
import type { AgentRepository } from './agent.repository'
import { AgentConflictError, AgentDocumentError, AgentNotFoundError } from './agent.repository.errors'
import { deserializeAgent, serializeAgent, serializeAgentChanges } from './agent.firestore-mapping'

export { AgentConflictError, AgentDocumentError, AgentNotFoundError } from './agent.repository.errors'
export { deserializeAgent, serializeAgent } from './agent.firestore-mapping'

function valuesEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right)
      && left.length === right.length
      && left.every((value, index) => valuesEqual(value, right[index]))
  }
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) {
    return false
  }

  const leftEntries = Object.entries(left).sort(([a], [b]) => a.localeCompare(b))
  const rightEntries = Object.entries(right).sort(([a], [b]) => a.localeCompare(b))
  return leftEntries.length === rightEntries.length
    && leftEntries.every(([key, value], index) =>
      key === rightEntries[index]?.[0] && valuesEqual(value, rightEntries[index]?.[1]),
    )
}

const charactersCollection = collection(db, 'characters')

export class FirestoreAgentRepository implements AgentRepository {
  async create(agent: Agent): Promise<void> {
    const data = serializeAgent(agent)
    await setDoc(doc(db, 'characters', agent.id), data)
  }

  async delete(characterId: string, ownerId: string): Promise<void> {
    const reference = doc(db, 'characters', characterId)
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(reference)
      if (!snapshot.exists()) throw new AgentNotFoundError()
      const agent = deserializeAgent(snapshot.id, snapshot.data())
      if (agent.ownerId !== ownerId || agent.id !== characterId) {
        throw new AgentDocumentError('A ficha não pertence a este usuário.')
      }
      transaction.delete(reference)
    })
  }

  async getById(characterId: string): Promise<Agent | null> {
    const snapshot = await getDoc(doc(db, 'characters', characterId))
    return snapshot.exists() ? deserializeAgent(snapshot.id, snapshot.data()) : null
  }

  async listByOwner(ownerId: string, diagnostic?: DiagnosticContext): Promise<Agent[]> {
    const executionId = diagnostic?.executionId ?? createDiagnosticId('agent-repository-list')
    const uidPresent = ownerId.length > 0
    const startedAt = diagnosticNow()
    let phase = 'build-query'
    let getDocsStartedAt = startedAt
    diagnostic?.setPendingStage?.('firestore.repository.build-query')
    logDiagnostic('agent.repository.list.start', executionId, {
      uidPresent,
      collection: 'characters',
      filter: 'ownerId == authenticated UID',
      orderBy: 'createdAt asc',
    })

    try {
      const agentsQuery = query(
        charactersCollection,
        where('ownerId', '==', ownerId),
        orderBy('createdAt', 'asc'),
      )
      phase = 'getDocs'
      diagnostic?.setPendingStage?.('firestore.getDocs')
      logDiagnostic('agent.repository.getDocs.start', executionId, { uidPresent })
      getDocsStartedAt = diagnosticNow()
      const snapshot = await getDocs(agentsQuery)
      logDiagnostic('agent.repository.getDocs.end', executionId, {
        uidPresent,
        durationMs: Math.round(diagnosticNow() - getDocsStartedAt),
        outcome: 'success',
        resultCount: snapshot.size ?? snapshot.docs.length,
      })

      phase = 'deserialize-documents'
      diagnostic?.setPendingStage?.('firestore.deserialize-documents')
      const agents = snapshot.docs.map((document) => deserializeAgent(document.id, document.data()))
      logDiagnostic('agent.repository.list.end', executionId, {
        uidPresent,
        durationMs: Math.round(diagnosticNow() - startedAt),
        outcome: 'success',
        resultCount: agents.length,
      })
      diagnostic?.setPendingStage?.('complete')
      return agents
    } catch (error) {
      if (phase === 'getDocs') {
        logDiagnostic('agent.repository.getDocs.catch', executionId, {
          uidPresent,
          durationMs: Math.round(diagnosticNow() - getDocsStartedAt),
          ...getSafeErrorDetails(error),
        }, 'error')
      }
      logDiagnostic('agent.repository.list.catch', executionId, {
        uidPresent,
        durationMs: Math.round(diagnosticNow() - startedAt),
        phase,
        errorKind: phase === 'deserialize-documents' ? 'document-validation' : 'firestore',
        ...getSafeErrorDetails(error),
        ...(error instanceof AgentDocumentError && error.validationIssues
          ? {
              validationIssueCount: error.validationIssues.length,
              validationIssuePaths: error.validationIssues.map((issue) => issue.path),
            }
          : {}),
      }, 'error')
      throw error
    }
  }

  async update(
    characterId: string,
    ownerId: string,
    changes: AgentChanges,
    expected: Agent,
  ): Promise<Agent> {
    const reference = doc(db, 'characters', characterId)
    const domainPatch = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as AgentChanges
    const firestorePatch = serializeAgentChanges(domainPatch)
    const changedFields = Object.keys(domainPatch) as (keyof AgentChanges)[]

    return runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(reference)
      if (!snapshot.exists()) throw new AgentNotFoundError()

      const current = deserializeAgent(snapshot.id, snapshot.data())
      if (current.ownerId !== ownerId || current.id !== characterId) {
        throw new AgentDocumentError('A ficha não pertence a este usuário.')
      }
      if (changedFields.some((field) => !valuesEqual(current[field], expected[field]))) {
        throw new AgentConflictError()
      }

      const updated = AgentSchema.parse({ ...current, ...domainPatch })
      if (changedFields.length > 0) transaction.update(reference, firestorePatch)
      return updated
    })
  }
}
