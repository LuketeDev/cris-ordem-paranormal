<script setup lang="ts">
import { AGENT_ORIGINS } from '@/modules/agents/data/origins'

defineProps<{ selectedOrigin: string | null }>()

const emit = defineEmits<{
  select: [originId: string]
}>()
</script>

<template>
  <section aria-labelledby="origin-title" class="flex flex-col gap-5">
    <div>
      <h2 id="origin-title" class="text-xl font-bold">Escolha uma origem</h2>
      <p class="mt-1 text-sm text-[var(--color-text-secondary)]">
        A origem representa a vida do agente antes de entrar para a Ordem.
      </p>
    </div>

    <ul class="grid max-h-[min(55vh,34rem)] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="origin in AGENT_ORIGINS" :key="origin.id">
        <button
          type="button"
          class="h-full min-h-14 w-full rounded-md border px-4 py-3 text-left text-sm transition-colors"
          :class="selectedOrigin === origin.id
            ? 'border-primary bg-primary/10 text-white'
            : 'border-[var(--color-border)] bg-[var(--color-input)] text-[var(--color-text-secondary)] hover:border-primary/60 hover:text-white'"
          :aria-pressed="selectedOrigin === origin.id"
          @click="emit('select', origin.id)"
        >{{ origin.name }}</button>
      </li>
    </ul>
  </section>
</template>
