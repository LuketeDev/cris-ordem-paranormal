<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number
    label?: string
    placeholder?: string
    type?: 'text' | 'number' | 'email' | 'password' | 'search'
    variant?: 'underline' | 'filled'
    hint?: string
    error?: string
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    min?: number
    max?: number
    step?: number
    id?: string
    autocomplete?: string
  }>(),
  {
    modelValue: '',
    type: 'text',
    variant: 'underline',
    disabled: false,
    readonly: false,
    required: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
}>()

const inputId = computed(() => props.id ?? `input-${Math.random().toString(36).slice(2, 9)}`)

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement

  emit(
    'update:modelValue',
    props.type === 'number' && target.value !== '' ? Number(target.value) : target.value,
  )
}
</script>

<template>
  <div class="flex w-full flex-col gap-1">
    <label
      v-if="label"
      :for="inputId"
      class="text-xs font-medium text-[var(--color-text-secondary)]"
    >
      {{ label }}
      <span v-if="required" class="text-primary">*</span>
    </label>

    <input
      :id="inputId"
      :type="type"
      :autocomplete="autocomplete"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :min="min"
      :max="max"
      :step="step"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined"
      class="w-full min-w-0 text-sm text-[var(--color-text-primary)] outline-none transition-colors placeholder:text-[var(--color-text-muted)] disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        {
          'border-b border-[var(--color-border)] bg-transparent px-1 py-2 focus:border-primary':
            variant === 'underline',

          'rounded-md border border-transparent bg-[var(--color-input)] px-3 py-2 focus:border-primary':
            variant === 'filled',

          '!border-red-500': error,
          'cursor-not-allowed': readonly,
        },
      ]"
      @input="handleInput"
    />

    <p v-if="error" :id="`${inputId}-error`" class="text-xs text-red-400">
      {{ error }}
    </p>

    <p v-else-if="hint" :id="`${inputId}-hint`" class="text-xs text-[var(--color-text-muted)]">
      {{ hint }}
    </p>
  </div>
</template>
