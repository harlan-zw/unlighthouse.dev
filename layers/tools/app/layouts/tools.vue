<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'
import {
  buildToolSidebarLocation,
  extractActiveToolHost,
  findToolSidebarMatch,
  toolSidebarGroups,
} from '../utils/tool-sidebar'

const route = useRoute()
const navOpen = ref(false)
const totalTools = toolCatalog.length

watch(() => route.path, () => {
  navOpen.value = false
})

const normalizedPath = computed(() => route.path.replace(/\/+$/, ''))
const activeMatch = computed(() => findToolSidebarMatch(route.path))
const activeUrlHost = computed(() => extractActiveToolHost(route.query))

function isActiveTool(to: string): boolean {
  return normalizedPath.value === to
}
</script>

<template>
  <div>
    <!-- Mobile navigation trigger bar -->
    <div class="lg:hidden h-12 border-b border-default">
      <div class="max-w-[1440px] mx-auto px-4 sm:px-6 flex h-full items-center justify-between gap-3">
        <button
          type="button"
          :aria-label="`${activeMatch?.tool.label || 'Performance Tools'} navigation`"
          :aria-expanded="navOpen"
          class="inline-flex items-center gap-2 min-h-11 min-w-0 text-sm font-medium text-highlighted cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-primary"
          @click="navOpen = true"
        >
          <UIcon name="i-carbon-menu" class="size-5 shrink-0 text-muted" aria-hidden="true" />
          <CategorySpark v-if="activeMatch" :role="activeMatch.group.spark" :size="13" />
          <span class="truncate">{{ activeMatch?.tool.label || 'Performance Tools' }}</span>
        </button>

        <NuxtLink
          to="/tools"
          class="inline-flex items-center shrink-0 min-h-11 text-xs font-mono text-muted hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded-md"
        >
          All {{ totalTools }} tools
        </NuxtLink>
      </div>
    </div>

    <!-- Desktop sidebar and main content shell -->
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 lg:flex lg:gap-8">
      <aside class="hidden lg:block w-[244px] shrink-0 border-r border-default pr-4 py-6 sticky top-[68px] self-start max-h-[calc(100vh-68px)] overflow-y-auto">
        <NuxtLink
          to="/tools"
          class="flex items-center gap-2 px-2.5 py-1.5 mb-3 rounded-md text-sm font-semibold text-highlighted hover:text-primary hover:bg-elevated transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon name="i-carbon-grid" class="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span>All {{ totalTools }} tools</span>
        </NuxtLink>

        <div
          v-if="activeUrlHost"
          class="mx-2 mb-4 px-2.5 py-1.5 rounded-md border border-default bg-elevated/60 font-mono text-[11px] text-muted truncate"
          :title="`Carrying ${activeUrlHost} across compatible tools`"
        >
          Carrying <span class="text-highlighted">{{ activeUrlHost }}</span>
        </div>

        <nav aria-label="Performance tools" class="space-y-5">
          <div v-for="group in toolSidebarGroups" :key="group.key">
            <div class="flex items-center gap-2 px-2.5 mb-1.5 text-xs font-semibold text-highlighted">
              <CategorySpark :role="group.spark" :size="13" />
              <span>{{ group.label }}</span>
            </div>

            <ul class="space-y-0.5">
              <li v-for="tool in group.tools" :key="tool.id">
                <NuxtLink
                  :to="buildToolSidebarLocation(tool, route.query)"
                  :aria-current="isActiveTool(tool.to) ? 'page' : undefined"
                  class="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[13px] leading-snug transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                  :class="isActiveTool(tool.to)
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted hover:text-highlighted hover:bg-elevated'"
                >
                  <UIcon
                    :name="tool.icon"
                    class="size-4 shrink-0"
                    :class="isActiveTool(tool.to) ? 'text-primary' : 'text-dimmed'"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ tool.label }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </nav>
      </aside>

      <div class="min-w-0 flex-1 pb-12">
        <slot />
      </div>
    </div>

    <!-- Mobile navigation drawer -->
    <UDrawer v-model:open="navOpen">
      <template #content>
        <div class="px-5 py-6 overflow-y-auto max-h-[80vh]">
          <NuxtLink
            to="/tools"
            class="flex items-center gap-2 min-h-11 px-2 text-sm font-semibold text-highlighted hover:text-primary transition-colors mb-2 rounded-md focus-visible:outline-2 focus-visible:outline-primary"
          >
            <UIcon name="i-carbon-grid" class="size-4 shrink-0 text-muted" aria-hidden="true" />
            <span>All {{ totalTools }} tools</span>
          </NuxtLink>

          <div
            v-if="activeUrlHost"
            class="mb-4 px-2.5 py-1.5 rounded-md border border-default bg-elevated/60 font-mono text-[11px] text-muted truncate"
          >
            Carrying <span class="text-highlighted">{{ activeUrlHost }}</span>
          </div>

          <nav aria-label="Mobile performance tools navigation" class="space-y-5">
            <div v-for="group in toolSidebarGroups" :key="group.key">
              <div class="flex items-center gap-2 px-2 mb-1.5 text-xs font-semibold text-highlighted">
                <CategorySpark :role="group.spark" :size="13" />
                <span>{{ group.label }}</span>
              </div>

              <ul class="space-y-0.5">
                <li v-for="tool in group.tools" :key="tool.id">
                  <NuxtLink
                    :to="buildToolSidebarLocation(tool, route.query)"
                    :aria-current="isActiveTool(tool.to) ? 'page' : undefined"
                    class="flex items-center gap-2.5 min-h-11 px-3 rounded-md text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                    :class="isActiveTool(tool.to)
                      ? 'bg-primary/10 text-primary font-medium'
                      : 'text-muted hover:text-highlighted hover:bg-elevated'"
                  >
                    <UIcon
                      :name="tool.icon"
                      class="size-4 shrink-0"
                      :class="isActiveTool(tool.to) ? 'text-primary' : 'text-dimmed'"
                      aria-hidden="true"
                    />
                    <span class="truncate">{{ tool.label }}</span>
                  </NuxtLink>
                </li>
              </ul>
            </div>
          </nav>
        </div>
      </template>
    </UDrawer>
  </div>
</template>
