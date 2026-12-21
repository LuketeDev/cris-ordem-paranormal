<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Search } from '@lucide/vue'

import { AGENT_ORIGINS } from '@/modules/agents/data/origins'
import { SKILL_DEFINITIONS } from '@/modules/agents/domain/agent.types'

defineProps<{ selectedOrigin: string | null }>()

const emit = defineEmits<{
  select: [originId: string]
}>()

const query = ref('')

const visibleOrigins = computed(() => {
  const normalized = query.value.trim().toLocaleLowerCase('pt-BR')
  if (!normalized) return AGENT_ORIGINS
  return AGENT_ORIGINS.filter((origin) => origin.name.toLocaleLowerCase('pt-BR').includes(normalized))
})

function skillNames(skillIds: string[]): string {
  return skillIds.map((id) => SKILL_DEFINITIONS[id as keyof typeof SKILL_DEFINITIONS]?.name ?? id).join(' e ')
}
</script>

<template>
  <section aria-labelledby="origin-title" class="flex flex-col gap-4">
    <div>
      <h2 id="origin-title" class="text-xl font-bold">Escolha uma origem</h2>
      <p class="mt-1 text-sm text-[var(--color-text-secondary)]">
        O que seu personagem fazia antes de se envolver com o paranormal e ingressar na Ordem?
        A origem representa como a vida pregressa influencia sua carreira de investigador.
        Escolha uma origem que se encaixe com o conceito do seu personagem ou escolha aleatoriamente.
      </p>
      <p class="mt-3 text-sm text-[var(--color-text-secondary)]">
        Ao escolher uma origem, você recebe duas perícias treinadas e um poder da origem.
      </p>
      <p class="mt-3 text-sm text-[var(--color-text-secondary)]">
        Perícias concedidas serão adicionadas automaticamente. Perícias opcionais podem ser adicionadas ao agente após sua criação.
      </p>
    </div>

    <label class="flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-3">
      <Search class="size-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
      <input
        v-model="query"
        type="search"
        placeholder="Buscar"
        aria-label="Buscar origem"
        class="h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--color-text-muted)]"
      />
    </label>

    <div class="flex max-h-[min(60vh,42rem)] flex-col gap-2 overflow-y-auto pr-1">
      <details
        v-for="origin in visibleOrigins"
        :key="origin.id"
        class="group rounded-md border border-[var(--color-border-subtle)] bg-surface"
        :open="selectedOrigin === origin.id"
      >
        <summary class="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
          <ChevronDown class="size-5 shrink-0 text-purple-500 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-sm font-semibold text-white">{{ origin.name }}</span>
          <button
            type="button"
            class="rounded-sm bg-primary px-2 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-85"
            :aria-pressed="selectedOrigin === origin.id"
            @click.stop="emit('select', origin.id)"
          >
            {{ selectedOrigin === origin.id ? 'Selecionada' : 'Escolher' }}
          </button>
        </summary>

        <div class="border-t border-[var(--color-border)] px-3 pb-3 pt-2 text-sm">
          <p v-if="origin.trainedSkills.length" class="text-[var(--color-text-secondary)]">
            <span class="font-medium text-primary">Perícias treinadas:</span>
            {{ skillNames(origin.trainedSkills) }}.
          </p>
          <p v-else class="text-[var(--color-text-secondary)]">
            <span class="font-medium text-primary">Perícias treinadas:</span>
            {{ origin.skillsNote ?? 'Duas perícias à escolha do mestre.' }}
          </p>
          <p v-if="selectedOrigin === origin.id" class="mt-2 text-xs text-primary" role="status">
            Origem selecionada. As perícias concedidas serão treinadas automaticamente.
          </p>
        </div>
      </details>

      <p v-if="visibleOrigins.length === 0" class="py-6 text-center text-sm text-[var(--color-text-muted)]">
        Nenhuma origem encontrada.
      </p>
    </div>
  </section>
</template>
