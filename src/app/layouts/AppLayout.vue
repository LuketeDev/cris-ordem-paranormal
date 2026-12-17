<script setup lang="ts">
import AppHeader from '../components/AppHeader.vue'
</script>

<template>
  <div class="min-h-screen bg-background text-white">
    <AppHeader />

    <main class="mx-auto w-full max-w-[var(--content-max-width)] px-4 py-8">
      <RouterView />
    </main>
  </div>
</template>
