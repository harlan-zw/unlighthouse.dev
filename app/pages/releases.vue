<script setup lang="ts">
import { formatTimeAgo } from '@vueuse/core'
import { markdownPlugins } from '~~/shared/markdown'
import contentComponents from '#comark-content/components'

// Release bodies render outside a content collection, so `<Markdown>` gets no
// component map and falls back to bare tags. Reuse the map `ContentRenderer`
// uses for docs pages, so release notes get the same Nuxt UI prose components.
const markdownComponents = Object.fromEntries(
  Object.entries(contentComponents as Record<string, { component: unknown }>)
    .map(([tag, entry]) => [tag, entry.component]),
)

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-home',
    ariaLabel: 'Home',
  },
})

useSeoMeta({
  title: 'Unlighthouse Release Notes and Changelog',
  description: 'Read the latest Unlighthouse release notes, improvements, fixes, and version history.',
})

defineOgImage('DocsSatori', {
  title: 'Unlighthouse Releases',
  description: 'Latest release notes, improvements, fixes, and version history.',
  headline: 'Changelog',
})

const { data: releaseData } = await useFetch('/api/github/releases', {
  key: 'releases',
  query: {
    limit: 12,
  },
})

const releases = computed(() => releaseData.value?.releases.map(release => ({
  name: release.name,
  publishedAt: release.publishedAt || releaseData.value?.fetchedAt || '1970-01-01T00:00:00.000Z',
  body: release.body || '',
})) || [])

const DOT_SPLIT_RE = /(\.)/g

// credits https://github.com/antfu/releases.antfu.me/blob/main/app/components/TheItem.vue
const HighlightedVersion = defineComponent({
  props: {
    version: {
      type: String,
      required: true,
    },
  },
  setup(props) {
    return () => {
      const version = props.version
      const parts = version.split(DOT_SPLIT_RE)

      let highlightedIndex = -1
      for (let i = parts.length - 1; i >= 0; i--) {
        if (parts[i] !== '.') {
          const num = +parts[i]!
          if (!Number.isNaN(num) && num > 0) {
            highlightedIndex = i
            break
          }
        }
      }

      const mergedParts = [
        parts.slice(0, highlightedIndex),
        parts.slice(highlightedIndex).join(''),
      ]

      const colors = [
        'text-rose-700 bg-rose-500/15 dark:text-rose-300 dark:bg-rose-500/20',
        'text-emerald-700 bg-emerald-500/15 dark:text-emerald-300 dark:bg-emerald-500/20',
        'text-sky-700 bg-sky-500/15 dark:text-sky-300 dark:bg-sky-500/20',
        'text-amber-700 bg-amber-500/15 dark:text-amber-300 dark:bg-amber-500/20',
      ]
      const color = colors[Math.round(highlightedIndex / 2)] || colors[3]

      return h('span', [
        'v',
        ...mergedParts.map((part, i) => {
          if (i) {
            return h('span', { class: `${color} font-bold px-1 rounded` }, part)
          }
          return part
        }),
      ])
    }
  },
})
</script>

<template>
  <div>
    <section class="mb-10">
      <UContainer>
        <UPageHeader title="Unlighthouse Releases" description="See what has been shipping recently." />
        <div v-if="releaseData?.fetchedAt" class="mt-3 text-muted text-sm">
          Last fetched:
          {{ formatTimeAgo(new Date(releaseData.fetchedAt)) }}.
        </div>
        <div class="mt-2 text-muted text-sm">
          Please use GitHub to check for realtime updates, this list is only updated every 24 hours.
        </div>
      </UContainer>
    </section>
    <section class="mb-14">
      <UContainer>
        <ul class="space-y-5">
          <li v-for="(release, key) in releases" :key="key" class="lg:grid grid-cols-12">
            <div class="flex lg:block items-center gap-2 col-span-2 mb-2 lg:mb-0">
              <time class="text-sm text-muted" :datetime="new Date(release.publishedAt).toISOString()">{{ formatTimeAgo(new Date(release.publishedAt)) }}</time>
            </div>
            <UCard class="col-span-8 bg-elevated">
              <div class="text-2xl font-bold flex items-center gap-3 mb-4">
                <HighlightedVersion :version="release.name?.slice(1) || '1.0.0'" class="font-mono" />
                <UBadge v-if="key === 0" size="lg" variant="outline" color="primary">
                  Latest
                </UBadge>
              </div>
              <Markdown :value="release.body" :plugins="markdownPlugins" :components="markdownComponents" />
            </UCard>
          </li>
        </ul>
        <div class="mt-10 text-center text-muted text-sm">
          Please check GitHub for releases further back.
        </div>
      </UContainer>
    </section>
  </div>
</template>
