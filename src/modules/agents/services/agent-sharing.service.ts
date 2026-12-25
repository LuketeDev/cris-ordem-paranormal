import {
  collection, doc, getDoc, runTransaction, serverTimestamp,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { db } from '@/infrastructure/firebase/client'
import { auth } from '@/infrastructure/firebase/client'
import { toRaw } from 'vue'
import { AgentSchema } from '../domain/agent.schema'
import type { Agent } from '../domain/agent.types'
import { deserializeAgentV2, SKILL_SET_IDS } from '../repositories/agent.skill-sets'

export interface SharedCharacter {
  ownerId: string
  characterId: string
  characterData: Agent
  createdAt?: unknown
  updatedAt?: unknown
}

function token(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function safeSnapshot(agent: Agent): Agent {
  const { portraitPath: _portraitPath, portraitCleanupPath: _portraitCleanupPath, ...publicData } = structuredClone(toRaw(agent))
  return AgentSchema.parse(publicData)
}

export class AgentSharingService {
  constructor(
    private readonly firestore: Firestore = db,
    private readonly getAuthenticatedUserId: () => string | null = () => auth.currentUser?.uid ?? null,
    private readonly getOrigin: () => string = () => globalThis.location?.origin ?? '',
  ) {}

  async getForOwner(agent: Agent): Promise<{ token: string; url: string } | null> {
    const uid = this.getAuthenticatedUserId()
    if (!uid || agent.ownerId !== uid) throw new Error('Apenas o proprietário pode gerenciar o compartilhamento.')
    const index = await getDoc(doc(this.firestore, 'characterShares', agent.id))
    if (!index.exists()) return null
    return { token: index.data().token as string, url: `${this.getOrigin()}/share/${index.data().token as string}` }
  }

  async create(agent: Agent): Promise<{ token: string; url: string }> {
    const uid = this.getAuthenticatedUserId()
    if (!uid || agent.ownerId !== uid) throw new Error('Apenas o proprietário pode compartilhar esta ficha.')
    if (agent.permissions.private) throw new Error('Torne a ficha pública antes de compartilhar.')
    const shareToken = token()
    const shareRef = doc(this.firestore, 'sharedCharacters', shareToken)
    const indexRef = doc(this.firestore, 'characterShares', agent.id)
    await runTransaction(this.firestore, async (transaction) => {
      const [source, existing] = await Promise.all([transaction.get(doc(this.firestore, 'characters', agent.id)), transaction.get(indexRef)])
      if (!source.exists() || source.data().ownerId !== uid) throw new Error('A ficha não está disponível.')
      if ((source.data().permissions as { private?: boolean } | undefined)?.private) throw new Error('Esta ficha é privada.')
      if (existing.exists()) throw new Error('Esta ficha já possui um link ativo.')
      transaction.set(shareRef, { ownerId: uid, characterId: agent.id, characterData: safeSnapshot(agent), createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      transaction.set(indexRef, { ownerId: uid, token: shareToken, characterId: agent.id })
    })
    return { token: shareToken, url: `${this.getOrigin()}/share/${shareToken}` }
  }

  async revoke(agent: Agent): Promise<void> {
    const uid = this.getAuthenticatedUserId()
    if (!uid || agent.ownerId !== uid) throw new Error('Apenas o proprietário pode revogar este link.')
    const indexRef = doc(this.firestore, 'characterShares', agent.id)
    await runTransaction(this.firestore, async (transaction) => {
      const index = await transaction.get(indexRef)
      if (!index.exists()) return
      if (index.data().ownerId !== uid) throw new Error('Apenas o proprietário pode revogar este link.')
      transaction.delete(doc(this.firestore, 'sharedCharacters', index.data().token as string))
      transaction.delete(indexRef)
    })
  }

  async sync(agent: Agent): Promise<void> {
    const indexRef = doc(this.firestore, 'characterShares', agent.id)
    try {
      await runTransaction(this.firestore, async (transaction) => {
      const index = await transaction.get(indexRef)
      if (!index.exists()) return
      if (index.data().ownerId !== agent.ownerId) throw new Error('Índice de compartilhamento inválido.')
      const shareRef = doc(this.firestore, 'sharedCharacters', index.data().token as string)
      const share = await transaction.get(shareRef)
      if (!share.exists()) throw new Error('O compartilhamento ativo está indisponível.')
      const source = await transaction.get(doc(this.firestore, 'characters', agent.id))
      if (!source.exists() || source.data().ownerId !== agent.ownerId) throw new Error('A ficha não está disponível.')
      const skillSets = await Promise.all(SKILL_SET_IDS.map((id) => transaction.get(doc(this.firestore, 'characters', agent.id, 'skillSets', id))))
      if ((source.data().permissions as { private?: boolean } | undefined)?.private) {
        transaction.delete(shareRef)
        transaction.delete(indexRef)
        return
      }
      const latest = deserializeAgentV2(agent.id, source.data(), Object.fromEntries(SKILL_SET_IDS.map((id, index) => [id, skillSets[index]?.data()])))
        transaction.update(shareRef, { characterData: safeSnapshot(latest), updatedAt: serverTimestamp() })
      })
    } catch (error) {
      const index = await getDoc(indexRef)
      if (!index.exists()) return
      throw error
    }
  }

  async get(tokenValue: string): Promise<Agent | null> {
    if (!this.getAuthenticatedUserId()) throw new Error('Entre na sua conta para visualizar esta ficha.')
    const snapshot = await getDoc(doc(collection(this.firestore, 'sharedCharacters'), tokenValue))
    if (!snapshot.exists()) return null
    const data = snapshot.data() as SharedCharacter
    if (data.characterData.permissions.private) return null
    return AgentSchema.parse(data.characterData)
  }

  async retrySync(agent: Agent): Promise<void> {
    await this.sync(agent)
  }
}

export const agentSharingService = new AgentSharingService()
