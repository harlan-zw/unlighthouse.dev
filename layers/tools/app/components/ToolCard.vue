<script setup lang="ts">
import type { ToolColor } from '../utils/tool-colors'

withDefaults(defineProps<{
  icon: string
  title: string
  subtitle?: string
  color?: ToolColor
  maxWidth?: string
}>(), {
  maxWidth: 'max-w-4xl',
})
</script>

<template>
  <section class="overflow-x-clip px-3 sm:px-6 lg:px-8 pb-12">
    <div class="mx-auto" :class="[maxWidth]">
      <div class="bg-elevated rounded-xl sm:rounded-2xl overflow-hidden shadow-sm ring-1 ring-default">
        <div class="flex items-center gap-2 px-4 sm:px-6 py-3 border-b border-default">
          <UIcon :name="icon" class="size-4 text-muted shrink-0" aria-hidden="true" />
          <span class="text-sm font-semibold text-highlighted">{{ title }}</span>
          <slot name="header-extra" />
          <span v-if="subtitle" class="ml-auto text-xs font-mono text-muted hidden sm:inline">{{ subtitle }}</span>
        </div>

        <slot />
      </div>
    </div>
  </section>
</template>
