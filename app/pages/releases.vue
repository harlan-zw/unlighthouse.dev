<script setup lang="ts">
import { formatTimeAgo } from '@vueuse/core'
import { markdownPlugins } from '~~/shared/markdown'
import contentComponents from '#comark-content/components'

const markdownComponents = Object.fromEntries(
  Object.entries(contentComponents as Record<string, { component: unknown }>)
    .map(([tag, entry]) => [tag, entry.component]),
)

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-home',
    ariaLabel: 'Home',
  },
})

useSeoMeta({
  title: 'Unlighthouse Release Notes and Changelog',
  description: 'Read the latest Unlighthouse release notes, improvements, fixes, and version history.',
  ogImage: 'https://unlighthouse.dev/images/og-releases.png',
  ogImageWidth: 1200,
  ogImageHeight: 600,
  ogImageAlt: 'Unlighthouse Releases',
  twitterCard: 'summary_large_image',
  twitterImage: 'https://unlighthouse.dev/images/og-releases.png',
})

const { data: releaseData, error: releaseError } = await useFetch('/api/github/releases', {
  key: 'releases',
  query: {
    limit: 12,
  },
})

function normalizeReleaseHeadings(markdown: string): string {
  // Releases render each tag as an <h2>. Keep embedded markdown headings sequential
  // (never jumping straight to <h4>/<h5> such as changelogithub's "View changes on GitHub").
  let currentLevel = 2
  let inFence = false
  return markdown.split(/\r?\n/).map((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      return line
    }
    if (inFence)
      return line
    const match = line.match(/^(#{1,6})(\s+(?:\S.*)?)$/)
    if (!match)
      return line
    const rawLevel = match[1]!.length
    const targetLevel = Math.min(Math.max(rawLevel, 3), Math.min(currentLevel + 1, 4))
    currentLevel = targetLevel
    return `${'#'.repeat(targetLevel)}${match[2]}`
  }).join('\n')
}

const releases = computed(() => Array.isArray(releaseData.value?.releases)
  ? releaseData.value.releases.map(release => ({
      name: release.name || 'release',
      publishedAt: release.publishedAt || null,
      body: normalizeReleaseHeadings(release.body || ''),
    }))
  : [])

function formatIsoDate(iso: string) {
  return iso.slice(0, 10)
}
</script>

<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
    <header class="mb-12 flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-default">
      <div>
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-highlighted">
          Releases
        </h1>
        <p v-if="releaseData?.fetchedAt" class="mt-2 font-mono text-xs text-muted">
          Synced {{ formatTimeAgo(new Date(releaseData.fetchedAt)) }}
        </p>
      </div>

      <a
        href="https://github.com/harlan-zw/unlighthouse/releases"
        target="_blank"
        rel="noopener"
        class="min-h-11 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        <span>All releases on GitHub</span>
        <UIcon name="i-carbon-launch" class="size-3.5" aria-hidden="true" />
      </a>
    </header>

    <div v-if="releaseError" class="p-6 rounded-xl bg-error/10 border border-error/30 text-error text-sm">
      Could not load release notes right now. View releases directly on
      <a href="https://github.com/harlan-zw/unlighthouse/releases" target="_blank" rel="noopener" class="underline font-semibold">GitHub</a>.
    </div>

    <div v-else-if="releases.length === 0" class="p-8 rounded-xl bg-elevated border border-default text-center text-muted">
      No releases available yet.
    </div>

    <ol v-else class="divide-y divide-default">
      <li
        v-for="(release, idx) in releases"
        :key="release.name"
        class="py-8 first:pt-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start"
      >
        <div class="lg:col-span-3 lg:sticky lg:top-24 flex flex-wrap lg:flex-col items-baseline gap-2">
          <div class="flex items-center gap-2">
            <h2 class="font-mono text-lg font-bold text-highlighted">
              <a
                :href="`https://github.com/harlan-zw/unlighthouse/releases/tag/${release.name}`"
                target="_blank"
                rel="noopener"
                class="hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                {{ release.name }}
              </a>
            </h2>
            <span
              v-if="idx === 0"
              class="px-2 py-0.5 rounded-full bg-inverted text-inverted font-mono text-[11px] font-semibold"
            >
              Latest
            </span>
          </div>
          <time
            v-if="release.publishedAt"
            class="font-mono text-xs text-muted tabular-nums"
            :datetime="release.publishedAt"
          >
            {{ formatIsoDate(release.publishedAt) }} · {{ formatTimeAgo(new Date(release.publishedAt)) }}
          </time>
        </div>

        <div class="lg:col-span-9 rounded-2xl bg-elevated border border-default p-6">
          <Markdown :value="release.body" :plugins="markdownPlugins" :components="markdownComponents" />
        </div>
      </li>
    </ol>
  </div>
</template>
