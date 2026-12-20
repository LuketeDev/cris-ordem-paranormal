<script setup lang="ts">
defineProps<{ title: string; explanation: string }>()
</script>

<template>
  <section role="tabpanel" class="rounded-md border border-dashed border-[var(--color-border)] bg-surface p-8 text-center sm:p-12">
    <h2 class="text-lg font-bold">{{ title }}</h2>
    <p class="mx-auto mt-2 max-w-lg text-sm text-[var(--color-text-secondary)]">{{ explanation }}</p>
    <p class="mt-4 text-xs text-[var(--color-text-muted)]">Esta seção ainda não está disponível.</p>
  </section>
</template>
