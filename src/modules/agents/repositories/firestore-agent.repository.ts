import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  where,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { auth, firebaseApp } from '@/infrastructure/firebase/client'

import { db } from '@/infrastructure/firebase/client'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from '@/shared/utils/diagnostics'
import type { DiagnosticContext } from '@/shared/utils/diagnostics'

import { AgentSchema } from '../domain/agent.schema'
import type { Agent, AgentChanges } from '../domain/agent.types'
import type { AgentRepository } from './agent.repository'
import { AgentConflictError, AgentDocumentError, AgentNotFoundError } from './agent.repository.errors'
import { serializeAgentChanges } from './agent.firestore-mapping'
import { writeAgentSkillSetsV2 } from './agent.skill-sets.firestore'
import { agentSharingService } from '../services/agent-sharing.service'
import type { AgentSharingService } from '../services/agent-sharing.service'
import {
  deserializeAgentV2,
  serializeAgentSkillSets,
  serializeAgentV2Parent,
  SKILL_SET_IDS,
} from './agent.skill-sets'

export { AgentConflictError, AgentDocumentError, AgentNotFoundError } from './agent.repository.errors'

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

async function readSkillSetValues(firestore: Firestore, characterId: string): Promise<Record<string, unknown>> {
  const snapshots = await Promise.all(SKILL_SET_IDS.map((groupId) =>
    getDoc(doc(firestore, 'characters', characterId, 'skillSets', groupId)),
  ))
  return Object.fromEntries(SKILL_SET_IDS.map((groupId, index) => [
    groupId,
    snapshots[index]?.exists() ? snapshots[index].data() : undefined,
  ]))
}

export class FirestoreAgentRepository implements AgentRepository {
  lastShareSyncError: unknown = null
  constructor(
    private readonly firestore: Firestore = db,
    private readonly sharingService: AgentSharingService = agentSharingService,
  ) {}

  async create(agent: Agent): Promise<void> {
    const executionId = createDiagnosticId('agent-create')
    const startedAt = diagnosticNow()
    const user = auth.currentUser
    let phase = 'serialize'
    try {
      const data = serializeAgentV2Parent(agent)
      logDiagnostic('agent.repository.create.start', executionId, {
        operation: 'writeBatch-v2',
        projectId: firebaseApp.options.projectId ?? 'unknown',
        uidPresent: Boolean(user?.uid),
        ownerMatchesAuth: Boolean(user?.uid && user.uid === agent.ownerId),
        documentIdPresent: Boolean(agent.id),
        fieldCount: Object.keys(data).length,
        skillCount: agent.skills.length,
      })
      phase = 'writeBatch-v2'
      await writeAgentSkillSetsV2(this.firestore, agent)
      logDiagnostic('agent.repository.create.end', executionId, {
        operation: 'writeBatch-v2',
        projectId: firebaseApp.options.projectId ?? 'unknown',
        uidPresent: Boolean(user?.uid),
        durationMs: Math.round(diagnosticNow() - startedAt),
        outcome: 'success',
      })
    } catch (error) {
      logDiagnostic('agent.repository.create.catch', executionId, {
        operation: phase,
        projectId: firebaseApp.options.projectId ?? 'unknown',
        uidPresent: Boolean(auth.currentUser?.uid),
        ownerMatchesAuth: Boolean(auth.currentUser?.uid && auth.currentUser.uid === agent.ownerId),
        durationMs: Math.round(diagnosticNow() - startedAt),
        ...getSafeErrorDetails(error),
      }, 'error')
      console.error('[CRIS_DIAG] agent.repository.create.original-error', { executionId, error })
      throw error
    }
  }

  async delete(characterId: string, ownerId: string): Promise<void> {
    const reference = doc(this.firestore, 'characters', characterId)
    await runTransaction(this.firestore, async (transaction) => {
      const snapshot = await transaction.get(reference)
      if (!snapshot.exists()) throw new AgentNotFoundError()
      const stored = snapshot.data()
      const groupSnapshots = await Promise.all(SKILL_SET_IDS.map((groupId) => transaction.get(
        doc(this.firestore, 'characters', characterId, 'skillSets', groupId),
      )))
      const shareIndexRef = doc(this.firestore, 'characterShares', characterId)
      const shareIndex = await transaction.get(shareIndexRef)
      let shareRef: ReturnType<typeof doc> | null = null
      if (shareIndex.exists()) {
        if (shareIndex.data().ownerId !== ownerId) throw new AgentDocumentError('O compartilhamento não pertence a este usuário.')
        const candidateShareRef = doc(this.firestore, 'sharedCharacters', shareIndex.data().token as string)
        if ((await transaction.get(candidateShareRef)).exists()) shareRef = candidateShareRef
      }
      const agent = deserializeAgentV2(characterId, stored, Object.fromEntries(SKILL_SET_IDS.map((groupId, index) => [
        groupId,
        groupSnapshots[index]?.exists() ? groupSnapshots[index].data() : undefined,
      ])))
      if (agent.ownerId !== ownerId || agent.id !== characterId) {
        throw new AgentDocumentError('A ficha não pertence a este usuário.')
      }
      for (let index = 0; index < SKILL_SET_IDS.length; index += 1) {
        const skillSet = groupSnapshots[index]
        if (!skillSet?.exists()) throw new AgentDocumentError(`Grupo de perícias ausente: ${SKILL_SET_IDS[index]}.`)
        transaction.delete(skillSet.ref)
      }
      if (shareRef) transaction.delete(shareRef)
      if (shareIndex.exists()) transaction.delete(shareIndexRef)
      transaction.delete(reference)
    })
  }

  async getById(characterId: string): Promise<Agent | null> {
    const snapshot = await getDoc(doc(this.firestore, 'characters', characterId))
    return snapshot.exists()
      ? deserializeAgentV2(snapshot.id, snapshot.data(), await readSkillSetValues(this.firestore, snapshot.id))
      : null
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
        collection(this.firestore, 'characters'),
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
      const agents = await Promise.all(snapshot.docs.map((document) =>
        readSkillSetValues(this.firestore, document.id).then((groups) =>
          deserializeAgentV2(document.id, document.data(), groups),
        ),
      ))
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
    const reference = doc(this.firestore, 'characters', characterId)
    const domainPatch = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as AgentChanges
    const firestorePatch = serializeAgentChanges(domainPatch)
    const changedFields = Object.keys(domainPatch) as (keyof AgentChanges)[]

    const updated = await runTransaction(this.firestore, async (transaction) => {
      const snapshot = await transaction.get(reference)
      if (!snapshot.exists()) throw new AgentNotFoundError()

      const stored = snapshot.data()
      const groupSnapshots = await Promise.all(SKILL_SET_IDS.map((groupId) => transaction.get(
        doc(this.firestore, 'characters', characterId, 'skillSets', groupId),
      )))
      const current = deserializeAgentV2(characterId, stored, Object.fromEntries(SKILL_SET_IDS.map((groupId, index) => [
        groupId,
        groupSnapshots[index]?.exists() ? groupSnapshots[index].data() : undefined,
      ])))
      if (current.ownerId !== ownerId || current.id !== characterId) {
        throw new AgentDocumentError('A ficha não pertence a este usuário.')
      }
      if (changedFields.some((field) => !valuesEqual(current[field], expected[field]))) {
        throw new AgentConflictError()
      }

      const updated = AgentSchema.parse({ ...current, ...domainPatch })
      if (Object.keys(firestorePatch).length > 0) transaction.update(reference, firestorePatch)
      if (changedFields.includes('skills')) {
        const groups = serializeAgentSkillSets(updated)
        for (let index = 0; index < SKILL_SET_IDS.length; index += 1) {
          const groupId = SKILL_SET_IDS[index]!
          const previous = groupSnapshots[index]
          if (!previous?.exists()) throw new AgentDocumentError(`Grupo de perícias ausente: ${groupId}.`)
          if (!valuesEqual(previous.data(), groups[groupId])) transaction.set(previous.ref, groups[groupId])
        }
      }
      return updated
    })
    try {
      await this.sharingService.sync(updated)
      this.lastShareSyncError = null
    } catch (error) {
      this.lastShareSyncError = error
    }
    return updated
  }
}
