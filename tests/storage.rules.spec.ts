import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'


const projectId = 'demo-cris'
const ownerId = 'portrait-owner'
const otherId = 'other-owner'
const agentId = 'agent-portrait'
const bucketUrl = 'gs://demo-cris.appspot.com'
const portraitPath = `portraits/${ownerId}/${agentId}/portrait-test.webp`
let environment: RulesTestEnvironment

beforeAll(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId
    || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080'
    || process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199') {
    throw new Error('Testes de Storage só podem executar nos emuladores locais com o projeto demo-cris.')
  }

  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
    storage: {
      host: '127.0.0.1',
      port: 9199,
      rules: readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8'),
    },
  })
})

afterEach(async () => {
  await environment.clearStorage()
  await environment.clearFirestore()
})

afterAll(async () => {
  await environment?.cleanup()
})

async function seedAgent(): Promise<void> {
  await environment.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(`characters/${agentId}`).set({ ownerId })
  })
}

function ownerFile() {
  return environment.authenticatedContext(ownerId).storage(bucketUrl).ref(portraitPath)
}

describe('regras do Firebase Storage para portraits', () => {
  it('allows the owner to upload a WebP linked to their own agent', async () => {
    await seedAgent()
    expect(await assertSucceeds(ownerFile().put(new Blob(['webp-data'], { type: 'image/webp' }), { contentType: 'image/webp' }))).toBeDefined()
  })

  it('denies unauthenticated and other-owner uploads and reads', async () => {
    await seedAgent()
    const unauthenticated = environment.unauthenticatedContext().storage(bucketUrl).ref(portraitPath)
    const otherOwner = environment.authenticatedContext(otherId).storage(bucketUrl).ref(portraitPath)
    expect(await assertFails(unauthenticated.put(new Blob(['image'], { type: 'image/webp' }), { contentType: 'image/webp' }))).toMatchObject({ code: 'storage/unauthorized' })
    expect(await assertFails(otherOwner.put(new Blob(['image'], { type: 'image/webp' }), { contentType: 'image/webp' }))).toMatchObject({ code: 'storage/unauthorized' })

    expect(await assertSucceeds(ownerFile().put(new Blob(['image'], { type: 'image/webp' }), { contentType: 'image/webp' }))).toBeDefined()
    expect(await assertSucceeds(ownerFile().getDownloadURL())).toContain('http')
    expect(await assertFails(otherOwner.getDownloadURL())).toMatchObject({ code: 'storage/unauthorized' })
  })

  it('denies files not linked to an owned Firestore agent', async () => {
    const unrelatedAgent = environment.authenticatedContext(ownerId).storage(bucketUrl)
      .ref(`portraits/${ownerId}/missing-agent/portrait-test.webp`)
    expect(await assertFails(unrelatedAgent.put(
      new Blob(['image'], { type: 'image/webp' }),
      { contentType: 'image/webp' },
    ))).toMatchObject({ code: 'storage/unauthorized' })
  })

  it('validates MIME type and the 5 MB stored-image limit', async () => {
    await seedAgent()
    expect(await assertFails(ownerFile().put(
      new Blob(['not an image'], { type: 'application/pdf' }),
      { contentType: 'application/pdf' },
    ))).toMatchObject({ code: 'storage/unauthorized' })
    expect(await assertFails(ownerFile().put(
      new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/webp' }),
      { contentType: 'image/webp' },
    ))).toMatchObject({ code: 'storage/unauthorized' })
  })

  it('allows deletion only to the owner', async () => {
    await seedAgent()
    expect(await assertSucceeds(ownerFile().put(new Blob(['webp-data'], { type: 'image/webp' }), { contentType: 'image/webp' }))).toBeDefined()
    const otherFile = environment.authenticatedContext(otherId).storage(bucketUrl).ref(portraitPath)
    expect(await assertFails(otherFile.delete())).toMatchObject({ code: 'storage/unauthorized' })
    expect(await assertSucceeds(ownerFile().delete())).toBeUndefined()
  })
})
