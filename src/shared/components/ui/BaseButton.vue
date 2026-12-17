<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost'
    size?: 'sm' | 'md'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
  },
)
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50"
    :class="[
      {
        'bg-primary text-white hover:brightness-110 active:brightness-90': variant === 'primary',

        'border border-primary text-primary hover:bg-primary/10': variant === 'secondary',

        'text-[var(--color-text-secondary)] hover:bg-surface-hover hover:text-white':
          variant === 'ghost',
      },
      {
        'rounded-sm px-2 py-1 text-xs': size === 'sm',
        'rounded-md px-4 py-2 text-sm': size === 'md',
      },
    ]"
  >
    <slot />
  </button>
</template>
