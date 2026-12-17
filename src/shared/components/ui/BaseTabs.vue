<script setup lang="ts">
export interface TabItem {
  value: string
  label: string
  disabled?: boolean
}

const props = defineProps<{
  tabs: TabItem[]
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function selectTab(tab: TabItem) {
  if (!tab.disabled) {
    emit('update:modelValue', tab.value)
  }
}

function handleKeydown(event: KeyboardEvent) {
  const enabledTabs = props.tabs.filter((tab) => !tab.disabled)

  if (!enabledTabs.length) return

  const currentIndex = enabledTabs.findIndex((tab) => tab.value === props.modelValue)

  let nextIndex = currentIndex

  switch (event.key) {
    case 'ArrowRight':
      nextIndex = (currentIndex + 1) % enabledTabs.length
      break
    case 'ArrowLeft':
      nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length
      break
    case 'Home':
      nextIndex = 0
      break
    case 'End':
      nextIndex = enabledTabs.length - 1
      break
    default:
      return
  }

  event.preventDefault()
  emit('update:modelValue', enabledTabs[nextIndex]!.value)

  const buttons = (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>(
    '[role="tab"]',
  )

  const target = Array.from(buttons).find(
    (button) => button.dataset.value === enabledTabs[nextIndex]!.value,
  )

  target?.focus()
}
</script>

<template>
  <div
    class="flex w-full items-center gap-1 overflow-x-auto border-b border-[var(--color-border)]"
    role="tablist"
    @keydown="handleKeydown"
  >
    <button
      v-for="tab in tabs"
      :key="tab.value"
      :id="`tab-${tab.value}`"
      :data-value="tab.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.value"
      :aria-controls="`panel-${tab.value}`"
      :tabindex="modelValue === tab.value ? 0 : -1"
      :disabled="tab.disabled"
      class="shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40"
      :class="
        modelValue === tab.value
          ? 'border-primary text-primary'
          : 'border-transparent text-[var(--color-text-secondary)] hover:text-white'
      "
      @click="selectTab(tab)"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
