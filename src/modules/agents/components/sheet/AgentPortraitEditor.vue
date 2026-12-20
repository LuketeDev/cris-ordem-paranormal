<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import {
  cropPortraitImage,
  getPortraitCropRect,
  loadImageElement,
  MAX_PORTRAIT_BYTES,
  PORTRAIT_VIEWPORT_SIZE,
  validatePortraitFile,
} from '@/modules/agents/domain/portrait-image'
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseModal from '@/shared/components/ui/BaseModal.vue'

const props = defineProps<{
  portraitUrl: string | null
  busy: boolean
  error: string
}>()

const emit = defineEmits<{
  upload: [image: Blob]
  remove: []
}>()

const open = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const cropViewport = ref<HTMLElement | null>(null)
const sourceUrl = ref('')
const sourceImage = ref<HTMLImageElement | null>(null)
const imageWidth = ref(0)
const imageHeight = ref(0)
const zoom = ref(1)
const offsetX = ref(0)
const offsetY = ref(0)
const loadingImage = ref(false)
const processing = ref(false)
const editorError = ref('')
const dragging = ref<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null)
const viewportSize = ref(PORTRAIT_VIEWPORT_SIZE)
let resizeObserver: ResizeObserver | undefined

const scale = computed(() => imageWidth.value && imageHeight.value
  ? (viewportSize.value / Math.min(imageWidth.value, imageHeight.value)) * zoom.value
  : 1)
const maxOffsetX = computed(() => Math.max(0, (imageWidth.value * scale.value - viewportSize.value) / 2))
const maxOffsetY = computed(() => Math.max(0, (imageHeight.value * scale.value - viewportSize.value) / 2))
const clampedOffsetX = computed(() => Math.min(maxOffsetX.value, Math.max(-maxOffsetX.value, offsetX.value)))
const clampedOffsetY = computed(() => Math.min(maxOffsetY.value, Math.max(-maxOffsetY.value, offsetY.value)))
const imageStyle = computed(() => ({
  width: `${imageWidth.value * scale.value}px`,
  height: `${imageHeight.value * scale.value}px`,
  left: `${viewportSize.value / 2 + clampedOffsetX.value}px`,
  top: `${viewportSize.value / 2 + clampedOffsetY.value}px`,
}))

function close(): void {
  open.value = false
  editorError.value = ''
  releaseSource()
}

function releaseSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = ''
  sourceImage.value = null
  imageWidth.value = 0
  imageHeight.value = 0
  offsetX.value = 0
  offsetY.value = 0
  zoom.value = 1
  if (fileInput.value) fileInput.value.value = ''
}

async function chooseFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  editorError.value = validatePortraitFile(file) ?? ''
  if (editorError.value) {
    input.value = ''
    return
  }

  releaseSource()
  loadingImage.value = true
  const source = URL.createObjectURL(file)
  sourceUrl.value = source
  try {
    const image = await loadImageElement(source)
    sourceImage.value = image
    imageWidth.value = image.naturalWidth
    imageHeight.value = image.naturalHeight
    if (!imageWidth.value || !imageHeight.value) throw new Error('A imagem não possui dimensões válidas.')
  } catch (cause) {
    URL.revokeObjectURL(source)
    sourceUrl.value = ''
    editorError.value = cause instanceof Error ? cause.message : 'Não foi possível abrir esta imagem.'
  } finally {
    loadingImage.value = false
    input.value = ''
  }
}

function startDrag(event: PointerEvent): void {
  if (!sourceImage.value) return
  const element = event.currentTarget as HTMLElement
  element.setPointerCapture(event.pointerId)
  dragging.value = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    offsetX: offsetX.value,
    offsetY: offsetY.value,
  }
}

function moveDrag(event: PointerEvent): void {
  if (!dragging.value || dragging.value.pointerId !== event.pointerId) return
  offsetX.value = dragging.value.offsetX + event.clientX - dragging.value.x
  offsetY.value = dragging.value.offsetY + event.clientY - dragging.value.y
}

function stopDrag(event: PointerEvent): void {
  if (dragging.value?.pointerId === event.pointerId) dragging.value = null
}

function moveByKeyboard(event: KeyboardEvent): void {
  const step = event.shiftKey ? 30 : 10
  if (event.key === 'ArrowLeft') offsetX.value -= step
  else if (event.key === 'ArrowRight') offsetX.value += step
  else if (event.key === 'ArrowUp') offsetY.value -= step
  else if (event.key === 'ArrowDown') offsetY.value += step
  else return
  event.preventDefault()
}

async function confirmCrop(): Promise<void> {
  if (!sourceImage.value || processing.value || props.busy) return
  processing.value = true
  editorError.value = ''
  try {
    const rect = getPortraitCropRect(
      imageWidth.value,
      imageHeight.value,
      zoom.value,
      clampedOffsetX.value,
      clampedOffsetY.value,
      viewportSize.value,
    )
    const result = await cropPortraitImage(sourceImage.value, rect)
    if (result.size > MAX_PORTRAIT_BYTES) throw new Error('O portrait processado excede 5 MB.')
    emit('upload', result)
  } catch (cause) {
    editorError.value = cause instanceof Error ? cause.message : 'Não foi possível processar a imagem.'
  } finally {
    processing.value = false
  }
}

watch(() => props.portraitUrl, (next, previous) => {
  if (next !== previous && open.value) close()
})
watch(open, async (isOpen) => {
  if (!isOpen) {
    releaseSource()
    return
  }
  await nextTick()
  if (cropViewport.value && resizeObserver) resizeObserver.observe(cropViewport.value)
})
watch(() => props.error, (value) => { if (value) editorError.value = value })
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(([entry]) => {
    if (entry) viewportSize.value = entry.contentRect.width
  })
  if (cropViewport.value) resizeObserver.observe(cropViewport.value)
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  releaseSource()
})
</script>

<template>
  <button
    type="button"
    aria-label="Gerenciar portrait do agente"
    class="group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--color-border)] bg-[#221b28] text-2xl font-bold text-white/60 focus-visible:outline-2 focus-visible:outline-primary"
    @click="open = true"
  >
    <img v-if="portraitUrl" :src="portraitUrl" alt="Portrait do agente" class="size-full object-cover" />
    <span v-else aria-hidden="true">＋</span>
    <span class="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-center text-[9px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{{ portraitUrl ? 'Editar' : 'Adicionar' }}</span>
  </button>

  <BaseModal v-model="open" title="Portrait do agente" :close-on-backdrop="false">
    <div class="space-y-4">
      <div v-if="!sourceImage" class="flex flex-col items-center gap-3">
        <img v-if="portraitUrl" :src="portraitUrl" alt="Portrait atual" class="size-32 rounded object-cover" />
        <p v-else class="text-sm text-[var(--color-text-secondary)]">Nenhum portrait cadastrado.</p>
        <label class="cursor-pointer rounded-md border border-[var(--color-border)] px-4 py-2 text-sm hover:bg-white/5">
          {{ loadingImage ? 'Abrindo imagem…' : portraitUrl ? 'Substituir imagem' : 'Escolher imagem' }}
          <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" :disabled="busy || loadingImage" @change="chooseFile" />
        </label>
      </div>

      <template v-else>
        <p class="text-sm text-[var(--color-text-secondary)]">Arraste a imagem para ajustar o enquadramento. Use as setas do teclado quando a área estiver focada.</p>
        <div
          ref="cropViewport"
          role="img"
          aria-label="Área de recorte quadrado; arraste ou use as setas para mover a imagem"
          tabindex="0"
          class="crop-viewport mx-auto"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="stopDrag"
          @pointercancel="stopDrag"
          @keydown="moveByKeyboard"
        >
          <img :src="sourceUrl" alt="Prévia do recorte" draggable="false" class="crop-image" :style="imageStyle" />
          <div class="crop-frame" aria-hidden="true" />
        </div>
        <label class="flex flex-col gap-2 text-xs text-[var(--color-text-secondary)]">
          Zoom
          <input v-model.number="zoom" aria-label="Zoom do portrait" type="range" min="1" max="4" step="0.05" />
        </label>
        <button type="button" class="text-sm text-primary underline" :disabled="busy" @click="fileInput?.click()">Escolher outra imagem</button>
        <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" :disabled="busy || loadingImage" @change="chooseFile" />
      </template>

      <p v-if="editorError" role="alert" class="text-sm text-red-400">{{ editorError }}</p>
      <p v-else-if="busy" role="status" class="text-sm text-[var(--color-text-secondary)]">Salvando portrait…</p>

      <div class="flex flex-wrap justify-end gap-2">
        <BaseButton v-if="portraitUrl" variant="ghost" :disabled="busy" @click="emit('remove')">Remover portrait</BaseButton>
        <BaseButton variant="ghost" :disabled="busy" @click="close">Cancelar</BaseButton>
        <BaseButton v-if="sourceImage" :disabled="busy || processing" @click="confirmCrop">{{ processing ? 'Processando…' : 'Salvar portrait' }}</BaseButton>
      </div>
    </div>
  </BaseModal>
</template>

<style scoped>
@reference "../../../../assets/main.css";
.crop-viewport { @apply relative aspect-square w-full max-w-80 overflow-hidden touch-none rounded border border-[var(--color-border)] bg-black; }
.crop-viewport:focus-visible { @apply outline-2 outline-offset-2 outline-primary; }
.crop-image { @apply pointer-events-none absolute max-w-none select-none; transform: translate(-50%, -50%); }
.crop-frame { @apply pointer-events-none absolute inset-0 border border-white/80 shadow-[inset_0_0_0_9999px_rgba(0,0,0,0.18)]; }
</style>
