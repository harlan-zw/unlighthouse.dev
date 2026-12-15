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
          <span class="truncate">{{ activeMatch?.tool.label || 'Performance Tools' }}</span>
        </button>

        <NuxtLink
          to="/tools"
          class="inline-flex items-center shrink-0 min-h-11 text-sm text-muted hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded-md"
        >
          All {{ totalTools }} tools
        </NuxtLink>
      </div>
    </div>

    <!-- Desktop sidebar and main content shell -->
    <div class="lg:flex lg:gap-16 lg:max-w-(--ui-container) lg:mx-auto lg:px-6">
      <SectionSidebar>
        <NuxtLink
          to="/tools"
          class="flex items-center gap-2 px-2.5 py-1.5 mb-3 rounded-md text-sm font-semibold text-highlighted hover:text-primary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
        >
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
            <div class="flex items-center gap-2 px-2.5 mb-1 text-sm font-semibold text-highlighted">
              <span>{{ group.label }}</span>
            </div>

            <ul class="space-y-0.5">
              <li v-for="tool in group.tools" :key="tool.id">
                <NuxtLink
                  :to="buildToolSidebarLocation(tool, route.query)"
                  :aria-current="isActiveTool(tool.to) ? 'page' : undefined"
                  class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm leading-snug transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                  :class="isActiveTool(tool.to)
                    ? 'ul-sidebar-item-active'
                    : 'text-muted hover:text-highlighted hover:bg-(--ui-bg-control)/70'"
                >
                  <span class="truncate">{{ tool.label }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </nav>
      </SectionSidebar>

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
              <div class="flex items-center gap-2 px-2 mb-1 text-sm font-semibold text-highlighted">
                <span>{{ group.label }}</span>
              </div>

              <ul class="space-y-0.5">
                <li v-for="tool in group.tools" :key="tool.id">
                  <NuxtLink
                    :to="buildToolSidebarLocation(tool, route.query)"
                    :aria-current="isActiveTool(tool.to) ? 'page' : undefined"
                    class="flex items-center gap-2.5 min-h-11 px-3 rounded-lg text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                    :class="isActiveTool(tool.to)
                      ? 'ul-sidebar-item-active'
                      : 'text-muted hover:text-highlighted hover:bg-(--ui-bg-control)/70'"
                  >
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
