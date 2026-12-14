<script lang="ts" setup>
const route = useRoute()
const navOpen = ref(false)

interface NavItem {
  path: string
  title: string
  icon?: string
  to?: string
  children?: NavItem[]
}

interface NavSection {
  key: string
  label: string
  icon: string
  items: NavItem[]
}

const sectionConfig = {
  'core-web-vitals': {
    label: 'Core Web Vitals',
    icon: 'i-carbon-meter',
    paths: ['core-web-vitals', 'lcp', 'cls', 'inp'],
  },
  'audits': {
    label: 'Lighthouse Audits',
    icon: 'i-carbon-task-complete',
    paths: ['accessibility', 'seo', 'best-practices'],
  },
  'automation': {
    label: 'Automation',
    icon: 'i-carbon-settings-adjust',
    paths: [
      'lighthouse-cli',
      'lighthouse-ci',
      'playwright',
      'pagespeed-insights-api',
      'bulk-lighthouse-testing',
    ],
  },
  'comparisons': {
    label: 'Comparisons & Workflows',
    icon: 'i-carbon-compare',
    paths: [
      'lhci-vs-unlighthouse',
      'pagespeed-insights-vs-lighthouse',
      'gtmetrix-alternatives',
      'pagespeed-insights-alternatives',
      'ai-agent-lighthouse-mcp',
    ],
  },
} satisfies Record<string, { label: string, icon: string, paths: string[] }>

const itemConfig: Record<string, { icon: string, title: string }> = {
  'core-web-vitals': { icon: 'i-carbon-dashboard', title: 'Overview' },
  'lcp': { icon: 'i-carbon-image', title: 'LCP' },
  'cls': { icon: 'i-carbon-fit-to-screen', title: 'CLS' },
  'inp': { icon: 'i-carbon-touch-interaction', title: 'INP' },
  'accessibility': { icon: 'i-carbon-accessibility', title: 'Accessibility' },
  'seo': { icon: 'i-carbon-search', title: 'SEO' },
  'best-practices': { icon: 'i-carbon-checkmark-outline', title: 'Best Practices' },
  'lighthouse-cli': { icon: 'i-carbon-terminal', title: 'Lighthouse CLI' },
  'lighthouse-ci': { icon: 'i-carbon-play-outline', title: 'Lighthouse CI' },
  'playwright': { icon: 'i-carbon-bot', title: 'Playwright' },
  'pagespeed-insights-api': { icon: 'i-carbon-code', title: 'PageSpeed Insights API' },
  'bulk-lighthouse-testing': { icon: 'i-carbon-grid', title: 'Bulk Testing' },
  'lhci-vs-unlighthouse': { icon: 'i-carbon-compare', title: 'LHCI vs Unlighthouse' },
  'pagespeed-insights-vs-lighthouse': { icon: 'i-carbon-compare', title: 'PageSpeed Insights vs Lighthouse' },
  'gtmetrix-alternatives': { icon: 'i-carbon-arrows-horizontal', title: 'GTmetrix Alternatives' },
  'pagespeed-insights-alternatives': { icon: 'i-carbon-switcher', title: 'PageSpeed Insights Alternatives' },
  'ai-agent-lighthouse-mcp': { icon: 'i-carbon-bot', title: 'AI Agents & MCP' },
}

function transformLearnNav(res: any): NavSection[] {
  const rawItems = res?.[0]?.children || []

  const itemsBySegment: Record<string, any> = {}
  for (const group of rawItems) {
    const segment = group.path?.split('/').pop()
    if (segment)
      itemsBySegment[segment] = group
  }

  return Object.entries(sectionConfig).map(([key, config]) => {
    const items: NavItem[] = []

    for (const pathSegment of config.paths) {
      const raw = itemsBySegment[pathSegment]
      const cfg = itemConfig[pathSegment]
      if (!cfg)
        continue

      const item: NavItem = {
        path: raw?.path || `/learn-lighthouse/${pathSegment}`,
        title: cfg.title,
        icon: cfg.icon,
      }

      if (!raw?.children?.length || pathSegment === 'core-web-vitals' || pathSegment === 'bulk-lighthouse-testing' || pathSegment === 'lighthouse-cli') {
        item.to = item.path
        items.push(item)
        continue
      }

      const indexChild = raw.children.find((c: any) => c.path === raw.path)
      item.to = indexChild?.path || raw.path || item.path

      const children: NavItem[] = []
      for (const child of raw.children) {
        if (child.path === raw.path)
          continue
        if (child.title === 'fix' && child.children?.length) {
          for (const fixChild of child.children) {
            if (fixChild.path !== child.path) {
              children.push({
                path: fixChild.path,
                title: fixChild.title,
              })
            }
          }
        }
        else if (!child.children?.length || child.path !== raw.path) {
          children.push({
            path: child.path,
            title: child.title,
          })
        }
      }
      item.children = children
      items.push(item)
    }

    return {
      key,
      label: config.label,
      icon: config.icon,
      items,
    }
  })
}

function detectActiveSection(path: string): string {
  const segment = path.replace('/learn-lighthouse/', '').split('/')[0]
  if (!segment)
    return 'core-web-vitals'
  for (const [key, config] of Object.entries(sectionConfig)) {
    if (config.paths.includes(segment))
      return key
  }
  return 'core-web-vitals'
}

const activeSection = computed(() => detectActiveSection(route.path))

watch(() => route.path, () => {
  navOpen.value = false
})

const { data: navigation } = await useAsyncData('learn-nav', () => queryCollectionNavigation('learnLighthouse'), {
  default: () => [],
  transform: transformLearnNav,
})
provide('navigation', navigation)

const currentSectionNav = computed(() => {
  return navigation.value.find(s => s.key === activeSection.value)
})

const allSections = computed(() => navigation.value)

function isActive(path: string) {
  return route.path === path
}

function isInSection(path: string) {
  return route.path.startsWith(path)
}

const breadcrumbs = useBreadcrumbItems({
  rootSegment: '/learn-lighthouse',
  overrides: computed(() => {
    let currItem: NavItem | undefined
    let currParent: NavItem | undefined
    let currSection: NavSection | undefined
    for (const section of navigation.value) {
      for (const item of section.items) {
        if (item.path === route.path || item.to === route.path) {
          currItem = item
          currSection = section
          break
        }
        if (item.children) {
          const child = item.children.find(c => c.path === route.path)
          if (child) {
            currItem = child
            currParent = item
            currSection = section
            break
          }
        }
      }
    }
    return [
      { icon: 'i-carbon-book', label: 'Learn Lighthouse' },
      currSection
        ? { label: currSection.label }
        : false,
      currParent
        ? { label: currParent.title, to: currParent.to || currParent.path }
        : false,
      { label: currItem?.title || '' },
    ] as (false | { label: string, icon?: string, to?: string })[]
  }),
})
</script>

<template>
  <div>
    <!-- Mobile navigation trigger bar -->
    <div class="lg:hidden h-12 border-b border-default">
      <div class="max-w-[1400px] px-5 mx-auto flex h-full items-center justify-between gap-3">
        <button
          type="button"
          :aria-label="`${currentSectionNav?.label || 'Learn Lighthouse'} navigation`"
          class="inline-flex items-center gap-2 min-h-11 text-sm font-medium text-highlighted cursor-pointer"
          @click="navOpen = true"
        >
          <UIcon name="i-carbon-menu" class="size-5 text-muted" aria-hidden="true" />
          <span>{{ currentSectionNav?.label || 'Learn Lighthouse' }}</span>
        </button>
        <NuxtLink to="/learn-lighthouse" class="inline-flex items-center min-h-11 text-xs font-mono text-muted hover:text-highlighted">
          All guides
        </NuxtLink>
      </div>
    </div>

    <div class="relative mb-20 px-5">
      <div class="max-w-[1400px] mx-auto lg:pt-5 relative">
        <UPage :ui="{ left: 'lg:col-span-3 xl:col-span-2', center: 'col-span-5 lg:col-span-7 xl:col-span-8' }">
          <template #left>
            <UPageAside class="max-w-[280px]">
              <div class="ul-sidebar-card flex flex-col mt-4">
                <NuxtLink
                  to="/learn-lighthouse"
                  class="flex items-center gap-2 mb-3 px-2.5 py-1.5 text-sm font-semibold text-highlighted hover:text-primary transition-colors"
                >
                  <UIcon name="i-carbon-book" class="size-4 text-muted" aria-hidden="true" />
                  <span>Learn Lighthouse</span>
                </NuxtLink>

                <!-- Section Switcher -->
                <div class="mb-3 pb-3 border-b border-default space-y-1">
                  <NuxtLink
                    v-for="section in allSections"
                    :key="section.key"
                    :to="section.items[0]?.to || section.items[0]?.path"
                    class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-all duration-150"
                    :class="[
                      activeSection === section.key
                        ? 'ul-sidebar-section-active'
                        : 'text-toned hover:text-highlighted hover:bg-default/80',
                    ]"
                  >
                    <UIcon
                      :name="section.icon"
                      class="size-4 shrink-0"
                      :class="activeSection === section.key ? 'text-[#34D399] dark:text-[#047857]' : 'text-dimmed'"
                      aria-hidden="true"
                    />
                    <span class="truncate">{{ section.label }}</span>
                  </NuxtLink>
                </div>

                <!-- Current Section Navigation -->
                <nav v-if="currentSectionNav" aria-label="Section" class="space-y-1">
                  <template v-for="item in currentSectionNav.items" :key="item.path">
                    <NuxtLink
                      v-if="!item.children?.length"
                      :to="item.to || item.path"
                      class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-all duration-150"
                      :class="[
                        isActive(item.to || item.path)
                          ? 'ul-sidebar-item-active'
                          : 'text-toned hover:text-highlighted hover:bg-default/70',
                      ]"
                    >
                      <UIcon
                        :name="item.icon!"
                        class="size-4 shrink-0"
                        :class="isActive(item.to || item.path) ? 'text-primary' : 'text-dimmed'"
                        aria-hidden="true"
                      />
                      <span>{{ item.title }}</span>
                    </NuxtLink>

                    <div v-else>
                      <NuxtLink
                        v-if="item.to"
                        :to="item.to"
                        class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-all duration-150"
                        :class="[
                          isActive(item.to)
                            ? 'ul-sidebar-item-active'
                            : isInSection(item.path)
                              ? 'text-highlighted font-medium'
                              : 'text-toned hover:text-highlighted hover:bg-default/70',
                        ]"
                      >
                        <UIcon
                          :name="item.icon!"
                          class="size-4 shrink-0"
                          :class="isInSection(item.path) ? 'text-primary' : 'text-dimmed'"
                          aria-hidden="true"
                        />
                        <span>{{ item.title }}</span>
                      </NuxtLink>

                      <div
                        v-if="isInSection(item.path)"
                        class="ml-4 pl-3 mt-1 mb-2 border-l border-default space-y-0.5"
                      >
                        <NuxtLink
                          v-for="child in item.children"
                          :key="child.path"
                          :to="child.path"
                          class="block px-2.5 py-1 text-[13px] rounded-md transition-colors"
                          :class="[
                            isActive(child.path)
                              ? 'ul-sidebar-item-active'
                              : 'text-muted hover:text-highlighted hover:bg-default/70',
                          ]"
                        >
                          {{ child.title }}
                        </NuxtLink>
                      </div>
                    </div>
                  </template>
                </nav>
              </div>
            </UPageAside>
          </template>

          <UBreadcrumb :items="breadcrumbs" class="mt-6 lg:mt-10" />

          <slot />
        </UPage>
      </div>
    </div>

    <UDrawer v-model:open="navOpen">
      <template #content>
        <div class="px-5 py-6 overflow-y-auto max-h-[80vh]">
          <NuxtLink
            to="/learn-lighthouse"
            class="flex items-center gap-2 min-h-11 text-sm font-semibold text-highlighted mb-3"
          >
            <UIcon name="i-carbon-book" class="size-4 text-muted" aria-hidden="true" />
            <span>Learn Lighthouse</span>
          </NuxtLink>

          <div class="grid grid-cols-1 gap-1 pb-4 mb-4 border-b border-default">
            <NuxtLink
              v-for="section in allSections"
              :key="section.key"
              :to="section.items[0]?.to || section.items[0]?.path"
              class="flex items-center gap-2.5 min-h-11 px-3 rounded-lg text-sm transition-colors"
              :class="activeSection === section.key ? 'ul-sidebar-section-active' : 'text-toned hover:text-highlighted'"
            >
              <UIcon
                :name="section.icon"
                class="size-4 shrink-0"
                :class="activeSection === section.key ? 'text-[#34D399] dark:text-[#047857]' : 'text-dimmed'"
                aria-hidden="true"
              />
              <span>{{ section.label }}</span>
            </NuxtLink>
          </div>

          <nav v-if="currentSectionNav" aria-label="Mobile section navigation" class="space-y-1">
            <template v-for="item in currentSectionNav.items" :key="item.path">
              <NuxtLink
                v-if="!item.children?.length"
                :to="item.to || item.path"
                class="flex items-center gap-2.5 min-h-11 px-3 rounded-lg text-sm"
                :class="isActive(item.to || item.path) ? 'ul-sidebar-item-active' : 'text-toned hover:text-highlighted'"
              >
                <UIcon
                  :name="item.icon!"
                  class="size-4 shrink-0"
                  :class="isActive(item.to || item.path) ? 'text-primary' : 'text-dimmed'"
                  aria-hidden="true"
                />
                <span>{{ item.title }}</span>
              </NuxtLink>

              <div v-else>
                <NuxtLink
                  v-if="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 min-h-11 px-3 rounded-lg text-sm"
                  :class="isActive(item.to) ? 'ul-sidebar-item-active' : isInSection(item.path) ? 'text-highlighted font-medium' : 'text-toned hover:text-highlighted'"
                >
                  <UIcon
                    :name="item.icon!"
                    class="size-4 shrink-0"
                    :class="isInSection(item.path) ? 'text-primary' : 'text-dimmed'"
                    aria-hidden="true"
                  />
                  <span>{{ item.title }}</span>
                </NuxtLink>

                <div
                  v-if="isInSection(item.path)"
                  class="ml-4 pl-3 mt-1 mb-2 border-l border-default space-y-0.5"
                >
                  <NuxtLink
                    v-for="child in item.children"
                    :key="child.path"
                    :to="child.path"
                    class="flex items-center min-h-11 px-2.5 text-sm rounded-md"
                    :class="isActive(child.path) ? 'ul-sidebar-item-active' : 'text-muted hover:text-highlighted'"
                  >
                    {{ child.title }}
                  </NuxtLink>
                </div>
              </div>
            </template>
          </nav>
        </div>
      </template>
    </UDrawer>
  </div>
</template>
