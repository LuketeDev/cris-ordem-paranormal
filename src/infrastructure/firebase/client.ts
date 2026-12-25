import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { createDiagnosticId, diagnosticNow, getSafeErrorDetails, logDiagnostic } from '@/shared/utils/diagnostics'

const firebaseExecutionId = createDiagnosticId('firebase-init')
const firebaseStartedAt = diagnosticNow()
logDiagnostic('firebase.initialize.start', firebaseExecutionId, { uidPresent: false })

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const missingVariables = Object.entries(firebaseConfig)
  .filter(([key, value]) => key !== 'storageBucket' && !value)
  .map(([key]) => key)

if (missingVariables.length > 0) {
  const error = new Error(`Configurações ausentes do Firebase: ${missingVariables.join(', ')}`)
  logDiagnostic('firebase.initialize.catch', firebaseExecutionId, {
    uidPresent: false,
    durationMs: Math.round(diagnosticNow() - firebaseStartedAt),
    missingVariableNames: missingVariables,
    ...getSafeErrorDetails(error),
  }, 'error')
  throw error
}

let firebaseApp: ReturnType<typeof initializeApp>
try {
  firebaseApp = initializeApp(firebaseConfig)
} catch (error) {
  logDiagnostic('firebase.initialize.catch', firebaseExecutionId, {
    uidPresent: false,
    durationMs: Math.round(diagnosticNow() - firebaseStartedAt),
    ...getSafeErrorDetails(error),
  }, 'error')
  throw error
}

export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/** Initialize Firebase Storage only when a feature explicitly requests it. */
export function getFirebaseStorage() {
  if (!firebaseConfig.storageBucket) {
    throw new Error('Firebase Storage não está configurado. Defina VITE_FIREBASE_STORAGE_BUCKET para ativá-lo.')
  }
  return getStorage(firebaseApp)
}

logDiagnostic('firebase.initialize.end', firebaseExecutionId, {
  uidPresent: auth.currentUser !== null,
  durationMs: Math.round(diagnosticNow() - firebaseStartedAt),
  outcome: 'success',
})

export { firebaseApp }
