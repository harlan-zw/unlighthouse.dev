<script setup lang="ts">
import { unversionedDocPath } from '~~/utils/docs-version'

const route = useRoute()
const filter = ref('')
const navigation = inject<Ref<any[]>>('navigation')

// Find the active pillar (guide, integrations, api-doc, glossary) and return its children
const bottom = computed(() => {
  const pillars = [
    'guide',
    'integrations',
    'api-doc',
    'glossary',
  ]
  const activePillar = pillars.find(p => unversionedDocPath(route.path).startsWith(`/${p}`))

  if (!activePillar || !navigation?.value?.length)
    return []

  const pillarNav = navigation.value.find(l => l.path.endsWith(`/${activePillar}`))
  const groups = pillarNav?.children || []
  const term = filter.value.trim().toLowerCase()
  return !term
    ? groups
    : groups.map((group: any) => ({
        ...group,
        children: group.title.toLowerCase().includes(term)
          ? group.children
          : group.children?.filter((link: any) => link.title.toLowerCase().includes(term)),
      })).filter((group: any) => group.children?.length || group.title.toLowerCase().includes(term))
})
</script>

<template>
  <div>
    <UInput v-model="filter" type="search" aria-label="Filter documentation navigation" placeholder="Filter pages" class="w-full mb-4" :ui="{ base: 'min-h-11 lg:min-h-9' }" @keydown.stop />
    <p v-if="filter && !bottom.length" role="status" class="text-sm text-muted mb-4">
      No page title matches {{ filter }}.
    </p>
    <nav aria-label="Documentation" class="flex flex-col gap-5">
      <ContentNavigation
        as="div" default-open :collapsible="true" :navigation="bottom" highlight
        :ui="{ list: 'mx-0 mt-0', listWithChildren: 'ms-0 mt-1' }"
      >
        <template #link="{ link }">
          <div
            v-if="!link.html" class="flex items-center justify-between gap-2 w-full"
            :class="link.deprecated ? 'opacity-50' : ''"
          >
            <div class="flex items-center gap-2">
              <UIcon
                v-if="link.icon" :name="link.icon"
                class="w-4 h-4 transition-all hover:brightness-50 brightness-120"
              />
              <div :class="link.children?.length ? 'text-sm font-semibold' : ''">
                {{ link.title }}
              </div>
            </div>
            <UIcon v-if="link.tag" :name="`i-logos-${link.tag}`" class="w-4 h-4" />
          </div>
          <div v-else :class="link.deprecated ? 'opacity-50' : ''">
            <UIcon v-if="link.icon" :name="link.icon" class="w-4 h-4 text-primary" />
            <div v-html="link.title" />
          </div>
          <div v-if="link.new">
            <UBadge size="sm" variant="subtle" color="success">
              New
            </UBadge>
          </div>
          <div v-else-if="link.deprecated" class="opacity-50">
            <UBadge size="sm" variant="subtle" color="neutral">
              Deprecated
            </UBadge>
          </div>
        </template>
      </ContentNavigation>
    </nav>
  </div>
</template>
