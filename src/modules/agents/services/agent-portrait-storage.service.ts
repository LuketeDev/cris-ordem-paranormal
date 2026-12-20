import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage'

import { getFirebaseStorage } from '@/infrastructure/firebase/client'
import { MAX_PORTRAIT_BYTES } from '../domain/portrait-image'

export { MAX_PORTRAIT_BYTES } from '../domain/portrait-image'

export interface AgentPortraitStorage {
  upload(ownerId: string, agentId: string, image: Blob): Promise<string>
  copy(path: string, ownerId: string, sourceAgentId: string, targetAgentId: string): Promise<string>
  remove(path: string, ownerId: string, agentId: string): Promise<void>
  createObjectUrl(path: string, ownerId: string, agentId: string): Promise<string>
  revokeObjectUrl(url: string): void
}

function assertPortraitPath(path: string, ownerId: string, agentId: string): void {
  const prefix = `portraits/${ownerId}/${agentId}/portrait-`
  if (!path.startsWith(prefix) || !/^portraits\/.+\/.+\/portrait-[A-Za-z0-9_-]+\.(?:webp|jpg)$/.test(path)) {
    throw new Error('A referência do portrait não corresponde ao agente autenticado.')
  }
}

function getOutputFormat(image: Blob): { extension: 'webp' | 'jpg'; contentType: 'image/webp' | 'image/jpeg' } {
  if (image.type === 'image/webp') return { extension: 'webp', contentType: 'image/webp' }
  if (image.type === 'image/jpeg') return { extension: 'jpg', contentType: 'image/jpeg' }
  throw new Error('A imagem recortada deve estar no formato WEBP ou JPEG.')
}

export class FirebaseAgentPortraitStorage implements AgentPortraitStorage {
  async upload(ownerId: string, agentId: string, image: Blob): Promise<string> {
    if (image.size > MAX_PORTRAIT_BYTES) throw new Error('O portrait processado excede 5 MB.')
    const format = getOutputFormat(image)
    const path = `portraits/${ownerId}/${agentId}/portrait-${crypto.randomUUID()}.${format.extension}`
    await uploadBytes(ref(getFirebaseStorage(), path), image, { contentType: format.contentType })
    return path
  }

  async copy(path: string, ownerId: string, sourceAgentId: string, targetAgentId: string): Promise<string> {
    assertPortraitPath(path, ownerId, sourceAgentId)
    const bytes = await getBytes(ref(getFirebaseStorage(), path), MAX_PORTRAIT_BYTES)
    const contentType = path.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    return this.upload(ownerId, targetAgentId, new Blob([bytes], { type: contentType }))
  }

  async remove(path: string, ownerId: string, agentId: string): Promise<void> {
    assertPortraitPath(path, ownerId, agentId)
    try {
      await deleteObject(ref(getFirebaseStorage(), path))
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'storage/object-not-found') {
        return
      }
      throw error
    }
  }

  async createObjectUrl(path: string, ownerId: string, agentId: string): Promise<string> {
    assertPortraitPath(path, ownerId, agentId)
    const bytes = await getBytes(ref(getFirebaseStorage(), path), MAX_PORTRAIT_BYTES)
    const contentType = path.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    return URL.createObjectURL(new Blob([bytes], { type: contentType }))
  }

  revokeObjectUrl(url: string): void {
    URL.revokeObjectURL(url)
  }
}

export const agentPortraitStorage = new FirebaseAgentPortraitStorage()
