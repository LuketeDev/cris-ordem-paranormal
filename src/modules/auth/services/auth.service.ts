import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'

import { auth } from '../../../infrastructure/firebase/client'

export const authService = {
  async register(email: string, password: string): Promise<User> {
    const credential = await createUserWithEmailAndPassword(auth, email, password)

    return credential.user
  },

  async login(email: string, password: string): Promise<User> {
    const credential = await signInWithEmailAndPassword(auth, email, password)

    return credential.user
  },

  async logout(): Promise<void> {
    await signOut(auth)
  },

  async resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email)
  },

  onAuthStateChanged(callback: (user: User | null) => void, onError?: (error: Error) => void): () => void {
    return onAuthStateChanged(auth, callback, onError)
  },
}
