import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import BaseModal from './BaseModal.vue'

describe('BaseModal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('does not render when closed', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: false },
    })

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    wrapper.unmount()
  })

  it('renders when open', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true },
      slots: { default: 'Conteúdo do modal' },
    })

    expect(document.body.textContent).toContain('Conteúdo do modal')
    wrapper.unmount()
  })

  it('renders the title', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true, title: 'Confirmar exclusão' },
    })

    expect(document.body.textContent).toContain('Confirmar exclusão')
    wrapper.unmount()
  })

  it('emits false when close button is clicked', async () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true },
      attachTo: document.body,
    })

    const closeButton = document.body.querySelector<HTMLButtonElement>(
      '[aria-label="Fechar modal"]',
    )

    expect(closeButton).not.toBeNull()

    closeButton?.click()

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
  })

  it('closes when Escape is pressed', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true },
    })

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
  })

  it('closes when backdrop is clicked', async () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true },
    })

    const backdrop = document.body.querySelector('.fixed')

    backdrop?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
  })

  it('does not close when backdrop closing is disabled', async () => {
    const wrapper = mount(BaseModal, {
      props: {
        modelValue: true,
        closeOnBackdrop: false,
      },
    })

    const backdrop = document.body.querySelector('.fixed')

    backdrop?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })

  it('renders footer slot', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true },
      slots: { footer: '<button>Salvar</button>' },
    })

    expect(document.body.textContent).toContain('Salvar')
    wrapper.unmount()
  })
})
