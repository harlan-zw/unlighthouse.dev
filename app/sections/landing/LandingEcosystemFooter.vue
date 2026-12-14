<script setup lang="ts">
interface StatsSummary {
  downloads?: {
    averageDownloads30?: number
    totalDownloads30?: number
  }
  stars?: {
    stars?: number
  }
}

interface SponsorEntry {
  login: string
  name?: string | null
  avatarUrl: string
  profileUrl: string
  websiteUrl?: string | null
  monthlyDollars: number
}

interface SponsorsPayload {
  _tag: 'available' | 'unavailable'
  tiers?: {
    top?: SponsorEntry[]
    gold?: SponsorEntry[]
  }
  ungrouped?: SponsorEntry[]
}

const props = defineProps<{
  stats?: StatsSummary | null
  sponsors?: SponsorsPayload | null
}>()

const hasDailyDownloads = computed(() => typeof props.stats?.downloads?.averageDownloads30 === 'number' && props.stats.downloads.averageDownloads30 > 0)
const hasMonthlyDownloads = computed(() => typeof props.stats?.downloads?.totalDownloads30 === 'number' && props.stats.downloads.totalDownloads30 > 0)
const hasStars = computed(() => typeof props.stats?.stars?.stars === 'number' && props.stats.stars.stars > 0)
const hasAnyStats = computed(() => hasDailyDownloads.value || hasMonthlyDownloads.value || hasStars.value)

const directoryLinks = [
  {
    title: 'Performance Tools',
    description: 'Check Chrome UX Report (CrUX) field data, inspect Core Web Vitals, and view HAR or Lighthouse JSON files.',
    icon: 'i-carbon-tool-box',
    to: '/tools',
  },
  {
    title: 'Learn Lighthouse',
    description: 'Guides on LCP, CLS, INP, and diagnosing failing Lighthouse audits.',
    icon: 'i-carbon-book',
    to: '/learn-lighthouse',
  },
  {
    title: 'v1 Documentation',
    description: 'Installation, configuration reference, CI budgets, and MCP setup.',
    icon: 'i-carbon-document',
    to: '/v1/guide/getting-started/installation',
  },
  {
    title: 'Web Performance Glossary',
    description: 'Plain-language definitions for Core Web Vitals and Lighthouse metrics.',
    icon: 'i-carbon-catalog',
    to: '/glossary',
  },
] as const

const quickInstallCmd = 'npx unlighthouse@beta --site https://example.com'
const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer)
    clearTimeout(copyTimer)
})

async function copyFooterCommand() {
  if (copyTimer)
    clearTimeout(copyTimer)
  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(quickInstallCmd)
    copyStatus.value = 'copied'
  }
  catch {
    copyStatus.value = 'failed'
  }
  copyTimer = setTimeout(() => {
    copyStatus.value = 'idle'
  }, 2000)
}
</script>

<template>
  <div class="bg-default">
    <!-- Directory: Clean 2-column hairline index -->
    <section class="px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24 pb-12" aria-labelledby="directory-heading">
      <div class="max-w-7xl mx-auto">
        <div class="max-w-2xl mb-8">
          <h2 id="directory-heading" class="text-2xl sm:text-3xl font-bold tracking-tight text-highlighted">
            Tools and documentation
          </h2>
        </div>

        <ul class="grid grid-cols-1 md:grid-cols-2 border-y border-default divide-y md:divide-y-0 divide-default">
          <li
            v-for="(item, idx) in directoryLinks"
            :key="item.to"
            class="border-default"
            :class="[
              idx >= 2 ? 'md:border-t' : '',
              idx % 2 === 1 ? 'md:border-l' : '',
            ]"
          >
            <NuxtLink
              :to="item.to"
              class="group flex items-start justify-between gap-4 p-5 sm:p-6 min-h-11 hover:bg-elevated/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              <div class="flex items-start gap-4 min-w-0">
                <UIcon :name="item.icon" class="size-5 text-muted group-hover:text-highlighted shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
                <div class="min-w-0">
                  <div class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                    {{ item.title }}
                  </div>
                  <p class="mt-1 text-sm text-muted leading-relaxed">
                    {{ item.description }}
                  </p>
                </div>
              </div>
              <UIcon name="i-carbon-arrow-right" class="size-4 text-muted group-hover:text-highlighted group-hover:translate-x-0.5 shrink-0 mt-1 transition-all" aria-hidden="true" />
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- Open-Source Proof + Sponsors: Borderless stat rail beside sponsors -->
    <section class="px-4 sm:px-6 lg:px-8 py-14 lg:py-20 border-t border-default">
      <div class="max-w-7xl mx-auto">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div class="lg:col-span-4 lg:border-r border-default lg:pr-10 space-y-6">
            <div>
              <h2 class="text-2xl sm:text-3xl font-bold tracking-tight text-highlighted">
                MIT-licensed and community funded.
              </h2>
              <p class="mt-2.5 text-sm sm:text-base text-muted leading-relaxed">
                Maintained independently with support from GitHub Sponsors.
              </p>
            </div>

            <dl v-if="hasAnyStats" class="space-y-4 pt-4 border-t border-default">
              <div v-if="hasDailyDownloads" class="flex items-baseline justify-between gap-4">
                <dt class="text-xs font-mono text-muted">
                  @unlighthouse/core / day
                </dt>
                <dd class="text-xl font-bold text-highlighted tabular-nums">
                  {{ humanNumber(stats!.downloads!.averageDownloads30!) }}
                </dd>
              </div>
              <div v-if="hasMonthlyDownloads" class="flex items-baseline justify-between gap-4">
                <dt class="text-xs font-mono text-muted">
                  @unlighthouse/core / 30d
                </dt>
                <dd class="text-xl font-bold text-highlighted tabular-nums">
                  {{ humanNumber(stats!.downloads!.totalDownloads30!) }}
                </dd>
              </div>
              <div v-if="hasStars" class="flex items-baseline justify-between gap-4">
                <dt class="text-xs font-mono text-muted">
                  GitHub stars
                </dt>
                <dd class="text-xl font-bold text-highlighted tabular-nums">
                  {{ humanNumber(stats!.stars!.stars!) }}
                </dd>
              </div>
            </dl>

            <div class="pt-1">
              <a
                href="https://github.com/sponsors/harlan-zw"
                target="_blank"
                rel="noopener"
                class="min-h-11 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                <span>Become a sponsor</span>
                <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div class="lg:col-span-8 space-y-6">
            <div v-if="sponsors?._tag === 'available'" class="space-y-6">
              <div v-if="sponsors.tiers?.top?.length">
                <h3 class="text-xs font-mono text-muted mb-3">
                  Top sponsors
                </h3>
                <div class="flex flex-wrap gap-3">
                  <NuxtLink
                    v-for="entry in sponsors.tiers.top"
                    :key="entry.login"
                    :to="entry.websiteUrl || entry.profileUrl"
                    external
                    target="_blank"
                    class="inline-flex items-center gap-2.5 min-h-11 px-2 rounded-full hover:bg-elevated transition-colors focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <NuxtImg v-bind="{ loading: 'lazy', alt: '' } satisfies { loading: 'lazy', alt: string }" width="36" height="36" :src="entry.avatarUrl" class="size-9 rounded-full" />
                    <span class="text-sm font-medium text-highlighted">{{ entry.name || entry.login }}</span>
                  </NuxtLink>
                </div>
              </div>

              <div v-if="sponsors.tiers?.gold?.length">
                <h3 class="text-xs font-mono text-muted mb-3">
                  Gold sponsors
                </h3>
                <div class="flex flex-wrap gap-2">
                  <NuxtLink
                    v-for="entry in sponsors.tiers.gold"
                    :key="entry.login"
                    :to="entry.websiteUrl || entry.profileUrl"
                    external
                    target="_blank"
                    class="inline-flex items-center justify-center min-h-11 min-w-11 rounded-full hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <NuxtImg v-bind="{ loading: 'lazy', alt: entry.name || entry.login } satisfies { loading: 'lazy', alt: string }" width="36" height="36" :src="entry.avatarUrl" class="size-9 rounded-full" />
                  </NuxtLink>
                </div>
              </div>

              <div v-if="sponsors.ungrouped?.length">
                <h3 class="text-xs font-mono text-muted mb-3">
                  Backers
                </h3>
                <div class="flex flex-wrap gap-1.5">
                  <UTooltip v-for="entry in sponsors.ungrouped" :key="entry.login" :text="entry.name || entry.login">
                    <NuxtLink
                      :to="(entry.monthlyDollars > 5 ? entry.websiteUrl : entry.profileUrl) || entry.profileUrl"
                      external
                      target="_blank"
                      class="inline-flex items-center justify-center min-h-11 min-w-11 rounded-full hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <NuxtImg v-bind="{ loading: 'lazy', alt: entry.name || entry.login } satisfies { loading: 'lazy', alt: string }" width="32" height="32" :src="entry.avatarUrl" class="size-8 rounded-full" />
                    </NuxtLink>
                  </UTooltip>
                </div>
              </div>
            </div>
            <div v-else-if="sponsors?._tag === 'unavailable'" class="text-sm text-muted">
              The sponsor list is unavailable right now. View sponsors on
              <NuxtLink to="https://github.com/sponsors/harlan-zw" external target="_blank" class="underline text-highlighted focus-visible:outline-2 focus-visible:outline-primary rounded">
                GitHub Sponsors
              </NuxtLink>.
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Closing Optical Poster Bookend -->
    <section class="px-4 sm:px-6 lg:px-8 py-20 lg:py-28 border-t border-default">
      <div class="max-w-4xl mx-auto flex flex-col items-center text-center gap-6">
        <Logo :size="48" :show-wordmark="false" :to="false" />

        <h2 class="ul-closing-poster text-highlighted">
          AUDIT EVERY ROUTE.
        </h2>

        <p class="text-base sm:text-lg text-muted max-w-lg">
          Run one command against your site to inspect every page in a local dashboard or enforce score budgets in CI.
        </p>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
          <NuxtLink
            to="/v1/guide/getting-started/installation"
            class="inline-flex items-center justify-center gap-2 min-h-11 px-6 py-2.5 rounded-full bg-inverted text-inverted text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>Try v1 beta</span>
            <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
          </NuxtLink>
          <NuxtLink
            to="/v1/guide/guides/config"
            class="inline-flex items-center justify-center gap-2 min-h-11 px-6 py-2.5 rounded-full bg-elevated text-highlighted border border-default text-sm font-semibold hover:border-accented transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>Read config docs</span>
          </NuxtLink>
        </div>

        <button
          type="button"
          class="mt-2 inline-flex items-center gap-3 min-h-11 max-w-full px-4 py-2 rounded-full bg-[#0D1016] text-[#F2EFE8] border border-white/12 font-mono text-xs sm:text-sm cursor-pointer hover:border-white/25 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          :aria-label="`Copy command: ${quickInstallCmd}`"
          @click="copyFooterCommand"
        >
          <span class="text-[#34D399] select-none">$</span>
          <span class="truncate">{{ quickInstallCmd }}</span>
          <span class="shrink-0 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold">
            {{ copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Failed' : 'Copy' }}
          </span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ul-closing-poster {
  font-family: var(--font-poster, 'Anton', sans-serif);
  font-weight: 400;
  font-size: clamp(3rem, 7.5vw, 5.75rem);
  line-height: 0.92;
  letter-spacing: -0.015em;
  text-transform: uppercase;
  transform: rotate(-1.1deg);
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  .ul-closing-poster {
    transform: none;
  }
}
</style>
