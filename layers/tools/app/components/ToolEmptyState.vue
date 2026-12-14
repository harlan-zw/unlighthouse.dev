<script setup lang="ts">
defineProps<{
  icon: string
  message: string
  hint?: string
}>()
</script>

<template>
  <div class="p-8 text-center text-muted">
    <p class="text-base text-highlighted font-medium">
      {{ message }}
    </p>
    <p v-if="hint" class="text-sm text-muted mt-1.5">
      {{ hint }}
    </p>
  </div>
</template>
