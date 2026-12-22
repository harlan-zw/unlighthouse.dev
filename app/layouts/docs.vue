<script lang="ts" setup>
import { docsVersion, switchDocsVersion, unversionedDocPath, versionedDocPath } from '~~/utils/docs-version'

const route = useRoute()
const navOpen = ref(false)
const version = computed(() => docsVersion(route.path))
const isGlossary = computed(() => route.path.startsWith('/glossary'))
const { data: versionPaths } = await useAsyncData('docs-version-paths', async () => {
  const [stable, beta] = await Promise.all([
    queryCollection('root').select('path').all(),
    queryCollection('beta').select('path').all(),
  ])
  return [
    ...stable,
    ...beta,
  ].map(page => page.path)
}, {
  default: () => [],
  // Real docs pages are prerendered at build time; skip loading both collection
  // indexes on live Worker SSR requests (which only reach this layout on 404s).
  server: import.meta.dev || import.meta.prerender,
})
prerenderRoutes(versionPaths.value || [])

function changeVersion(value: unknown) {
  if (value === 'stable' || value === 'beta')
    return navigateTo(switchDocsVersion(route.path, value, versionPaths.value || []))
}
const versions = [
  { label: '0.x stable', value: 'stable' },
  { label: 'v1 beta', value: 'beta' },
]
const versionAriaLabel = computed(() => `Documentation version: ${versions.find(v => v.value === version.value)?.label || version.value}`)
const navigation = inject<Ref<any[]>>('navigation')

watch(() => route.path, () => {
  navOpen.value = false
})

const subSectionLinks = computed(() => {
  if (!navigation?.value?.length)
    return []

  return [
    {
      label: 'User Guide',
      to: navigation.value.find(m => m.path.endsWith('/guide'))?.children?.[0]?.children?.[0]?.path || versionedDocPath('/guide/getting-started/installation', version.value),
      active: unversionedDocPath(route.path).startsWith('/guide'),
    },
    {
      label: 'Integrations',
      icon: 'i-carbon-plug',
      to: navigation.value.find(m => m.path.endsWith('/integrations'))?.children?.[0]?.path || versionedDocPath('/integrations/cli', version.value),
      active: unversionedDocPath(route.path).startsWith('/integrations'),
    },
    {
      label: 'API',
      icon: 'i-carbon-code',
      to: navigation.value.find(m => m.path.endsWith('/api-doc'))?.children?.[0]?.path || versionedDocPath('/api-doc', version.value),
      active: unversionedDocPath(route.path).startsWith('/api-doc'),
    },
  ].filter(i => !!i.to)
})

const mobileNavLabel = computed(() => isGlossary.value
  ? 'Glossary'
  : subSectionLinks.value.find(link => link.active)?.label || 'Documentation')
</script>

<template>
  <div>
    <div class="h-14 border-b border-(--ui-border) lg:hidden">
      <div class="relative px-5 flex h-full justify-between items-center gap-3 w-full">
        <button type="button" :aria-label="`${mobileNavLabel} navigation`" :aria-expanded="navOpen" class="min-h-11 min-w-0 text-sm font-medium text-highlighted lg:hidden flex items-center gap-2 cursor-pointer" @click="navOpen = true">
          <UIcon name="i-carbon-menu" class="size-5 shrink-0 text-muted" aria-hidden="true" />
          <span class="truncate sm:hidden">{{ mobileNavLabel }}</span>
        </button>
        <div class="hidden sm:flex h-full text-sm gap-4 flex-1">
          <div v-for="item in subSectionLinks" :key="item.to">
            <NuxtLink
              :class="item.active ? 'group relative h-full flex items-center text-highlighted font-semibold' : 'group relative h-full flex items-center font-medium text-muted hover:text-highlighted'"
              :to="item.to"
            >
              {{ item.label }}
              <div :class="item.active ? 'absolute bottom-0 h-[2px] w-full bg-inverted' : 'absolute bottom-0 h-[2px] w-full group-hover:bg-accented'" />
            </NuxtLink>
          </div>
        </div>
        <USelect v-if="!isGlossary" :model-value="version" :items="versions" value-key="value" :aria-label="versionAriaLabel" class="w-32 shrink-0" :ui="{ base: 'min-h-11' }" @update:model-value="changeVersion" />
      </div>
    </div>
    <div class="lg:flex lg:gap-16 lg:max-w-(--ui-container) lg:mx-auto lg:px-6">
      <SectionSidebar>
        <USelect v-if="!isGlossary" :model-value="version" :items="versions" value-key="value" :aria-label="versionAriaLabel" class="w-full mb-3" :ui="{ base: 'min-h-9' }" @update:model-value="changeVersion" />
        <nav aria-label="Documentation sections" class="mb-4 pb-4 border-b border-default space-y-0.5">
          <NuxtLink
            v-for="item in subSectionLinks"
            :key="item.to"
            :to="item.to"
            class="block px-2.5 py-1.5 rounded-lg text-sm transition-colors"
            :class="item.active ? 'ul-sidebar-section-active' : 'text-muted hover:text-highlighted'"
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
        <DocsSidebarHeader />
      </SectionSidebar>
      <div class="min-w-0 flex-1 px-5 lg:px-0 pb-20">
        <slot />
      </div>
    </div>
    <UDrawer v-model:open="navOpen">
      <template #content>
        <div class="px-5">
          <USelect v-if="!isGlossary" :model-value="version" :items="versions" value-key="value" :aria-label="versionAriaLabel" class="w-full mt-5" @update:model-value="changeVersion" />
          <div class="space-y-2 mb-3 mt-5 px-5">
            <div class="flex gap-2 justify-center flex-wrap">
              <NuxtLink
                v-for="item in subSectionLinks"
                :key="item.to"
                :to="item.to"
                :class="item.active ? 'text-highlighted font-semibold' : 'text-muted'"
                class="inline-flex items-center min-h-11 px-3 text-sm"
              >
                {{ item.label }}
              </NuxtLink>
            </div>
          </div>
          <DocsSidebarHeader />
          <USeparator class="mb-5" />
        </div>
      </template>
    </UDrawer>
  </div>
</template>
