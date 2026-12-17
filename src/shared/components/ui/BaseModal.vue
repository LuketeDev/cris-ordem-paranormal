<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    closeOnBackdrop?: boolean
  }>(),
  {
    closeOnBackdrop: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

function close() {
  emit('update:modelValue', false)
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.modelValue) {
    close()
  }
}

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeydown)
    } else {
      document.removeEventListener('keydown', handleKeydown)
    }
  },
  {
    immediate: true,
    flush: 'sync',
  },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      @click.self="closeOnBackdrop && close()"
    >
      <section
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="w-full max-w-lg border border-[var(--color-border)] bg-surface shadow-card"
      >
        <header
          class="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4"
        >
          <slot name="header">
            <h2 class="text-base font-semibold text-white">
              {{ title }}
            </h2>
          </slot>

          <button
            type="button"
            aria-label="Fechar modal"
            class="text-xl leading-none text-[var(--color-text-secondary)] hover:text-white"
            @click="close"
          >
            &times;
          </button>
        </header>

        <div class="p-5">
          <slot />
        </div>

        <footer v-if="$slots.footer" class="border-t border-[var(--color-border)] px-5 py-4">
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>
