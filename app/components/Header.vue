<script setup lang="ts">
import { NavigationMenuContent, NavigationMenuItem, NavigationMenuList, NavigationMenuRoot, NavigationMenuTrigger, NavigationMenuViewport } from 'reka-ui'
import { docsVersion, versionedDocPath } from '~~/utils/docs-version'
import { resourcesMenu } from '../composables/nav'

const { data: stats, execute: loadGithubStars } = useFetch('/api/github/stars', {
  key: 'github-stars-header',
  server: false,
  immediate: false,
  lazy: true,
  default: () => ({ stars: 0 }),
})

if (import.meta.client) {
  onNuxtReady(() => {
    const loadStars = () => {
      void loadGithubStars()
    }

    if (typeof window.requestIdleCallback === 'function')
      window.requestIdleCallback(loadStars, { timeout: 3000 })
    else
      window.setTimeout(loadStars, 1500)
  })
}

const githubStars = computed(() => {
  const stars = stats.value?.stars || 0
  return stars
    ? Intl.NumberFormat('en', { notation: 'compact', compactDisplay: 'short' }).format(stars)
    : ''
})

const navigation = inject<any>('navigation')
const { open: openSearch } = useContentSearch()

function showSearch() {
  openSearch.value = true
}

const learnNav = computed(() => resourcesMenu.value.find(i => i.label === 'Learn'))
const toolsNav = computed(() => resourcesMenu.value.find(i => i.label === 'Tools'))
const activeMegaMenu = ref('')
const loadedMegaMenus = ref(new Set<string>())

watch(activeMegaMenu, (value) => {
  if (!value || loadedMegaMenus.value.has(value))
    return
  loadedMegaMenus.value = new Set([...loadedMegaMenus.value, value])
})

// The menus mount once the page is idle after hydration, so opening one only
// shows rows that already exist. A hover before idle still mounts its menu.
onNuxtReady(() => {
  loadedMegaMenus.value = new Set(['learn', 'tools'])
})

function isMegaMenuLoaded(value: string) {
  return loadedMegaMenus.value.has(value)
}

// The menus stay mounted, and Reka keeps one dismissable layer per menu. The
// last layer, Tools, hears every Escape on the page, and its handler closes a
// menu and focuses the Tools trigger, even when no menu is open. Escape now
// acts only on the open menu, and focus returns to that menu's own trigger.
function onMenuEscape(event: KeyboardEvent, value: string): void {
  const open = activeMegaMenu.value
  if (open === value)
    return
  event.preventDefault()
  if (!open)
    return
  activeMegaMenu.value = ''
  document.querySelector<HTMLElement>(`[data-menu-trigger="${open}"]`)?.focus()
}

const route = useRoute()

const megaMenuItems = computed(() => [
  {
    value: 'get-started',
    label: 'Get Started',
    icon: 'i-ph:book-open-duotone',
    to: versionedDocPath('/guide/getting-started/installation', docsVersion(route.path)),
  },
  {
    value: 'learn',
    label: 'Learn',
    icon: 'i-heroicons-academic-cap',
    to: '/learn-lighthouse',
    hasDropdown: true,
  },
  {
    value: 'tools',
    label: 'Tools',
    icon: 'i-heroicons-wrench-screwdriver',
    to: '/tools',
    hasDropdown: true,
  },
])

// Group docs navigation for mobile — use children to avoid redundant parent labels
const mobileDocsGroups = computed(() => {
  const nav = toValue(navigation)
  if (!nav?.length)
    return []
  const childrenOf = (prefix: string) => nav.find((n: any) => n.path?.startsWith(prefix))?.children || []
  return [
    {
      label: 'User Guide',
      nav: childrenOf('/guide'),
    },
    {
      label: 'Integrations',
      nav: childrenOf('/integrations'),
    },
    {
      label: 'API',
      nav: childrenOf('/api-doc'),
    },
  ].filter(g => g.nav.length)
})
</script>

<template>
  <UHeader
    :to="undefined"
    :menu="{
      title: 'Site navigation',
      description: 'Browse guides, Learn articles, and tools.',
    }"
    :ui="{
      root: 'border-none bg-transparent pt-2 mb-3 px-5 h-auto',
      container: 'max-w-[1452px] lg:bg-white/3 lg:border border-default lg:dark:bg-gray-900/10 mx-auto py-0 px-0 lg:px-5 sm:px-0 rounded-lg',
    }"
  >
    <template #left>
      <Logo />
    </template>

    <template #default>
      <!--
        The menus must open the moment a pointer or key asks. Reka waits 200ms
        before opening by default; 40ms still ignores a pointer that only
        passes over the bar. The menus stay mounted, so opening one only shows
        it and never renders its rows on the interaction that INP measures.
      -->
      <NavigationMenuRoot v-model="activeMegaMenu" aria-label="Primary" class="hidden lg:flex justify-center relative py-2" :delay-duration="40" :unmount-on-hide="false">
        <NavigationMenuList class="flex items-center gap-0.5">
          <NavigationMenuItem v-for="item in megaMenuItems" :key="item.value" :value="item.value">
            <template v-if="item.hasDropdown">
              <NavigationMenuTrigger as-child>
                <NuxtLink
                  :to="item.to"
                  :data-menu-trigger="item.value"
                  class="group relative flex items-center gap-1.5 font-medium text-sm px-2.5 py-1.5 before:absolute before:z-[-1] before:rounded-md before:inset-x-px before:inset-y-0 data-[state=open]:before:bg-elevated data-[state=open]:text-highlighted before:transition-colors transition-colors"
                >
                  <UIcon :name="item.icon" class="shrink-0 size-4 opacity-50 group-hover:opacity-80 group-data-[state=open]:opacity-90 transition-opacity" />
                  {{ item.label }}
                </NuxtLink>
              </NavigationMenuTrigger>
              <NavigationMenuContent
                class="absolute top-0 left-0 w-auto data-[state=closed]:hidden"
                @escape-key-down="onMenuEscape($event, item.value)"
              >
                <LazyLearnMenu v-if="item.value === 'learn' && isMegaMenuLoaded(item.value)" />
                <LazyToolMenu v-else-if="item.value === 'tools' && isMegaMenuLoaded(item.value)" />
              </NavigationMenuContent>
            </template>

            <NuxtLink
              v-else
              :to="item.to"
              class="group relative flex items-center gap-1.5 font-medium text-sm px-2.5 py-1.5 before:absolute before:z-[-1] before:rounded-md before:inset-x-px before:inset-y-0 before:transition-colors transition-colors"
            >
              <UIcon :name="item.icon" class="shrink-0 size-4 opacity-50 group-hover:opacity-80 transition-opacity" />
              {{ item.label }}
            </NuxtLink>
          </NavigationMenuItem>
        </NavigationMenuList>

        <Teleport to="body">
          <NavigationMenuViewport
            class="fixed top-[60px] left-1/2 -translate-x-1/2 overflow-hidden bg-elevated shadow-xl rounded-md ring-1 ring-[var(--ui-border-accented)] h-(--reka-navigation-menu-viewport-height) w-(--reka-navigation-menu-viewport-width) data-[state=closed]:hidden z-[100]"
          />
        </Teleport>
      </NavigationMenuRoot>
    </template>

    <template #body>
      <div class="space-y-4">
        <!-- Mobile: Search & actions -->
        <div class="flex items-center gap-2">
          <UButton class="flex-1" variant="outline" color="neutral" @click="showSearch">
            <template #leading>
              <UIcon name="i-heroicons-magnifying-glass" class="w-4 h-4 opacity-60" />
            </template>
            Search...
            <template #trailing>
              <UKbd>/</UKbd>
            </template>
          </UButton>
          <UButton
            aria-label="Unlighthouse on GitHub"
            to="https://github.com/harlan-zw/unlighthouse"
            target="_blank"
            color="neutral"
            variant="outline"
            icon="i-carbon-logo-github"
          />
          <ColorModeButton />
        </div>

        <USeparator />

        <!-- Mobile: Docs navigation grouped -->
        <template v-for="group in mobileDocsGroups" :key="group.label">
          <!-- Nested: sections have their own children (e.g. User Guide) -->
          <template v-if="group.nav.some((s: any) => s.children?.length)">
            <template v-for="section in group.nav" :key="section.path">
              <div class="space-y-1">
                <p class="text-[11px] font-semibold text-muted uppercase tracking-wider px-2">
                  {{ `${group.label} - ${section.title}` }}
                </p>
                <nav :aria-label="`${group.label}: ${section.title}`" class="space-y-0.5">
                  <NuxtLink
                    v-for="child in (section.children || [section])"
                    :key="child.path"
                    :to="child.path"
                    class="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-default hover:bg-elevated transition-colors"
                  >
                    {{ child.title }}
                  </NuxtLink>
                </nav>
              </div>
              <USeparator />
            </template>
          </template>
          <!-- Flat: sections are leaf items (e.g. Integrations, API) -->
          <template v-else>
            <div class="space-y-1">
              <p class="text-[11px] font-semibold text-muted uppercase tracking-wider px-2">
                {{ group.label }}
              </p>
              <nav :aria-label="group.label" class="space-y-0.5">
                <NuxtLink
                  v-for="item in group.nav"
                  :key="item.path"
                  :to="item.path"
                  class="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-default hover:bg-elevated transition-colors"
                >
                  {{ item.title }}
                </NuxtLink>
              </nav>
            </div>
            <USeparator />
          </template>
        </template>

        <!-- Mobile: Learn section -->
        <div class="space-y-1">
          <p class="text-[11px] font-semibold text-muted uppercase tracking-wider px-2">
            Learn
          </p>
          <nav aria-label="Learn" class="space-y-0.5">
            <NuxtLink
              v-for="item in learnNav?.children"
              :key="item.to"
              :to="item.to"
              class="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-default hover:bg-elevated transition-colors"
            >
              <UIcon v-if="item.icon" :name="item.icon" class="w-4 h-4 opacity-60" />
              {{ item.label }}
            </NuxtLink>
          </nav>
        </div>

        <USeparator />

        <!-- Mobile: Tools section -->
        <div class="space-y-1">
          <p class="text-[11px] font-semibold text-muted uppercase tracking-wider px-2">
            Tools
          </p>
          <nav aria-label="Tools" class="space-y-0.5">
            <NuxtLink
              v-for="item in toolsNav?.children"
              :key="item.to"
              :to="item.to"
              class="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-default hover:bg-elevated transition-colors"
            >
              <UIcon v-if="item.icon" :name="item.icon" class="w-4 h-4 opacity-60" />
              {{ item.label }}
            </NuxtLink>
          </nav>
        </div>
      </div>
    </template>

    <template #right>
      <div class="flex items-center justify-end lg:-mr-1.5 ml-3 gap-2">
        <!-- Search -->
        <UContentSearchButton
          aria-label="Search site"
          icon="i-heroicons-magnifying-glass"
          label="Search site"
          :kbds="['/']"
          size="sm"
          class="cursor-pointer hidden lg:inline-flex"
        />

        <!-- GitHub stars -->
        <UTooltip text="Star on GitHub">
          <UButton
            aria-label="Star Unlighthouse on GitHub"
            class="hidden sm:flex"
            to="https://github.com/harlan-zw/unlighthouse"
            target="_blank"
            color="primary"
            variant="ghost"
          >
            <template #leading>
              <div class="flex items-center transition rounded-l py-1 space-x-1 dark:text-neutral-200">
                <UIcon name="i-carbon-star" class="w-3 h-3" />
              </div>
            </template>
            <div class="font-semibold font-mono">
              <span class="inline-block min-w-[4ch] text-right">{{ githubStars }}</span>
            </div>
          </UButton>
        </UTooltip>

        <!-- Color mode -->
        <ColorModeButton />

        <!-- GitHub link -->
        <UTooltip text="Open Unlighthouse on GitHub">
          <UButton
            aria-label="Unlighthouse on GitHub"
            to="https://github.com/harlan-zw/unlighthouse"
            target="_blank"
            color="neutral"
            variant="ghost"
            class="hidden lg:inline-flex transition opacity-85"
            icon="i-carbon-logo-github"
          />
        </UTooltip>
      </div>
    </template>
  </UHeader>
</template>
