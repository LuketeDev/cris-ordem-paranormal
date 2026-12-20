export const PORTRAIT_INPUT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export const PORTRAIT_OUTPUT_SIZE = 512
export const PORTRAIT_VIEWPORT_SIZE = 320
export const MAX_PORTRAIT_BYTES = 5 * 1024 * 1024

export interface PortraitCropRect {
  x: number
  y: number
  size: number
}

export function validatePortraitFile(file: File): string | null {
  if (!(PORTRAIT_INPUT_TYPES as readonly string[]).includes(file.type)) {
    return 'Formato não aceito. Escolha uma imagem PNG, JPG ou WEBP.'
  }
  if (file.size > MAX_PORTRAIT_BYTES) return 'A imagem precisa ter no máximo 5 MB.'
  if (file.size === 0) return 'O arquivo está vazio. Escolha outra imagem.'
  return null
}

export function getPortraitCropRect(
  width: number,
  height: number,
  zoom: number,
  offsetX = 0,
  offsetY = 0,
  viewportSize = PORTRAIT_VIEWPORT_SIZE,
): PortraitCropRect {
  if (width <= 0 || height <= 0 || zoom < 1) throw new RangeError('Dimensões ou zoom inválidos para o recorte.')
  const baseScale = viewportSize / Math.min(width, height)
  const scale = baseScale * zoom
  const cropSize = Math.min(width, height) / zoom
  const maxOffsetX = Math.max(0, (width * scale - viewportSize) / 2)
  const maxOffsetY = Math.max(0, (height * scale - viewportSize) / 2)
  const left = (width - cropSize) / 2 - Math.min(maxOffsetX, Math.max(-maxOffsetX, offsetX)) / scale
  const top = (height - cropSize) / 2 - Math.min(maxOffsetY, Math.max(-maxOffsetY, offsetY)) / scale
  return {
    x: Math.min(width - cropSize, Math.max(0, left)),
    y: Math.min(height - cropSize, Math.max(0, top)),
    size: cropSize,
  }
}

export function loadImageElement(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Não foi possível abrir esta imagem.'))
    image.src = source
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function cropPortraitImage(
  image: HTMLImageElement,
  rect: PortraitCropRect,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = PORTRAIT_OUTPUT_SIZE
  canvas.height = PORTRAIT_OUTPUT_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Este navegador não conseguiu processar a imagem.')
  context.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, PORTRAIT_OUTPUT_SIZE, PORTRAIT_OUTPUT_SIZE)

  for (const quality of [0.88, 0.8, 0.72, 0.64]) {
    const webp = await canvasToBlob(canvas, 'image/webp', quality)
    if (webp?.type === 'image/webp' && webp.size <= MAX_PORTRAIT_BYTES) return webp
  }
  for (const quality of [0.86, 0.76, 0.66]) {
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', quality)
    if (jpeg?.type === 'image/jpeg' && jpeg.size <= MAX_PORTRAIT_BYTES) return jpeg
  }
  throw new Error('Não foi possível otimizar a imagem para o limite de 5 MB.')
}
