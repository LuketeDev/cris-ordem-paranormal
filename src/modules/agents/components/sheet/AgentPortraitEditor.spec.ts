import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  loadImageElement: vi.fn<() => Promise<HTMLImageElement>>(),
  cropPortraitImage: vi.fn<() => Promise<Blob>>(),
  getPortraitCropRect: vi.fn<(width: number, height: number, zoom: number, x: number, y: number, viewport: number) => { x: number; y: number; size: number }>(() => ({ x: 0, y: 0, size: 400 })),
}))

vi.mock('@/modules/agents/domain/portrait-image', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/modules/agents/domain/portrait-image')>(),
  loadImageElement: mocks.loadImageElement,
  cropPortraitImage: mocks.cropPortraitImage,
  getPortraitCropRect: mocks.getPortraitCropRect,
}))

import AgentPortraitEditor from './AgentPortraitEditor.vue'

describe('AgentPortraitEditor', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    mocks.loadImageElement.mockReset().mockResolvedValue({ naturalWidth: 640, naturalHeight: 480 } as HTMLImageElement)
    mocks.getPortraitCropRect.mockClear()
    mocks.cropPortraitImage.mockReset().mockResolvedValue(new Blob(['512-square'], { type: 'image/webp' }))
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn<(object: Blob | MediaSource) => string>(() => 'blob:source-image'),
      revokeObjectURL: vi.fn<(url: string) => void>(),
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('rejects unsupported file types before image loading', async () => {
    const wrapper = mount(AgentPortraitEditor, { props: { portraitUrl: null, busy: false, error: '' } })
    await wrapper.get('button[aria-label="Gerenciar portrait do agente"]').trigger('click')
    await flushPromises()
    const input = document.body.querySelector('input[type="file"]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'portrait.gif', { type: 'image/gif' })] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain('PNG, JPG ou WEBP')
    expect(mocks.loadImageElement).not.toHaveBeenCalled()
    expect(wrapper.emitted('upload')).toBeUndefined()
  })

  it('shows a crop preview, supports zoom, and emits the processed image on confirmation', async () => {
    const wrapper = mount(AgentPortraitEditor, { props: { portraitUrl: null, busy: false, error: '' } })
    await wrapper.get('button[aria-label="Gerenciar portrait do agente"]').trigger('click')
    await flushPromises()
    const input = document.body.querySelector('input[type="file"]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['source'], 'portrait.png', { type: 'image/png' })] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()

    expect(document.body.querySelector('.crop-viewport')).not.toBeNull()
    expect(document.body.querySelector('input[aria-label="Zoom do portrait"]')?.getAttribute('type')).toBe('range')
    const saveButton = Array.from(document.body.querySelectorAll('button')).find((button) => button.textContent?.includes('Salvar portrait'))!
    saveButton.click()
    await flushPromises()
    expect(mocks.cropPortraitImage).toHaveBeenCalled()
    expect(wrapper.emitted('upload')?.[0]?.[0]).toBeInstanceOf(Blob)
  })

  it('emits immediate removal without asking for a second confirmation', async () => {
    const wrapper = mount(AgentPortraitEditor, {
      props: { portraitUrl: 'blob:agent-portrait', busy: false, error: '' },
    })
    await wrapper.get('button[aria-label="Gerenciar portrait do agente"]').trigger('click')
    await flushPromises()
    const removeButton = Array.from(document.body.querySelectorAll('button')).find((button) => button.textContent?.includes('Remover portrait'))!
    removeButton.click()
    expect(wrapper.emitted('remove')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Tem certeza')
  })
})
