<script setup lang="ts">
const { title, subtitle } = defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <section class="overflow-x-clip px-3 sm:px-6 lg:px-8 pb-8" :aria-label="title">
    <div class="mx-auto max-w-7xl">
      <div class="rounded-xl overflow-hidden ring-1 ring-inset ring-default">
        <div v-if="subtitle || $slots['header-extra']" class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 sm:px-6 py-3 border-b border-default">
          <span class="text-sm font-semibold text-highlighted">{{ title }}</span>
          <slot name="header-extra" />
          <span v-if="subtitle" class="ml-auto text-xs text-muted hidden sm:inline">{{ subtitle }}</span>
        </div>

        <slot />
      </div>
    </div>
  </section>
</template>
