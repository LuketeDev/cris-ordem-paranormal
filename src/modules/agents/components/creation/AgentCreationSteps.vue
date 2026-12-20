<script setup lang="ts">
const props = defineProps<{
  activeStep: number
  steps: string[]
}>()

const emit = defineEmits<{
  select: [step: number]
}>()
</script>

<template>
  <nav aria-label="Etapas da criação" class="w-full">
    <ol class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <li v-for="(step, index) in steps" :key="step">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-md border px-3 py-3 text-left text-sm transition-colors"
          :class="
            props.activeStep === index
              ? 'border-primary bg-primary/10 text-white'
              : 'border-[var(--color-border)] bg-surface text-[var(--color-text-secondary)] hover:border-primary/60'
          "
          :aria-current="props.activeStep === index ? 'step' : undefined"
          @click="emit('select', index)"
        >
          <span
            class="flex size-6 shrink-0 items-center justify-center rounded-full border text-xs"
            :class="props.activeStep === index ? 'border-primary text-primary' : 'border-[var(--color-border)]'"
          >{{ index + 1 }}</span>
          <span>{{ step }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>
