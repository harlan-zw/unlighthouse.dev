<script setup lang="ts">
import type { ToolColor } from '../utils/tool-colors'

defineProps<{
  title: string
  accent: string
  description: string
  color?: ToolColor
}>()
</script>

<template>
  <section class="px-3 sm:px-6 lg:px-8 pt-8 pb-5">
    <div class="max-w-7xl mx-auto">
      <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight leading-[1.1] text-highlighted mb-3">
        {{ title }} {{ accent }}
      </h1>
      <p class="text-base text-muted max-w-2xl">
        {{ description }}
      </p>
    </div>
  </section>
</template>
