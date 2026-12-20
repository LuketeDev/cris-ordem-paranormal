import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createAgent, createAgentFromFunctionalData } from '../src/modules/agents/domain/agent.factory'
import { parseAgentImportJson, serializeAgentForExport } from '../src/modules/agents/domain/agent-json'
import { serializeAgent, serializeAgentChanges } from '../src/modules/agents/repositories/agent.firestore-mapping'

const projectId = 'demo-cris'
const ownerId = 'owner-user'
const otherUserId = 'other-user'
const fixture = () => createAgent({
  name: 'Agente de teste',
  playerName: 'Jogador de teste',
  ownerId,
  origin: 'academico',
  characterClass: 'specialist',
})

let environment: RulesTestEnvironment

beforeAll(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
    throw new Error('Testes de regras só podem executar no Emulator Suite local com o projeto demo-cris.')
  }

  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  })
})

afterEach(async () => {
  await environment.clearFirestore()
})

afterAll(async () => {
  await environment?.cleanup()
})

async function seedAgent() {
  const agent = fixture()
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'characters', agent.id), serializeAgent(agent))
  })
  return agent
}

describe('regras do Firestore para characters', () => {
  it('nega leitura sem autenticação', async () => {
    const agent = await seedAgent()
    await expect(assertFails(
      getDoc(doc(environment.unauthenticatedContext().firestore(), 'characters', agent.id)),
    )).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('permite leitura pelo proprietário e nega leitura por outra pessoa', async () => {
    const agent = await seedAgent()
    const ownedDocument = await assertSucceeds(
      getDoc(doc(environment.authenticatedContext(ownerId).firestore(), 'characters', agent.id)),
    )
    expect(ownedDocument.exists()).toBe(true)
    await expect(assertFails(
      getDoc(doc(environment.authenticatedContext(otherUserId).firestore(), 'characters', agent.id)),
    )).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('permite criação com UID próprio', async () => {
    for (const characterClass of ['combatant', 'specialist', 'occultist'] as const) {
      const ownerAgent = createAgent({
        name: `Agente ${characterClass}`,
        playerName: 'Jogador de teste',
        ownerId,
        origin: 'academico',
        characterClass,
      })
      await expect(assertSucceeds(setDoc(
        doc(environment.authenticatedContext(ownerId).firestore(), 'characters', ownerAgent.id),
        serializeAgent(ownerAgent),
      ))).resolves.toBeUndefined()
    }
  })

  it('nega criação com UID diferente', async () => {
    const foreignAgent = { ...fixture(), ownerId: otherUserId }
    await expect(assertFails(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', foreignAgent.id),
      serializeAgent(foreignAgent),
    ))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('permite criar conteúdo de agente importado fora dos valores de criação', async () => {
    const source = fixture()
    const data = parseAgentImportJson(serializeAgentForExport(source))
    const imported = createAgentFromFunctionalData({ ...data, name: `${data.name} (Cópia)` }, ownerId)
    await expect(assertSucceeds(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', imported.id),
      serializeAgent(imported),
    ))).resolves.toBeUndefined()
  })

  it('permite criar uma cópia completa com nova identidade e permissões privadas', async () => {
    const source = fixture()
    const copy = {
      ...source,
      id: 'agent-copy',
      name: `${source.name} (Cópia)`,
      createdAt: '2028-01-01T00:00:00.000Z',
      permissions: { private: true, canDMEdit: false, canAnyoneEdit: false },
    }
    await expect(assertSucceeds(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', copy.id),
      serializeAgent(copy),
    ))).resolves.toBeUndefined()
  })

  it('allows a copied agent to reference only a portrait stored under its own identity', async () => {
    const source = fixture()
    const copy = {
      ...source,
      id: 'agent-copy-with-portrait',
      name: `${source.name} (Cópia)`,
      createdAt: '2028-01-01T00:00:00.000Z',
      portraitPath: 'portraits/owner-user/agent-copy-with-portrait/portrait-copy.webp',
      portraitCleanupPath: null,
      permissions: { private: true, canDMEdit: false, canAnyoneEdit: false },
    }
    await expect(assertSucceeds(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', copy.id),
      serializeAgent(copy),
    ))).resolves.toBeUndefined()
  })

  it('nega criação com atributo fora dos limites do domínio', async () => {
    const validPayload = serializeAgent(fixture())
    const invalidAgent = {
      ...validPayload,
      attributes: { agility: 6, strength: 1, intellect: 1, presence: 1, vigor: 1 },
    }
    await expect(assertFails(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', invalidAgent.id),
      invalidAgent,
    ))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('aceita a redução de um atributo a zero com o ponto adicional previsto', async () => {
    const agent = createAgent({
      name: 'Agente com atributo reduzido',
      playerName: 'Jogador de teste',
      ownerId,
      origin: 'academico',
      characterClass: 'specialist',
      attributes: { agility: 0, strength: 3, intellect: 3, presence: 2, vigor: 1 },
    })
    await expect(assertSucceeds(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', agent.id),
      serializeAgent(agent),
    ))).resolves.toBeUndefined()
  })

  it('nega criação com grau de treinamento inválido', async () => {
    const validPayload = serializeAgent(fixture())
    const invalidAgent = {
      ...validPayload,
      skills: { ...(validPayload.skills as Record<string, unknown>), acrobacia: 'impossible' },
    }
    await expect(assertFails(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', invalidAgent.id),
      invalidAgent,
    ))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('nega criação com recurso atual acima do máximo', async () => {
    const validPayload = serializeAgent(fixture())
    const hitPoints = (validPayload.resources as {
      hitPoints: { current: number; maximum: number }
    }).hitPoints
    const invalidAgent = {
      ...validPayload,
      resources: {
        ...(validPayload.resources as Record<string, unknown>),
        hitPoints: {
          current: hitPoints.maximum + 1,
          maximum: hitPoints.maximum,
        },
      },
    }
    await expect(assertFails(setDoc(
      doc(environment.authenticatedContext(ownerId).firestore(), 'characters', invalidAgent.id),
      invalidAgent,
    ))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('nega alteração de ownerId e de permissões', async () => {
    const agent = await seedAgent()
    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    const reference = doc(ownerDb, 'characters', agent.id)
    await expect(assertFails(updateDoc(reference, { ownerId: otherUserId }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { 'permissions.private': true }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { 'permissions.canAnyoneEdit': true }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
  })

  it('permite atualizar campos editáveis usados pela ficha', async () => {
    const agent = await seedAgent()
    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    const reference = doc(ownerDb, 'characters', agent.id)

    await expect(assertSucceeds(updateDoc(reference, { name: 'Nome atualizado' }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { playerName: 'Jogador atualizado' }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { origin: 'artista' }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { characterClass: 'combatant' }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { nex: 10 }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { 'resources.hitPoints.current': 10 }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, {
      portraitPath: `portraits/${ownerId}/${agent.id}/portrait-test.webp`,
    }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { 'combat.defense': 15 }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, {
      attributes: { ...agent.attributes, agility: 2 },
    }))).resolves.toBeUndefined()
    const skillChanges = serializeAgentChanges({
      skills: agent.skills.map((skill, index) => index === 0
        ? { ...skill, training: 'trained' as const }
        : skill),
    })
    await expect(assertSucceeds(updateDoc(reference, skillChanges))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, {
      descriptionSections: {
        notes: 'Notas', appearance: '', personality: '', history: '', objective: '',
      },
    }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { inventory: [] }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { abilities: [] }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { rituals: [] }))).resolves.toBeUndefined()
    await expect(assertSucceeds(updateDoc(reference, { attacks: [] }))).resolves.toBeUndefined()
  })

  it('denies portrait references for another owner or malformed object paths', async () => {
    const agent = await seedAgent()
    const reference = doc(environment.authenticatedContext(ownerId).firestore(), 'characters', agent.id)
    await expect(assertFails(updateDoc(reference, {
      portraitPath: `portraits/${otherUserId}/${agent.id}/portrait-test.webp`,
    }))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
    await expect(assertFails(updateDoc(reference, {
      portraitPath: `portraits/${ownerId}/another-agent/portrait-test.webp`,
    }))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
    await expect(assertFails(updateDoc(reference, { portraitPath: 'https://example.com/portrait.webp' })))
      .resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('nega perícias com identificador ou treinamento inválido', async () => {
    const agent = await seedAgent()
    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    const reference = doc(ownerDb, 'characters', agent.id)
    const serializedSkills = serializeAgent(agent).skills as Record<string, unknown>

    await expect(assertFails(updateDoc(reference, {
      skills: { ...serializedSkills, desconhecida: 'trained' },
    }))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
    await expect(assertFails(updateDoc(reference, {
      skills: { ...serializedSkills, acrobacia: 'master' },
    }))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })

  it('nega alteração de campos protegidos ou sem edição implementada', async () => {
    const agent = await seedAgent()
    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    const reference = doc(ownerDb, 'characters', agent.id)

    await expect(assertFails(updateDoc(reference, { description: 'Descrição legada' }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { origin: 'nova-origem' }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { characterClass: 'investigator' }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { documentVersion: 2 }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(reference, { createdAt: new Date().toISOString() }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
  })

  it('permite NEX entre 5 e 99 e rejeita valores inválidos', async () => {
    const agent = await seedAgent()
    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    await expect(assertFails(updateDoc(doc(ownerDb, 'characters', agent.id), { nex: 4 }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
    await expect(assertFails(updateDoc(doc(ownerDb, 'characters', agent.id), { nex: 100 }))).resolves.toMatchObject({
      message: expect.not.stringContaining('maximum of 1000 expressions'),
    })
  })

  it('permite excluir somente ao proprietário', async () => {
    const agent = await seedAgent()
    await expect(assertFails(deleteDoc(doc(
      environment.authenticatedContext(otherUserId).firestore(), 'characters', agent.id,
    )))).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
    await expect(assertSucceeds(deleteDoc(doc(
      environment.authenticatedContext(ownerId).firestore(), 'characters', agent.id,
    )))).resolves.toBeUndefined()
  })

  it('permite consulta com filtro do proprietário e nega consulta sem esse filtro', async () => {
    const firstAgent = await seedAgent()
    const secondOwnerAgent = {
      ...fixture(),
      name: 'Segundo agente do proprietário',
      createdAt: '2028-01-01T00:00:00.000Z',
    }
    const otherOwnerAgent = {
      ...fixture(),
      name: 'Agente de outro proprietário',
      ownerId: otherUserId,
      createdAt: '2029-01-01T00:00:00.000Z',
    }
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'characters', secondOwnerAgent.id), serializeAgent(secondOwnerAgent))
      await setDoc(doc(context.firestore(), 'characters', otherOwnerAgent.id), serializeAgent(otherOwnerAgent))
    })

    const ownerDb = environment.authenticatedContext(ownerId).firestore()
    const filteredQuery = query(
      collection(ownerDb, 'characters'),
      where('ownerId', '==', ownerId),
      orderBy('createdAt', 'asc'),
    )
    const result = await assertSucceeds(getDocs(filteredQuery))
    expect(result.docs.map((snapshot) => snapshot.id)).toEqual([firstAgent.id, secondOwnerAgent.id])

    await expect(assertFails(
      getDocs(query(collection(ownerDb, 'characters'), orderBy('createdAt', 'asc'))),
    )).resolves.toMatchObject({ message: expect.not.stringContaining('maximum of 1000 expressions') })
  })
})
