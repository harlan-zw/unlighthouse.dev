<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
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

const learnNav = computed(() => resourcesMenu.value.find(i => i.label === 'Learn'))
const toolsNav = computed(() => resourcesMenu.value.find(i => i.label === 'Tools'))
const activeMegaMenu = ref('')
const loadedMegaMenus = ref(new Set<string>())
const mobileMenuOpen = ref(false)
const mobileTriggerRef = ref<HTMLButtonElement | null>(null)

function onMobileCloseAutoFocus(event: Event) {
  event.preventDefault()
  mobileTriggerRef.value?.focus()
}

watch(activeMegaMenu, (value) => {
  if (!value || loadedMegaMenus.value.has(value))
    return
  loadedMegaMenus.value = new Set([...loadedMegaMenus.value, value])
})

// Mount desktop mega-menus once idle after hydration so opening one renders zero new rows.
// Skip on mobile viewports where the desktop menu is hidden.
onNuxtReady(() => {
  if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
    loadedMegaMenus.value = new Set(['learn', 'tools'])
})

function isMegaMenuLoaded(value: string) {
  return loadedMegaMenus.value.has(value)
}

// Escape closes only the open menu and returns focus to its own trigger.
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
const isHomepage = computed(() => route.path === '/')

function isNavActive(value: string, to: string): boolean {
  if (value === 'get-started')
    return /^\/(?:v1\/)?(?:guide|integrations|api-doc)(?:\/|$)/.test(route.path)
  return route.path === to || route.path.startsWith(`${to}/`)
}

watch(() => route.fullPath, () => {
  mobileMenuOpen.value = false
  activeMegaMenu.value = ''
})

watch(openSearch, (isOpen) => {
  if (isOpen)
    mobileMenuOpen.value = false
})

const megaMenuItems = computed(() => [
  {
    value: 'get-started',
    label: 'Get Started',
    to: versionedDocPath('/guide/getting-started/installation', docsVersion(route.path)),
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
</script>

<template>
  <header
    class="ul-header-root"
    :class="isHomepage ? 'ul-header-root--overlay' : 'ul-header-root--page'"
  >
    <div class="ul-header-inner">
      <Logo :size="26" />

      <NavigationMenuRoot
        v-model="activeMegaMenu"
        aria-label="Primary"
        class="hidden lg:flex justify-center relative"
        :delay-duration="40"
        :unmount-on-hide="false"
      >
        <NavigationMenuList class="flex items-center gap-6">
          <NavigationMenuItem v-for="item in megaMenuItems" :key="item.value" :value="item.value">
            <template v-if="item.hasDropdown">
              <NavigationMenuTrigger as-child>
                <NuxtLink
                  :to="item.to"
                  :data-menu-trigger="item.value"
                  class="group ul-nav-link"
                  :class="{ 'ul-nav-link--active': isNavActive(item.value, item.to) }"
                >
                  <span>{{ item.label }}</span>
                  <UIcon name="i-carbon-chevron-down" class="size-3.5 opacity-60 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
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
              class="ul-nav-link"
              :class="{ 'ul-nav-link--active': isNavActive(item.value, item.to) }"
            >
              {{ item.label }}
            </NuxtLink>
          </NavigationMenuItem>
        </NavigationMenuList>

        <Teleport to="body">
          <NavigationMenuViewport
            class="fixed top-[68px] left-1/2 -translate-x-1/2 overflow-hidden bg-elevated shadow-xl rounded-xl ring-1 ring-default h-(--reka-navigation-menu-viewport-height) w-(--reka-navigation-menu-viewport-width) data-[state=closed]:hidden z-[120]"
          />
        </Teleport>
      </NavigationMenuRoot>

      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          class="ul-pill ul-pill--mono hidden lg:inline-flex"
          aria-label="Search site"
          @click="showSearch"
        >
          <UIcon name="i-carbon-search" class="size-3.5 opacity-70" aria-hidden="true" />
          <span>Search</span>
          <kbd class="ul-kbd">/</kbd>
        </button>

        <a
          href="https://github.com/harlan-zw/unlighthouse"
          target="_blank"
          rel="noopener"
          aria-label="Star Unlighthouse on GitHub"
          class="ul-pill ul-pill--mono hidden sm:inline-flex"
        >
          <UIcon name="i-carbon-logo-github" class="size-3.5" aria-hidden="true" />
          <span v-if="githubStars" class="tabular-nums">{{ githubStars }}</span>
          <span v-else>GitHub</span>
        </a>

        <ColorModeButton class="ul-icon-pill" />

        <NuxtLink
          :to="versionedDocPath('/guide/getting-started/installation', 'beta')"
          class="ul-pill-ink hidden md:inline-flex"
        >
          <span>Try v1</span>
        </NuxtLink>

        <button
          ref="mobileTriggerRef"
          type="button"
          class="ul-mobile-trigger inline-flex lg:hidden"
          :aria-expanded="mobileMenuOpen"
          aria-controls="ul-mobile-nav"
          aria-label="Toggle site navigation"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <UIcon :name="mobileMenuOpen ? 'i-carbon-close' : 'i-carbon-menu'" class="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- Mobile navigation drawer (focus-trapped dialog) -->
    <DialogRoot v-model:open="mobileMenuOpen">
      <DialogPortal>
        <DialogOverlay class="fixed inset-0 z-[110] bg-black/45 backdrop-blur-xs lg:hidden" />
        <DialogContent
          id="ul-mobile-nav"
          class="ul-mobile-drawer fixed inset-x-4 top-[76px] z-[120] flex flex-col lg:hidden focus:outline-none"
          @close-auto-focus="onMobileCloseAutoFocus"
        >
          <div class="flex items-center justify-between gap-2 pb-1">
            <DialogTitle class="text-sm font-semibold text-muted px-1">
              Menu
            </DialogTitle>
            <DialogDescription class="sr-only">
              Browse Unlighthouse documentation, guides, and performance tools.
            </DialogDescription>
            <DialogClose
              aria-label="Close site navigation"
              class="ul-icon-pill"
            >
              <UIcon name="i-carbon-close" class="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="ul-pill ul-pill--mono inline-flex flex-1 justify-between"
              @click="mobileMenuOpen = false; showSearch()"
            >
              <span class="inline-flex items-center gap-2">
                <UIcon name="i-carbon-search" class="size-4 opacity-70" aria-hidden="true" />
                <span>Search site...</span>
              </span>
              <kbd class="ul-kbd">/</kbd>
            </button>
            <NuxtLink
              :to="versionedDocPath('/guide/getting-started/installation', 'beta')"
              class="ul-pill-ink inline-flex shrink-0"
              @click="mobileMenuOpen = false"
            >
              <span>Try v1</span>
            </NuxtLink>
            <a
              href="https://github.com/harlan-zw/unlighthouse"
              target="_blank"
              rel="noopener"
              aria-label="Unlighthouse on GitHub"
              class="ul-icon-pill"
            >
              <UIcon name="i-carbon-logo-github" class="size-4" aria-hidden="true" />
            </a>
          </div>

          <nav aria-label="Mobile primary" class="flex flex-col gap-1">
            <NuxtLink
              :to="versionedDocPath('/guide/getting-started/installation', docsVersion(route.path))"
              class="ul-mobile-link"
            >
              Get Started
            </NuxtLink>
            <NuxtLink to="/glossary" class="ul-mobile-link">
              Glossary
            </NuxtLink>
            <NuxtLink to="/releases" class="ul-mobile-link">
              Releases
            </NuxtLink>
          </nav>

          <template v-for="group in mobileDocsGroups" :key="group.label">
            <div class="ul-mobile-group">
              <p class="ul-mobile-heading">
                {{ group.label }}
              </p>
              <nav :aria-label="group.label" class="flex flex-col gap-0.5">
                <template v-for="section in group.nav" :key="section.path">
                  <NuxtLink
                    v-for="child in (section.children?.length ? section.children : [section])"
                    :key="child.path"
                    :to="child.path"
                    class="ul-mobile-link"
                  >
                    {{ child.title }}
                  </NuxtLink>
                </template>
              </nav>
            </div>
          </template>

          <div v-if="learnNav?.children?.length" class="ul-mobile-group">
            <p class="ul-mobile-heading">
              Learn
            </p>
            <nav aria-label="Learn" class="flex flex-col gap-0.5">
              <NuxtLink
                v-for="item in learnNav.children"
                :key="item.to"
                :to="item.to"
                class="ul-mobile-link"
              >
                {{ item.label }}
              </NuxtLink>
            </nav>
          </div>

          <div v-if="toolsNav?.children?.length" class="ul-mobile-group">
            <p class="ul-mobile-heading">
              Tools
            </p>
            <nav aria-label="Tools" class="flex flex-col gap-0.5">
              <NuxtLink
                v-for="item in toolsNav.children"
                :key="item.to"
                :to="item.to"
                class="ul-mobile-link"
              >
                {{ item.label }}
              </NuxtLink>
            </nav>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </header>
</template>

<style scoped>
.ul-header-root {
  width: 100%;
  position: relative;
  z-index: 60;
}

.ul-header-root--overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  background: transparent;
}

.ul-header-root--page {
  position: sticky;
  top: 0;
  border-bottom: 1px solid var(--ui-border);
  background: color-mix(in srgb, var(--ui-bg) 92%, transparent);
  backdrop-filter: blur(10px);
}

.ul-header-inner {
  max-width: 90rem;
  margin-inline: auto;
  padding: 12px clamp(16px, 2.4vw, 32px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.ul-nav-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 6px 2px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ul-fg-muted, rgba(17, 19, 22, 0.74));
  border-bottom: 2px solid transparent;
  transition: color 120ms ease, border-color 120ms ease;
}

.ul-nav-link:hover,
.ul-nav-link--active,
.ul-nav-link[data-state='open'] {
  color: var(--ul-fg, #111316);
  border-bottom-color: var(--ul-fg, #111316);
}

.ul-pill {
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.78));
  color: var(--ul-fg, #111316);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ul-pill:hover {
  background: var(--ul-pill-bg-hover, #FFFFFF);
  border-color: var(--ul-pill-border-hover, rgba(17, 19, 22, 0.42));
}

.ul-pill--mono {
  font-family: var(--font-mono, 'Fira Code', monospace);
  font-size: 12.5px;
}

.ul-kbd {
  padding: 1px 6px;
  border-radius: 5px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.28));
  color: var(--ul-fg-muted, rgba(17, 19, 22, 0.74));
  font-size: 11px;
  line-height: 1.2;
}

.ul-pill-ink {
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 6px 16px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-ink-bg, #111316);
  background: var(--ul-pill-ink-bg, #111316);
  color: var(--ul-pill-ink-fg, #F2EFE8);
  font-size: 13px;
  font-weight: 700;
  transition: opacity 120ms ease, transform 120ms ease;
}

.ul-pill-ink:hover {
  opacity: 0.9;
}

.ul-icon-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.78));
  color: var(--ul-fg, #111316);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ul-mobile-trigger {
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.78));
  color: var(--ul-fg, #111316);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ul-icon-pill:hover,
.ul-mobile-trigger:hover {
  background: var(--ul-pill-bg-hover, #FFFFFF);
  border-color: var(--ul-pill-border-hover, rgba(17, 19, 22, 0.42));
}

.ul-mobile-drawer {
  padding: 14px;
  border-radius: 16px;
  border: 1px solid var(--ul-drawer-border, rgba(17, 19, 22, 0.16));
  background: var(--ul-drawer-bg, #FAF8F4);
  color: var(--ul-fg, #111316);
  box-shadow: 0 18px 40px -12px rgba(17, 19, 22, 0.24);
  gap: 12px;
  max-height: calc(100vh - 96px);
  overflow-y: auto;
}

.ul-mobile-group {
  border-top: 1px solid var(--ul-drawer-border, rgba(17, 19, 22, 0.1));
  padding-top: 10px;
}

.ul-mobile-heading {
  font-size: 12px;
  font-weight: 600;
  color: var(--ul-fg-muted, rgba(17, 19, 22, 0.74));
  padding: 0 10px 6px;
}

.ul-mobile-link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 10px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
}

.ul-mobile-link:hover {
  background: var(--ul-drawer-hover, rgba(17, 19, 22, 0.06));
}

.ul-nav-link:focus-visible,
.ul-pill:focus-visible,
.ul-pill-ink:focus-visible,
.ul-icon-pill:focus-visible,
.ul-mobile-trigger:focus-visible,
.ul-mobile-link:focus-visible {
  outline: 2px solid #10B981;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .ul-nav-link,
  .ul-pill,
  .ul-pill-ink,
  .ul-icon-pill,
  .ul-mobile-trigger {
    transition: none;
  }
}
</style>
