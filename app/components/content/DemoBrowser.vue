<script setup lang="ts">
defineProps<{
  url?: string
  status?: 'idle' | 'loading' | 'complete'
  label?: string
}>()
</script>

<template>
  <div class="rounded-lg border border-default overflow-hidden bg-default">
    <!-- Machined viewport header -->
    <div class="flex items-center gap-2.5 px-3 py-2 bg-elevated border-b border-default">
      <div class="flex-1 min-w-0 flex items-center gap-2 bg-default border border-default rounded-md px-2.5 py-1 text-xs text-muted font-mono">
        <UIcon name="i-carbon-globe" class="size-3.5 text-dimmed shrink-0" aria-hidden="true" />
        <span class="truncate">{{ url ?? 'example.com' }}</span>
      </div>
      <div v-if="status" class="flex items-center gap-1.5 text-xs shrink-0">
        <span
          class="size-2 rounded-full"
          :class="status === 'loading' ? 'bg-warning animate-pulse motion-reduce:animate-none' : status === 'complete' ? 'bg-success' : 'bg-[var(--ui-border-accented)]'"
        />
        <span class="text-muted">{{ status === 'loading' ? 'Loading' : status === 'complete' ? 'Loaded' : 'Ready' }}</span>
      </div>
      <span v-else class="text-xs font-mono text-dimmed shrink-0">
        {{ label ?? 'Simulation' }}
      </span>
    </div>

    <!-- Content area -->
    <div class="relative bg-default">
      <slot />
    </div>
  </div>
</template>
