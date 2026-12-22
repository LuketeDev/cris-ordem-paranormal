<script setup lang="ts">
import { Dices, X } from '@lucide/vue'

defineProps<{
  title: string
  label: string
  expression: string
  detail: string
  total: number
}>()

const emit = defineEmits<{ dismiss: [] }>()
</script>

<template>
  <Transition
    enter-active-class="transition-all duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-3"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition-all duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-3"
  >
    <div
      class="fixed bottom-5 right-5 z-[100] w-[min(320px,calc(100vw-2rem))] border border-purple-600 bg-[#1e1e1e] shadow-2xl"
      role="status"
      aria-live="polite"
    >
      <div class="flex items-center justify-between border-b border-purple-600 px-3 py-2">
        <span class="font-bold text-white">{{ title }}</span>
        <button type="button" class="text-white transition-colors hover:text-purple-400" aria-label="Fechar resultado" @click="emit('dismiss')">
          <X class="size-5" />
        </button>
      </div>
      <div class="flex items-center gap-4 px-4 py-3">
        <Dices class="size-10 shrink-0 text-purple-600" />
        <div class="min-w-0 flex-1">
          <p class="mb-1 text-xs text-[var(--color-text-muted)]">{{ label }}</p>
          <p class="break-all text-sm text-[var(--color-text-secondary)]">{{ detail }}</p>
          <p class="text-xs text-purple-400">{{ expression }}</p>
        </div>
        <div class="text-3xl font-bold tabular-nums text-white">{{ total }}</div>
      </div>
    </div>
  </Transition>
</template>
