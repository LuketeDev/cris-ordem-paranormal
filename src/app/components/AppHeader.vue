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
  <header class="relative z-10 h-16 bg-[var(--color-header)]">
    <div
      class="mx-auto flex h-full max-w-[var(--content-max-width)] items-center justify-between px-4"
    >
      <RouterLink to="/agentes" class="text-xl font-bold tracking-wider text-white">
        C.R.I.S.
      </RouterLink>

      <nav class="flex h-full items-center gap-8">
        <RouterLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.to"
          class="flex h-full items-center border-b-2 border-transparent text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] transition-colors hover:text-white"
          active-class="!border-primary !text-primary"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="w-16" />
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
