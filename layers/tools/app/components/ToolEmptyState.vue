<script setup lang="ts">
defineProps<{
  icon: string
  message: string
  hint?: string
}>()
</script>

<template>
  <div class="px-4 py-6 sm:px-6 text-muted">
    <p class="text-sm">
      {{ message }}
    </p>
    <p v-if="hint" class="text-sm text-muted mt-1.5">
      {{ hint }}
    </p>
  </div>
</template>
