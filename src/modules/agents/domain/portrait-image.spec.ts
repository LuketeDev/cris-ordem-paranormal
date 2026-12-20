import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  cropPortraitImage,
  getPortraitCropRect,
  MAX_PORTRAIT_BYTES,
  PORTRAIT_OUTPUT_SIZE,
  validatePortraitFile,
} from './portrait-image'

afterEach(() => vi.restoreAllMocks())

describe('portrait image processing', () => {
  it('accepts PNG, JPEG and WEBP up to 5 MB and rejects other formats or oversized files', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(validatePortraitFile(new File(['image'], 'portrait', { type }))).toBeNull()
    }
    expect(validatePortraitFile(new File(['x'], 'portrait', { type: 'image/gif' }))).toContain('PNG, JPG ou WEBP')
    expect(validatePortraitFile(new File([new Uint8Array(MAX_PORTRAIT_BYTES + 1)], 'large.webp', { type: 'image/webp' })))
      .toContain('no máximo 5 MB')
    expect(validatePortraitFile(new File([], 'empty.png', { type: 'image/png' }))).toContain('vazio')
  })

  it('calculates a square crop and moves the source window with pan offsets', () => {
    const centered = getPortraitCropRect(800, 400, 1, 0, 0, 320)
    expect(centered).toEqual({ x: 200, y: 0, size: 400 })
    expect(getPortraitCropRect(800, 400, 1, 80, 0, 320)).toEqual({ x: 100, y: 0, size: 400 })
    expect(getPortraitCropRect(800, 400, 2, 0, 0, 320)).toEqual({ x: 300, y: 100, size: 200 })
  })

  it('exports exactly 512 by 512 pixels as optimized WEBP', async () => {
    const drawImage = vi.fn<(image: CanvasImageSource, ...args: number[]) => void>()
    const toBlob = vi.fn<(callback: BlobCallback, type?: string, quality?: number) => void>((callback, type) => {
      callback(new Blob(['processed'], { type }))
    })
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob,
    } as unknown as HTMLCanvasElement
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    const image = {} as HTMLImageElement

    const result = await cropPortraitImage(image, { x: 0, y: 0, size: 100 })

    expect(canvas.width).toBe(PORTRAIT_OUTPUT_SIZE)
    expect(canvas.height).toBe(PORTRAIT_OUTPUT_SIZE)
    expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 100, 100, 0, 0, 512, 512)
    expect(result.type).toBe('image/webp')
  })

  it('falls back to JPEG when the browser does not support WEBP output', async () => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn<(image: CanvasImageSource, ...args: number[]) => void>() }),
      toBlob: (callback: BlobCallback, type?: string) => callback(new Blob(['processed'], { type: type === 'image/webp' ? 'image/png' : type })),
    } as unknown as HTMLCanvasElement
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    const result = await cropPortraitImage({} as HTMLImageElement, { x: 0, y: 0, size: 100 })
    expect(result.type).toBe('image/jpeg')
  })
})
