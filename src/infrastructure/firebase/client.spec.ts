import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  initializeApp: vi.fn<() => { name: string }>(() => ({ name: 'test-app' })),
  getAuth: vi.fn<() => { currentUser: null }>(() => ({ currentUser: null })),
  getFirestore: vi.fn<() => { name: string }>(() => ({ name: 'test-db' })),
  getStorage: vi.fn<() => { name: string }>(() => ({ name: 'test-storage' })),
}))

vi.mock('firebase/app', () => ({ initializeApp: mocks.initializeApp }))
vi.mock('firebase/auth', () => ({ getAuth: mocks.getAuth }))
vi.mock('firebase/firestore', () => ({ getFirestore: mocks.getFirestore }))
vi.mock('firebase/storage', () => ({ getStorage: mocks.getStorage }))

describe('Firebase client with optional Storage', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test.firebaseapp.com')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'demo-cris')
    vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', '')
    vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', 'test-sender')
    vi.stubEnv('VITE_FIREBASE_APP_ID', 'test-app-id')
    mocks.initializeApp.mockClear()
    mocks.getAuth.mockClear()
    mocks.getFirestore.mockClear()
    mocks.getStorage.mockClear()
  })

  afterEach(() => vi.unstubAllEnvs())

  it('initializes Auth and Firestore without initializing Storage or requiring its bucket', async () => {
    const client = await import('./client')

    expect(mocks.initializeApp).toHaveBeenCalledOnce()
    expect(mocks.getAuth).toHaveBeenCalledOnce()
    expect(mocks.getFirestore).toHaveBeenCalledOnce()
    expect(mocks.getStorage).not.toHaveBeenCalled()
    expect(() => client.getFirebaseStorage()).toThrow('VITE_FIREBASE_STORAGE_BUCKET')
    expect(mocks.getStorage).not.toHaveBeenCalled()
  })

  it('initializes Storage only when explicitly requested and configured', async () => {
    vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', 'demo-cris.appspot.com')
    const client = await import('./client')

    expect(mocks.getStorage).not.toHaveBeenCalled()
    expect(client.getFirebaseStorage()).toEqual({ name: 'test-storage' })
    expect(mocks.getStorage).toHaveBeenCalledOnce()
  })
})
