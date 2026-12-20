<script setup lang="ts">
import BaseButton from '@/shared/components/ui/BaseButton.vue'
import BaseInput from '@/shared/components/ui/BaseInput.vue'

const props = defineProps<{
  searchValue: string
  importing?: boolean
}>()

const emit = defineEmits<{
  'update:searchValue': [value: string | number]
  search: [query: string]
  create: []
  import: []
}>()

function handleSearch() {
  emit('search', props.searchValue.trim())
}
</script>

<template>
  <section class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
    <h1 class="shrink-0 text-2xl font-bold text-white">Meus Agentes</h1>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <form class="w-full sm:w-56" @submit.prevent="handleSearch">
        <BaseInput
          :model-value="searchValue"
          placeholder="Buscar agente..."
          variant="filled"
          type="search"
          @update:model-value="emit('update:searchValue', $event)"
        />
      </form>

      <div class="flex items-center gap-2">
        <BaseButton variant="secondary" size="md" :disabled="importing" @click="emit('import')">
          {{ importing ? 'Importando…' : 'Importar Agente' }}
        </BaseButton>

        <BaseButton variant="primary" size="md" @click="emit('create')"> Novo Agente </BaseButton>
      </div>
    </div>
  </section>
</template>
