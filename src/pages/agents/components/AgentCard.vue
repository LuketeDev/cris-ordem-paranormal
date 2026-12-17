<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseCard from '@/shared/components/ui/BaseCard.vue'

const props = defineProps<{
  id: string
  name: string
  characterClass: string
  createdAt: string | Date
  portraitUrl?: string | null
}>()

const emit = defineEmits<{
  open: [id: string]
  share: [id: string]
  duplicate: [id: string]
  delete: [id: string]
}>()

const menuOpen = ref(false)

const initials = computed(() =>
  props.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join(''),
)

const formattedDate = computed(() => {
  const date = props.createdAt instanceof Date ? props.createdAt : new Date(props.createdAt)

  if (Number.isNaN(date.getTime())) {
    return 'Data indisponível'
  }

  return new Intl.DateTimeFormat('pt-BR').format(date)
})

function handleAction(action: 'share' | 'duplicate' | 'delete') {
  menuOpen.value = false

  if (action === 'share') emit('share', props.id)
  if (action === 'duplicate') emit('duplicate', props.id)
  if (action === 'delete') emit('delete', props.id)
}
</script>

<template>
  <BaseCard variant="interactive" padding="none" class="group overflow-hidden rounded-md">
    <div class="relative aspect-[16/9] overflow-hidden bg-[#181818]">
      <img
        v-if="portraitUrl"
        :src="portraitUrl"
        :alt="`Retrato de ${name}`"
        class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />

      <div
        v-else
        class="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#29212f] to-[#171717]"
      >
        <span class="text-5xl font-bold text-white/30">
          {{ initials }}
        </span>
      </div>

      <div class="absolute right-3 top-3">
        <button
          type="button"
          data-testid="agent-actions-toggle"
          aria-label="Ações do agente"
          :aria-expanded="menuOpen"
          class="flex h-9 w-9 items-center justify-center rounded-md bg-black/70 text-lg text-white transition-colors hover:bg-black"
          @click="menuOpen = !menuOpen"
        >
          ⋮
        </button>

        <div
          v-if="menuOpen"
          class="absolute right-0 top-11 z-20 min-w-40 overflow-hidden rounded-md border border-[var(--color-border)] bg-[#202020] py-1 shadow-lg"
        >
          <button
            data-testid="agent-share"
            type="button"
            class="block w-full px-4 py-2 text-left text-sm text-white hover:bg-white/10"
            @click="handleAction('share')"
          >
            Compartilhar
          </button>

          <button
            data-testid="agent-duplicate"
            type="button"
            class="block w-full px-4 py-2 text-left text-sm text-white hover:bg-white/10"
            @click="handleAction('duplicate')"
          >
            Duplicar
          </button>

          <button
            data-testid="agent-delete"
            type="button"
            class="block w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-white/10"
            @click="handleAction('delete')"
          >
            Deletar
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-3 p-4">
      <div class="min-w-0">
        <h2 class="truncate text-base font-semibold text-white">
          {{ name }}
        </h2>

        <p class="mt-1 text-sm text-[var(--color-text-secondary)]">
          {{ characterClass }}
        </p>
      </div>

      <div class="flex items-center justify-between border-t border-[var(--color-border)] pt-3">
        <span class="text-xs text-[var(--color-text-muted)]"> Criado em {{ formattedDate }} </span>

        <button
          data-testid="agent-open"
          type="button"
          class="text-sm font-medium text-primary transition-colors hover:text-[var(--color-primary-hover)]"
          @click="emit('open', id)"
        >
          Abrir ficha
        </button>
      </div>
    </div>
  </BaseCard>
</template>
