<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'default' | 'outlined' | 'interactive'
    padding?: 'none' | 'sm' | 'md' | 'lg'
  }>(),
  {
    variant: 'default',
    padding: 'md',
  },
)
</script>

<template>
  <section
    class="min-w-0 transition-colors duration-150"
    :class="[
      {
        'bg-surface shadow-card': variant === 'default',
        'border border-border bg-surface': variant === 'outlined',
        'bg-surface shadow-card hover:bg-surface-hover': variant === 'interactive',
      },
      {
        'p-0': padding === 'none',
        'p-2': padding === 'sm',
        'p-4': padding === 'md',
        'p-6': padding === 'lg',
      },
    ]"
  >
    <slot />
  </section>
</template>
