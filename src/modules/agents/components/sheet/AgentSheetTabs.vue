<script setup lang="ts">
defineProps<{ activeTab: string }>()
const emit = defineEmits<{ select: [tab: string] }>()

const tabs = [
  { id: 'attributes', label: 'Atributos / Perícias' },
  { id: 'combat', label: 'Combate' },
  { id: 'inventory', label: 'Inventário' },
  { id: 'abilities', label: 'Habilidades' },
  { id: 'rituals', label: 'Rituais' },
  { id: 'description', label: 'Descrição' },
]
</script>

<template>
  <nav aria-label="Seções da ficha" class="overflow-x-auto border-b border-[var(--color-border)]">
    <div class="flex min-w-max gap-1" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-label="tab.label"
        :aria-selected="activeTab === tab.id"
        :class="activeTab === tab.id
          ? 'border-primary text-white'
          : 'border-transparent text-[var(--color-text-secondary)] hover:text-white'"
        class="border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:px-4"
        @click="emit('select', tab.id)"
      >{{ tab.label }}</button>
    </div>
  </nav>
</template>
