<script setup lang="ts">
import {
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuRoot,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from 'reka-ui'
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

const route = useRoute()

const isHomepage = computed(() => route.path === '/')

// On the home page the row sits on top of the hero stage.
const headerUi = computed(() => ({
  root: [
    'z-50 h-auto border-none backdrop-blur-none',
    isHomepage.value ? 'ul-topbar--stage absolute inset-x-0 top-0 bg-transparent' : 'ul-topbar relative',
  ].join(' '),
  container: 'max-w-(--ui-container) h-14 gap-3 px-4 sm:px-6 lg:px-6 lg:gap-7',
  left: 'lg:flex-none',
  center: 'hidden lg:flex min-w-0 flex-1 items-center justify-start',
  right: 'lg:flex-none',
}))

const learnNav = computed(() => resourcesMenu.value.find(i => i.label === 'Learn'))
const toolsNav = computed(() => resourcesMenu.value.find(i => i.label === 'Tools'))
const openMenu = ref('')
const loadedMegaMenus = ref(new Set<string>())

watch(openMenu, (value) => {
  if (!value || loadedMegaMenus.value.has(value))
    return
  loadedMegaMenus.value = new Set([...loadedMegaMenus.value, value])
})

// Mount desktop mega-menus once idle after hydration so opening one renders zero new rows.
onNuxtReady(() => {
  if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
    loadedMegaMenus.value = new Set(['learn', 'tools'])
})

function isMegaMenuLoaded(value: string) {
  return loadedMegaMenus.value.has(value)
}

// Escape closes only the open menu and returns focus to its own trigger.
function onMenuEscape(event: KeyboardEvent, value: string): void {
  const open = openMenu.value
  if (open === value)
    return
  event.preventDefault()
  if (!open)
    return
  openMenu.value = ''
  document.querySelector<HTMLElement>(`[data-menu-trigger="${open}"]`)?.focus()
}

function isNavActive(value: string, to: string): boolean {
  if (value === 'get-started')
    return /^\/(?:v1\/)?(?:guide|integrations|api-doc)(?:\/|$)/.test(route.path)
  return route.path === to || route.path.startsWith(`${to}/`)
}

watch(() => route.fullPath, () => {
  openMenu.value = ''
})

const megaMenuItems = computed(() => [
  {
    value: 'get-started',
    label: 'Get Started',
    to: versionedDocPath('/guide/getting-started/installation', docsVersion(route.path)),
    hasDropdown: false,
  },
  {
    value: 'learn',
    label: 'Learn',
    to: '/learn-lighthouse',
    hasDropdown: true,
  },
  {
    value: 'tools',
    label: 'Tools',
    to: '/tools',
    hasDropdown: true,
  },
  {
    value: 'glossary',
    label: 'Glossary',
    to: '/glossary',
    hasDropdown: false,
  },
])

const mobileDocsGroups = computed(() => {
  const nav = toValue(navigation)
  if (!nav?.length)
    return []
  const childrenOf = (suffix: string) => nav.find((n: any) => n.path?.endsWith(suffix))?.children || []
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

function withTitle<T extends { label: string, to: string }>(items: T[]) {
  return items.map(m => ({
    ...m,
    title: m.label,
    path: m.to,
    children: [],
  }))
}
</script>

<template>
  <UHeader
    :menu="{ title: 'Navigation menu', description: 'Browse Unlighthouse pages' }"
    :ui="headerUi"
  >
    <template #left>
      <Logo :size="26" />
    </template>

    <template #default>
      <NavigationMenuRoot
        v-model="openMenu"
        aria-label="Primary"
        class="hidden lg:flex items-center relative"
        :delay-duration="40"
        :unmount-on-hide="false"
      >
        <NavigationMenuList class="flex items-center gap-0.5">
          <NavigationMenuItem v-for="item in megaMenuItems" :key="item.value" :value="item.value">
            <template v-if="item.hasDropdown">
              <NavigationMenuTrigger as-child class="nav-item group">
                <NuxtLink
                  :to="item.to"
                  :data-current="isNavActive(item.value, item.to) || undefined"
                  :data-menu-trigger="item.value"
                >
                  <span>{{ item.label }}</span>
                  <UIcon
                    name="i-carbon-chevron-down"
                    class="size-3 text-(--ui-text-dimmed) transition-transform group-data-[state=open]:rotate-180"
                    aria-hidden="true"
                  />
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
              class="nav-item"
              :data-current="isNavActive(item.value, item.to) || undefined"
            >
              {{ item.label }}
            </NuxtLink>
          </NavigationMenuItem>
        </NavigationMenuList>

        <Teleport to="body">
          <NavigationMenuViewport
            class="absolute top-14 left-[max(0.5rem,calc((100vw-var(--ui-container))/2+0.5rem))] overflow-hidden rounded-xl bg-(--ui-bg-control) border border-(--ui-border) shadow-xl h-(--reka-navigation-menu-viewport-height) w-(--reka-navigation-menu-viewport-width) data-[state=closed]:hidden z-[100]"
          />
        </Teleport>
      </NavigationMenuRoot>
      <button type="button" class="ul-topbar-search ml-auto max-w-56 h-9" aria-label="Search site" @click="showSearch">
        <UIcon name="i-carbon-search" class="size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate text-left">Search</span>
        <kbd class="hidden rounded border border-default px-1.5 py-0.5 font-mono text-[11px] leading-none lg:inline-block" aria-hidden="true">/</kbd>
      </button>
    </template>

    <template v-if="!isHomepage" #bottom>
      <div class="px-4 pb-3 sm:px-6 lg:hidden">
        <button type="button" class="ul-topbar-search w-full h-11" aria-label="Search site" @click="showSearch">
          <UIcon name="i-carbon-search" class="size-4 shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate text-left">Search</span>
          <kbd class="hidden rounded border border-default px-1.5 py-0.5 font-mono text-[11px] leading-none lg:inline-block" aria-hidden="true">/</kbd>
        </button>
      </div>
    </template>

    <template #body>
      <div class="space-y-6 font-sans text-sm">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-2 rounded-full border border-default bg-(--ui-bg-control) px-4 py-2.5 text-sm text-muted hover:text-highlighted transition-colors cursor-pointer"
          aria-label="Search site"
          @click="showSearch"
        >
          <span class="inline-flex items-center gap-2">
            <UIcon name="i-carbon-search" class="size-4" aria-hidden="true" />
            <span>Search docs &amp; tools...</span>
          </span>
          <kbd class="rounded border border-default px-1.5 py-0.5 font-mono text-[11px]">/</kbd>
        </button>

        <div>
          <div class="text-(--ui-text) text-sm font-medium mb-3 pb-2 border-b border-(--ui-border)">
            Navigation
          </div>
          <UContentNavigation :navigation="withTitle(megaMenuItems)" :ui="{ link: 'min-h-11 py-2.5' }" />
        </div>

        <div v-if="learnNav?.children?.length">
          <div class="text-(--ui-text) text-sm font-medium mb-3 pb-2 border-b border-(--ui-border)">
            Learn Lighthouse
          </div>
          <UContentNavigation :navigation="withTitle(learnNav.children)" :ui="{ link: 'min-h-11 py-2.5' }" />
        </div>

        <div v-if="toolsNav?.children?.length">
          <div class="text-(--ui-text) text-sm font-medium mb-3 pb-2 border-b border-(--ui-border)">
            Tools
          </div>
          <UContentNavigation :navigation="withTitle(toolsNav.children)" :ui="{ link: 'min-h-11 py-2.5' }" />
        </div>

        <div v-for="group in mobileDocsGroups" :key="group.label">
          <div class="text-(--ui-text) text-sm font-medium mb-3 pb-2 border-b border-(--ui-border)">
            {{ group.label }}
          </div>
          <UContentNavigation :navigation="group.nav" :ui="{ link: 'min-h-11 py-2.5' }" />
        </div>

        <div class="border-t border-(--ui-border) pt-4 flex items-center justify-between gap-3">
          <ColorModeButton verbose class="text-muted hover:text-highlighted" />
          <NuxtLink
            :to="versionedDocPath('/guide/getting-started/installation', 'beta')"
            class="inline-flex items-center justify-center rounded-full bg-inverted text-inverted px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Try v1
          </NuxtLink>
        </div>
      </div>
    </template>

    <template #right>
      <div class="flex items-center justify-end min-[360px]:ml-2 gap-1">
        <UButton
          to="https://github.com/harlan-zw/unlighthouse"
          external
          target="_blank"
          icon="i-carbon-logo-github"
          aria-label="Star Unlighthouse on GitHub"
          color="neutral"
          variant="ghost"
          size="sm"
          class="hidden min-h-9 sm:inline-flex"
        >
          <span v-if="githubStars" class="font-mono text-xs tabular-nums">{{ githubStars }}</span>
        </UButton>

        <ColorModeButton
          class="max-sm:hidden min-h-9"
        />

        <NuxtLink
          :to="versionedDocPath('/guide/getting-started/installation', 'beta')"
          class="inline-flex items-center justify-center rounded-full bg-inverted text-inverted px-3.5 min-h-11 lg:min-h-9 text-sm font-semibold whitespace-nowrap hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Try v1
        </NuxtLink>
      </div>
    </template>
  </UHeader>
</template>

<style scoped>
/* Words-only nav bar: the active section keeps a quiet fill and reads in ink. */
.nav-item {
  position: relative;
  display: inline-flex;
  min-height: 2.5rem;
  align-items: center;
  white-space: nowrap;
  gap: 0.3rem;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  color: var(--ui-text-muted);
  font-family: var(--font-sans);
  font-size: 0.9375rem;
  font-weight: 500;
  transition: color 120ms ease, background-color 120ms ease;
}

.nav-item:hover,
.nav-item[data-state='open'] {
  background: var(--ui-bg-muted);
  color: var(--ui-text-highlighted);
}

.nav-item[data-current] {
  color: var(--ui-text-highlighted);
  font-weight: 600;
}

.nav-item:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .nav-item {
    transition: none;
  }
}
</style>
