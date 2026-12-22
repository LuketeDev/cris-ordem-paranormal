import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, setDoc, writeBatch } from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createAgent, createAgentFromFunctionalData } from '../src/modules/agents/domain/agent.factory'
import { parseAgentImportJson, serializeAgentForExport } from '../src/modules/agents/domain/agent-json'
import { FirestoreAgentRepository } from '../src/modules/agents/repositories/firestore-agent.repository'
import { serializeAgentSkillSets, serializeAgentV2Parent, SKILL_SET_IDS } from '../src/modules/agents/repositories/agent.skill-sets'

vi.mock('@/infrastructure/firebase/client', () => ({ db: undefined, auth: { currentUser: null }, firebaseApp: { options: { projectId: 'demo-cris' } } }))

const projectId = 'demo-cris'
const ownerId = 'skill-set-owner'
const otherUserId = 'skill-set-other'
let environment: RulesTestEnvironment

function fixture(id = 'skill-set-character') {
  return { ...createAgent({ name: 'Agente com grupos', playerName: 'Pessoa jogadora', ownerId, origin: 'academico', characterClass: 'specialist' }), id }
}

function refs(db: ReturnType<RulesTestEnvironment['authenticatedContext']>['firestore'], id: string) {
  return {
    parent: doc(db, 'characters', id),
    groups: Object.fromEntries(SKILL_SET_IDS.map((groupId) => [groupId, doc(db, 'characters', id, 'skillSets', groupId)])) as Record<(typeof SKILL_SET_IDS)[number], ReturnType<typeof doc>>,
  }
}

async function seed(agent = fixture()) {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    const references = refs(db, agent.id)
    const groups = serializeAgentSkillSets(agent)
    await setDoc(references.parent, serializeAgentV2Parent(agent))
    for (const groupId of SKILL_SET_IDS) await setDoc(references.groups[groupId], groups[groupId])
  })
  return agent
}

async function createBatch(db: ReturnType<RulesTestEnvironment['authenticatedContext']>['firestore'], agent: ReturnType<typeof fixture>) {
  const batch = writeBatch(db)
  const references = refs(db, agent.id)
  const groups = serializeAgentSkillSets(agent)
  batch.set(references.parent, serializeAgentV2Parent(agent))
  for (const groupId of SKILL_SET_IDS) batch.set(references.groups[groupId], groups[groupId])
  return batch.commit()
}

beforeAll(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
    throw new Error('Testes v2 só podem executar no Emulator Suite local com o projeto demo-cris.')
  }
  environment = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8') } })
})
afterEach(async () => environment.clearFirestore())
afterAll(async () => environment?.cleanup())

describe('regras de persistência v2', () => {
  it('cria pai e os quatro grupos em uma gravação atômica e reconstrói o domínio', async () => {
    const agent = fixture()
    const db = environment.authenticatedContext(ownerId).firestore()
    const repository = new FirestoreAgentRepository(db)
    await assertSucceeds(repository.create(agent))
    await expect(repository.getById(agent.id)).resolves.toEqual(agent)
    expect((await getDoc(refs(db, agent.id).parent)).data()).not.toHaveProperty('skills')
  })

  it('nega criar pai sem todos os grupos e negar grupos sem pai', async () => {
    const agent = fixture()
    const db = environment.authenticatedContext(ownerId).firestore()
    await assertFails(setDoc(refs(db, agent.id).parent, serializeAgentV2Parent(agent)))
    const groups = serializeAgentSkillSets(agent)
    await assertFails(setDoc(refs(db, agent.id).groups.core, groups.core))
  })

  it.each([
    ['proprietário divergente', (g: Record<string, unknown>) => ({ ...g, ownerId: otherUserId })],
    ['ID de personagem divergente', (g: Record<string, unknown>) => ({ ...g, characterId: 'other-character' })],
  ])('nega criação de grupo com %s', async (_label, alter) => {
    const agent = fixture()
    const db = environment.authenticatedContext(ownerId).firestore()
    const groups = serializeAgentSkillSets(agent)
    const batch = writeBatch(db)
    batch.set(refs(db, agent.id).parent, serializeAgentV2Parent(agent))
    for (const groupId of SKILL_SET_IDS) batch.set(refs(db, agent.id).groups[groupId], groupId === 'core' ? alter(groups.core as unknown as Record<string, unknown>) : groups[groupId])
    await assertFails(batch.commit())
  })

  it.each([
    ['perícia ausente', (s: Record<string, unknown>) => { delete s.acrobacia }],
    ['perícia extra', (s: Record<string, unknown>) => { s.extra = { training: 'trained', otherBonus: 0 } }],
    ['treinamento inválido', (s: Record<string, unknown>) => { (s.acrobacia as Record<string, unknown>).training = 'master' }],
    ['bônus não inteiro', (s: Record<string, unknown>) => { (s.acrobacia as Record<string, unknown>).otherBonus = 0.5 }],
  ])('nega entrada de grupo inválida: %s', async (_label, alter) => {
    const agent = fixture()
    const db = environment.authenticatedContext(ownerId).firestore()
    const groups = structuredClone(serializeAgentSkillSets(agent))
    alter(groups.core.skills as Record<string, unknown>)
    const batch = writeBatch(db)
    batch.set(refs(db, agent.id).parent, serializeAgentV2Parent(agent))
    for (const groupId of SKILL_SET_IDS) batch.set(refs(db, agent.id).groups[groupId], groups[groupId])
    await assertFails(batch.commit())
  })

  it('nega leitura e gravação por outro usuário', async () => {
    const agent = await seed()
    const db = environment.authenticatedContext(otherUserId).firestore()
    await assertFails(getDoc(refs(db, agent.id).parent))
    await assertFails(getDoc(refs(db, agent.id).groups.core))
    await assertFails(createBatch(db, fixture('other-user-write')))
  })

  it('nega escrita inline de perícias e alterações em campos protegidos do pai', async () => {
    const agent = await seed()
    const db = environment.authenticatedContext(ownerId).firestore()
    const parent = refs(db, agent.id).parent
    await assertFails(setDoc(parent, { ...(await getDoc(parent)).data(), skills: {} }))
    await assertFails(setDoc(parent, { ...(await getDoc(parent)).data(), ownerId: otherUserId }))
    await assertFails(setDoc(parent, { ...(await getDoc(parent)).data(), skillSchemaVersion: 1 }))
  })

  it('exporta e importa JSON sem alterar o formato externo nem gravar perícias no pai', async () => {
    const original = fixture('json-source')
    const imported = createAgentFromFunctionalData(parseAgentImportJson(serializeAgentForExport(original)), ownerId)
    const json = serializeAgentForExport(original)
    const parsed = parseAgentImportJson(json)
    expect(parsed.skills).toEqual(original.skills)
    const db = environment.authenticatedContext(ownerId).firestore()
    await assertSucceeds(createBatch(db, imported))
    expect((await getDoc(refs(db, imported.id).parent)).data()).not.toHaveProperty('skills')
  })

  it('atualiza uma perícia válida e rejeita identidade ou conteúdo inválido', async () => {
    const agent = await seed()
    const db = environment.authenticatedContext(ownerId).firestore()
    const coreRef = refs(db, agent.id).groups.core
    const current = (await getDoc(coreRef)).data()!
    const skills = structuredClone(current.skills) as Record<string, Record<string, unknown>>
    skills.acrobacia = { ...skills.acrobacia, training: 'veteran', otherBonus: 7 }
    await assertSucceeds(setDoc(coreRef, { ...current, skills }))
    await assertFails(setDoc(coreRef, { ...current, ownerId: otherUserId }))
    skills.acrobacia = { ...skills.acrobacia, training: 'invalid' }
    await assertFails(setDoc(coreRef, { ...current, skills }))
  })

  it('edita nome e perícias em transação e detecta conflito concorrente obsoleto', async () => {
    const agent = fixture('concurrent-edit')
    const db = environment.authenticatedContext(ownerId).firestore()
    const repository = new FirestoreAgentRepository(db)
    await repository.create(agent)
    const baseline = (await repository.getById(agent.id))!
    const changed = baseline.skills.map((skill) => skill.id === 'acrobacia' ? { ...skill, training: 'trained' as const } : skill)
    const result = await repository.update(agent.id, ownerId, { skills: changed }, baseline)
    await expect(repository.update(agent.id, ownerId, { skills: baseline.skills }, baseline)).rejects.toThrow()
    await expect(repository.update(agent.id, ownerId, { name: 'atual' }, result)).resolves.toMatchObject({ name: 'atual' })
  })

  it('nega exclusão parcial e permite excluir pai e quatro grupos atomicamente', async () => {
    const agent = await seed()
    const db = environment.authenticatedContext(ownerId).firestore()
    await assertFails(deleteDoc(refs(db, agent.id).parent))
    const batch = writeBatch(db)
    batch.delete(refs(db, agent.id).parent)
    for (const groupId of SKILL_SET_IDS) batch.delete(refs(db, agent.id).groups[groupId])
    await assertSucceeds(batch.commit())
  })
})
