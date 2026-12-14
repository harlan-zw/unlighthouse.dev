<script setup lang="ts">
export interface ToolNextLinkItem {
  id: string
  label: string
  to: string
  icon?: string
  note?: string
}

const {
  url,
  strategy,
  currentToolId,
  links,
} = defineProps<{
  url?: string
  strategy?: 'mobile' | 'desktop'
  currentToolId: string
  links: ToolNextLinkItem[]
}>()

const visibleLinks = computed(() => links.filter(link => link.id !== currentToolId))

function resolveLocation(link: ToolNextLinkItem) {
  const trimmedUrl = url?.trim()
  if (!trimmedUrl)
    return link.to
  const query: Record<string, string> = { url: trimmedUrl }
  if (strategy)
    query.strategy = strategy
  return { path: link.to, query }
}
</script>

<template>
  <nav
    v-if="visibleLinks.length > 0"
    aria-label="Next tools"
    class="rounded-xl border border-default bg-elevated p-4 space-y-2.5"
  >
    <div class="text-xs font-mono uppercase tracking-wider text-muted">
      Continue inspecting{{ url?.trim() ? ' this URL' : '' }}
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <NuxtLink
        v-for="link in visibleLinks"
        :key="link.id"
        :to="resolveLocation(link)"
        class="group inline-flex items-center gap-2 min-h-11 sm:min-h-8 rounded-full border border-default bg-default px-3.5 py-1.5 text-xs sm:text-sm font-medium text-highlighted hover:border-primary/50 hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <UIcon v-if="link.icon" :name="link.icon" class="size-4 shrink-0 text-muted group-hover:text-primary transition-colors" aria-hidden="true" />
        <span>{{ link.label }}</span>
        <span v-if="link.note" class="font-mono text-[11px] text-muted hidden sm:inline">{{ link.note }}</span>
        <UIcon name="i-carbon-arrow-right" class="size-3.5 shrink-0 text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
      </NuxtLink>
    </div>
  </nav>
</template>
