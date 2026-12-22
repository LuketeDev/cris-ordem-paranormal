<script setup lang="ts">
const navigation = [
  { label: 'AGENTES', to: '/agentes' },
  { label: 'AMEAÇAS', to: '/ameacas' },
  { label: 'HABILIDADES', to: '/habilidades' },
  { label: 'ITENS', to: '/itens' },
  { label: 'RITUAIS', to: '/rituais' },
]
</script>

<template>
  <header class="relative z-10 min-h-16 bg-[var(--color-header)]">
    <div
      class="mx-auto flex min-h-16 max-w-[var(--content-max-width)] flex-wrap items-center justify-between gap-x-4 px-4"
    >
      <RouterLink to="/agentes" class="text-xl font-bold tracking-wider text-white">
        C.R.I.S.
      </RouterLink>

      <nav class="flex min-h-12 w-full items-center justify-between gap-2 overflow-x-auto sm:w-auto sm:gap-5">
        <RouterLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.to"
          class="flex min-h-11 shrink-0 items-center border-b-2 border-transparent px-1 text-[10px] font-semibold tracking-wide text-[var(--color-text-secondary)] transition-colors hover:text-white sm:text-xs"
          active-class="!border-primary !text-primary"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="hidden w-16 sm:block" />
    </div>

    <div class="flex h-[2px] w-full">
      <div class="flex-1 bg-red-500" />
      <div class="flex-1 bg-orange-400" />
      <div class="flex-1 bg-yellow-400" />
      <div class="flex-1 bg-green-500" />
      <div class="flex-1 bg-cyan-400" />
      <div class="flex-1 bg-blue-500" />
      <div class="flex-1 bg-purple-500" />
    </div>
  </header>
</template>
