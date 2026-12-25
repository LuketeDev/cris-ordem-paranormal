import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createAgent } from '../src/modules/agents/domain/agent.factory'
import { serializeAgentSkillSets, serializeAgentV2Parent, SKILL_SET_IDS } from '../src/modules/agents/repositories/agent.skill-sets'
import { FirestoreAgentRepository } from '../src/modules/agents/repositories/firestore-agent.repository'
import { AgentSharingService } from '../src/modules/agents/services/agent-sharing.service'

vi.mock('@/infrastructure/firebase/client', () => ({ db: undefined, auth: { currentUser: null }, firebaseApp: { options: { projectId: 'demo-cris' } } }))

const projectId = 'demo-cris'
const ownerId = 'share-owner'
const outsiderId = 'share-outsider'
const shareToken = 'a'.repeat(64)
let environment: RulesTestEnvironment

function agentFixture(privateSheet = false) {
  return { ...createAgent({ name: 'Ficha compartilhada', playerName: 'Jogador', ownerId, origin: 'academico', characterClass: 'specialist' }), id: 'shared-character', permissions: { private: privateSheet, canDMEdit: true, canAnyoneEdit: false } }
}

async function seed(privateSheet = false, withShare = !privateSheet, suppliedAgent?: ReturnType<typeof agentFixture>) {
  const agent = suppliedAgent ?? agentFixture(privateSheet)
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'characters', agent.id), serializeAgentV2Parent(agent))
    const sets = serializeAgentSkillSets(agent)
    for (const id of SKILL_SET_IDS) await setDoc(doc(db, 'characters', agent.id, 'skillSets', id), sets[id])
    if (withShare) {
      await setDoc(doc(db, 'sharedCharacters', shareToken), { ownerId, characterId: agent.id, characterData: agent, createdAt: new Date(), updatedAt: new Date() })
      await setDoc(doc(db, 'characterShares', agent.id), { ownerId, characterId: agent.id, token: shareToken })
    }
  })
  await environment.withSecurityRulesDisabled(async (context) => {
    expect((await getDoc(doc(context.firestore(), 'sharedCharacters', shareToken))).exists()).toBe(withShare)
  })
  return agent
}

beforeAll(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Testes só podem executar no Emulator Suite local com demo-cris.')
  environment = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8') } })
})
afterEach(async () => environment.clearFirestore())
afterAll(async () => environment?.cleanup())

describe('regras de compartilhamento', () => {
  it('permite leitura autenticada por token e nega leitura anônima e listagem', async () => {
    await seed()
    const visitor = environment.authenticatedContext(outsiderId).firestore()
    await assertSucceeds(getDoc(doc(visitor, 'sharedCharacters', shareToken)))
    await assertFails(getDocs(collection(visitor, 'sharedCharacters')))
    await assertFails(getDoc(doc(environment.unauthenticatedContext().firestore(), 'sharedCharacters', shareToken)))
  })

  it('limita criação, atualização e revogação ao proprietário e impede ficha privada', async () => {
    const agent = await seed()
    const owner = environment.authenticatedContext(ownerId).firestore()
    const outsider = environment.authenticatedContext(outsiderId).firestore()
    await assertFails(setDoc(doc(outsider, 'sharedCharacters', 'b'.repeat(64)), { ownerId: outsiderId, characterId: agent.id, characterData: agent, createdAt: new Date(), updatedAt: new Date() }))
    const existing = (await getDoc(doc(outsider, 'sharedCharacters', shareToken))).data()!
    await assertFails(setDoc(doc(outsider, 'sharedCharacters', shareToken), { ...existing, updatedAt: new Date() }))
    await assertFails(deleteDoc(doc(outsider, 'sharedCharacters', shareToken)))
    await assertFails(deleteDoc(doc(outsider, 'characterShares', agent.id)))
    const ownerSnapshot = await getDoc(doc(owner, 'sharedCharacters', shareToken))
    expect(ownerSnapshot.exists()).toBe(true)
    expect(ownerSnapshot.data()?.ownerId).toBe(ownerId)
    await assertSucceeds(deleteDoc(doc(owner, 'sharedCharacters', shareToken)))
    await seed(true)
    await assertFails(setDoc(doc(owner, 'sharedCharacters', 'c'.repeat(64)), { ownerId, characterId: 'shared-character', characterData: agentFixture(true), createdAt: new Date(), updatedAt: new Date() }))
    await assertFails(getDoc(doc(environment.authenticatedContext(outsiderId).firestore(), 'characters', agent.id)))
  })

  it('bloqueia imediatamente o snapshot quando a ficha original se torna privada', async () => {
    const agent = await seed()
    const owner = environment.authenticatedContext(ownerId).firestore()
    const visitor = environment.authenticatedContext(outsiderId).firestore()
    await assertSucceeds(updateDoc(doc(owner, 'characters', agent.id), { permissions: { private: true, canDMEdit: true, canAnyoneEdit: false } }))
    await assertFails(getDoc(doc(visitor, 'sharedCharacters', shareToken)))
    await new AgentSharingService(owner, () => ownerId).sync(agent)
    await environment.withSecurityRulesDisabled(async (context) => {
      expect((await getDoc(doc(context.firestore(), 'sharedCharacters', shareToken))).exists()).toBe(false)
      expect((await getDoc(doc(context.firestore(), 'characterShares', agent.id))).exists()).toBe(false)
    })
  })

  it('exclui ficha, perícias e documentos de compartilhamento na mesma operação', async () => {
    const agent = await seed()
    const owner = environment.authenticatedContext(ownerId).firestore()
    await assertSucceeds(new FirestoreAgentRepository(owner).delete(agent.id, ownerId))
    await environment.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore()
      expect((await getDoc(doc(db, 'characters', agent.id))).exists()).toBe(false)
      expect((await getDoc(doc(db, 'sharedCharacters', shareToken))).exists()).toBe(false)
      expect((await getDoc(doc(db, 'characterShares', agent.id))).exists()).toBe(false)
      for (const id of SKILL_SET_IDS) expect((await getDoc(doc(db, 'characters', agent.id, 'skillSets', id))).exists()).toBe(false)
    })
  })

  it('cria um token seguro, permite leitura autenticada e sincroniza o snapshot mais recente', async () => {
    const agent = await seed(false, false)
    const owner = environment.authenticatedContext(ownerId).firestore()
    const visitor = environment.authenticatedContext(outsiderId).firestore()
    const sharing = new AgentSharingService(owner, () => ownerId, () => 'http://localhost:5173')
    const link = await sharing.create(agent)
    expect(link.token).toMatch(/^[a-f0-9]{64}$/)
    expect(link.url).toBe(`http://localhost:5173/share/${link.token}`)
    await expect(sharing.create(agent)).rejects.toThrow('já possui um link ativo')

    const visitorSharing = new AgentSharingService(visitor, () => outsiderId, () => 'http://localhost:5173')
    await expect(visitorSharing.get(link.token)).resolves.toMatchObject({ id: agent.id, name: agent.name })
    await expect(visitorSharing.create(agent)).rejects.toThrow('proprietário')

    await assertSucceeds(updateDoc(doc(owner, 'characters', agent.id), { name: 'Nome mais recente' }))
    await sharing.sync(agent)
    await expect(visitorSharing.get(link.token)).resolves.toMatchObject({ name: 'Nome mais recente' })
  })

  it('não recria um link revogado quando uma sincronização concorre com a revogação', async () => {
    const agent = await seed(false, false)
    const owner = environment.authenticatedContext(ownerId).firestore()
    const visitor = environment.authenticatedContext(outsiderId).firestore()
    const sharing = new AgentSharingService(owner, () => ownerId)
    const visitorSharing = new AgentSharingService(visitor, () => outsiderId)
    const link = await sharing.create(agent)
    await Promise.all([sharing.sync(agent), sharing.revoke(agent)])
    await assertFails(getDoc(doc(visitor, 'sharedCharacters', link.token)))
    await expect(sharing.getForOwner(agent)).resolves.toBeNull()
    await expect(visitorSharing.get(link.token)).rejects.toThrow()
  })

  it('rejeita snapshot maior que 1 MiB sem deixar link ou índice órfão', async () => {
    const oversized = { ...agentFixture(), description: 'x'.repeat(1_047_000) }
    const agent = await seed(false, false, oversized)
    const owner = environment.authenticatedContext(ownerId).firestore()
    const sharing = new AgentSharingService(owner, () => ownerId)
    await expect(sharing.create(agent)).rejects.toThrow()
    await environment.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore()
      expect((await getDoc(doc(db, 'characters', agent.id))).exists()).toBe(true)
      expect((await getDoc(doc(db, 'characterShares', agent.id))).exists()).toBe(false)
      expect((await getDocs(collection(db, 'sharedCharacters'))).size).toBe(0)
    })
  })

  it('preserva a ficha quando a sincronização excede 1 MiB e permite nova tentativa após a redução', async () => {
    const agent = await seed(false, false)
    const owner = environment.authenticatedContext(ownerId).firestore()
    const visitor = environment.authenticatedContext(outsiderId).firestore()
    const sharing = new AgentSharingService(owner, () => ownerId)
    const link = await sharing.create(agent)
    const repository = new FirestoreAgentRepository(owner, sharing)
    const largeSections = { notes: 'x'.repeat(1_047_000), appearance: '', personality: '', history: '', objective: '' }

    const savedLarge = await repository.update(agent.id, ownerId, { descriptionSections: largeSections }, agent)
    expect(repository.lastShareSyncError).toBeTruthy()
    expect(savedLarge.descriptionSections).toEqual(largeSections)
    expect((await new FirestoreAgentRepository(owner).getById(agent.id))?.descriptionSections).toEqual(largeSections)
    expect((await new AgentSharingService(visitor, () => outsiderId).get(link.token))?.descriptionSections).toBeUndefined()

    const recovered = await repository.update(agent.id, ownerId, {
      descriptionSections: { notes: 'Atualizada', appearance: '', personality: '', history: '', objective: '' },
    }, savedLarge)
    expect(repository.lastShareSyncError).toBeNull()
    await expect(new AgentSharingService(visitor, () => outsiderId).get(link.token))
      .resolves.toMatchObject({ descriptionSections: { notes: 'Atualizada' } })
    expect(recovered.descriptionSections?.notes).toBe('Atualizada')
  })
})
