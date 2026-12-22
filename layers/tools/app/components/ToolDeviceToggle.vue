<script setup lang="ts">
defineProps<{
  disabled?: boolean
  showLabels?: boolean
}>()

const model = defineModel<'mobile' | 'desktop'>({ default: 'mobile' })
</script>

<template>
  <div role="group" aria-label="Audit device" class="ul-segments !flex-nowrap">
    <button
      type="button"
      aria-label="Mobile audit"
      :aria-pressed="model === 'mobile'"
      :disabled="disabled"
      @click="model = 'mobile'"
    >
      <UIcon name="i-carbon-mobile" class="w-5 h-5" />
      <span v-if="showLabels">Mobile</span>
    </button>
    <button
      type="button"
      aria-label="Desktop audit"
      :aria-pressed="model === 'desktop'"
      :disabled="disabled"
      @click="model = 'desktop'"
    >
      <UIcon name="i-carbon-laptop" class="w-5 h-5" />
      <span v-if="showLabels">Desktop</span>
    </button>
  </div>
</template>
