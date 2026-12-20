<script setup lang="ts">
import { ATTRIBUTE_IDS, type AgentAttributes, type AttributeId } from '@/modules/agents/domain/agent.types'

defineProps<{
  attributes: AgentAttributes
  pointsAvailable: number
}>()

const emit = defineEmits<{
  change: [attribute: AttributeId, change: -1 | 1]
}>()

const attributeLabels: Record<AttributeId, string> = {
  agility: 'Agilidade',
  strength: 'Força',
  intellect: 'Intelecto',
  presence: 'Presença',
  vigor: 'Vigor',
}
</script>

<template>
  <section aria-labelledby="attributes-title" class="flex flex-col gap-5">
    <div>
      <h2 id="attributes-title" class="text-xl font-bold">Distribua os atributos</h2>
      <p class="mt-1 text-sm text-[var(--color-text-secondary)]">
        Todos começam em 1. A criação permite valores de 0 a 3.
      </p>
    </div>

    <div class="flex items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-4 py-3">
      <span class="text-sm text-[var(--color-text-secondary)]">Pontos disponíveis</span>
      <strong class="text-lg text-primary" aria-live="polite">{{ pointsAvailable }}</strong>
    </div>

    <ul class="grid gap-3 sm:grid-cols-2">
      <li
        v-for="attribute in ATTRIBUTE_IDS"
        :key="attribute"
        class="flex items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-input)] px-4 py-3"
      >
        <div>
          <h3 class="font-semibold">{{ attributeLabels[attribute] }}</h3>
          <p v-if="attributes[attribute] === 0" class="mt-1 text-xs text-primary">
            Valor 0 concede 1 ponto adicional.
          </p>
        </div>
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="flex size-9 items-center justify-center rounded border border-[var(--color-border)] text-lg hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
            :aria-label="`Diminuir ${attributeLabels[attribute]}`"
            :disabled="attributes[attribute] === 0"
            @click="emit('change', attribute, -1)"
          >−</button>
          <output class="min-w-5 text-center text-lg font-bold" :aria-label="`${attributeLabels[attribute]}: ${attributes[attribute]}`">
            {{ attributes[attribute] }}
          </output>
          <button
            type="button"
            class="flex size-9 items-center justify-center rounded border border-[var(--color-border)] text-lg hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
            :aria-label="`Aumentar ${attributeLabels[attribute]}`"
            :disabled="attributes[attribute] === 3 || pointsAvailable === 0"
            @click="emit('change', attribute, 1)"
          >+</button>
        </div>
      </li>
    </ul>
    <p class="text-xs text-[var(--color-text-muted)]">
      Reduzir um atributo de 1 para 0 libera um ponto extra. Apenas um atributo pode ficar em 0.
    </p>
  </section>
</template>
