<script setup lang="ts">
import { useClipboard, usePreferredReducedMotion } from '@vueuse/core'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-solid-home',
    ariaLabel: 'Home',
  },
})

const homepageDescription = 'Unlighthouse finds your pages and runs Google Lighthouse across your site. Review every audit in one dashboard. Free and open source.'

useSeoMeta({
  // The title already names the brand, so skip the site name suffix.
  titleTemplate: '%s',
  title: 'Unlighthouse: Site-Wide Google Lighthouse Audits',
  description: homepageDescription,
})

defineOgImage('NuxtSeoSatori', {
  title: 'Unlighthouse',
  description: homepageDescription,
  theme: '#10b981',
})

const { data: stats } = await useFetch('/api/stats/summary.json', {
  key: 'stats-summary',
})

const { data: sponsors } = await useGitHubSponsors()

const shouldLoadDemoFrame = ref(false)
const demoFrame = ref<HTMLIFrameElement>()

async function loadDemo() {
  shouldLoadDemoFrame.value = true
  await nextTick()
  demoFrame.value?.focus()
}

const reducedMotion = usePreferredReducedMotion()

function jumpToDemo() {
  void loadDemo()
  if (import.meta.client) {
    document.getElementById('demo')?.scrollIntoView({
      behavior: reducedMotion.value === 'reduce'
        ? 'auto'
        : 'smooth',
      block: 'start',
    })
  }
}

type RuntimeId = 'cli' | 'ci' | 'mcp' | 'static'
const activeRuntime = ref<RuntimeId>('cli')

const runtimes: { id: RuntimeId, label: string, cmd: string }[] = [
  { id: 'cli', label: 'CLI', cmd: 'npx unlighthouse@beta --site https://example.com' },
  { id: 'ci', label: 'CI', cmd: 'npx --package=unlighthouse@beta unlighthouse-ci --site https://example.com --budget 80' },
  { id: 'mcp', label: 'MCP', cmd: 'npx --package=unlighthouse@beta unlighthouse-mcp --site https://example.com' },
  { id: 'static', label: 'Static report', cmd: 'npx --package=unlighthouse@beta unlighthouse-ci --site https://example.com --build-static' },
]

const currentCommand = computed(() => runtimes.find(r => r.id === activeRuntime.value)?.cmd ?? runtimes[0]!.cmd)
const { copy, copied } = useClipboard({ source: currentCommand })
const lastCopiedCommand = ref('')
const isCurrentCommandCopied = computed(() => copied.value && lastCopiedCommand.value === currentCommand.value)

async function copyCurrentCommand() {
  const command = currentCommand.value
  await copy(command)
  lastCopiedCommand.value = command
}

const exploreLinks = [
  {
    title: 'Performance Tools',
    description: 'Test Core Web Vitals, inspect reports, and diagnose page weight.',
    icon: 'i-carbon-tool-box',
    to: '/tools',
  },
  {
    title: 'Learn Lighthouse',
    description: 'Understand Lighthouse audits, metrics, and practical fixes.',
    icon: 'i-ph-books-duotone',
    to: '/learn-lighthouse',
  },
  {
    title: 'Integrations',
    description: 'Run the v1 beta from the CLI, CI, or an AI agent.',
    icon: 'i-carbon-connection-signal',
    to: '/v1/integrations/cli',
  },
  {
    title: 'Web Performance Glossary',
    description: 'Look up Core Web Vitals and Lighthouse terminology.',
    icon: 'i-carbon-book',
    to: '/glossary',
  },
] as const
</script>

<template>
  <div>
    <!-- Hero Stage -->
    <section class="ul-hero-stage">
      <img
        src="/brand/hero-stage.webp"
        alt="Five overlapping translucent glass 4-point star prisms (obsidian, cyan, emerald, amber, coral) mounted on a matte-black rail over a pale travertine bench"
        width="1344"
        height="756"
        fetchpriority="high"
        class="ul-hero-photo"
      >
      <div class="ul-hero-dark-scrim" aria-hidden="true" />

      <div class="ul-hero-inner">
        <div class="ul-poster-lockup">
          <div class="ul-poster-row-1">
            <h1 class="ul-poster-giant">
              LIGHTHOUSE FOR
              <span class="sr-only"> YOUR ENTIRE SITE.</span>
            </h1>

            <div class="ul-poster-notch">
              <p class="ul-poster-copy">
                {{ homepageDescription }}
              </p>
              <div class="ul-poster-actions">
                <NuxtLink to="/v1/guide/getting-started/installation" class="ul-hero-pill-ink">
                  <span class="size-2 rounded-full bg-emerald-400 inline-block" aria-hidden="true" />
                  <span>Try v1 beta</span>
                </NuxtLink>
                <button type="button" class="ul-hero-pill-outline" @click="jumpToDemo">
                  <span>Load v1 demo</span>
                  <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div class="ul-poster-giant ul-poster-row-2" aria-hidden="true">
            YOUR ENTIRE SITE.
          </div>
        </div>

        <div class="ul-hero-bench-spacer" aria-hidden="true" />
      </div>

      <!-- Interactive runtime + command proof strip -->
      <div class="ul-proof-strip">
        <div class="ul-proof-inner">
          <div class="flex flex-wrap items-center gap-2.5">
            <span class="text-sm font-bold text-muted">Runs in</span>
            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Unlighthouse runtimes">
              <button
                v-for="r in runtimes"
                :key="r.id"
                type="button"
                class="ul-runtime-pill"
                :class="{ 'ul-runtime-pill--active': activeRuntime === r.id }"
                :aria-pressed="activeRuntime === r.id"
                @click="activeRuntime = r.id"
              >
                {{ r.label }}
              </button>
            </div>
          </div>

          <button
            type="button"
            class="ul-cmd-pill"
            :aria-label="`Copy command: ${currentCommand}`"
            @click="copyCurrentCommand"
          >
            <span class="text-emerald-700 dark:text-emerald-400 font-bold" aria-hidden="true">$</span>
            <span class="truncate">{{ currentCommand }}</span>
            <span class="ul-cmd-copy">{{ isCurrentCommandCopied ? 'Copied' : 'Copy' }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Demo - Full width showcase -->
    <section id="demo" class="px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <div class="max-w-7xl mx-auto">
        <div class="relative">
          <!-- Browser frame -->
          <div class="relative bg-elevated rounded-2xl overflow-hidden shadow-xl ring-1 ring-default">
            <!-- Browser chrome -->
            <div class="flex items-center gap-3 px-4 py-3 bg-muted border-b border-default">
              <div class="flex gap-2" aria-hidden="true">
                <div class="w-3 h-3 rounded-full bg-red-500/85" />
                <div class="w-3 h-3 rounded-full bg-amber-400/85" />
                <div class="w-3 h-3 rounded-full bg-emerald-500/85" />
              </div>
              <div class="flex-1 min-w-0 max-w-md mx-auto">
                <div class="bg-default rounded-lg px-4 py-1.5 text-sm text-muted font-mono text-center truncate">
                  Unlighthouse v1 beta
                </div>
              </div>
              <NuxtLink to="https://unlighthouse-demo.netlify.app/" external target="_blank" class="shrink-0 text-sm text-default underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                Open demo
              </NuxtLink>
            </div>

            <!-- Demo iframe -->
            <div class="block w-full h-[70vh] min-h-[500px] bg-default">
              <iframe
                v-if="shouldLoadDemoFrame"
                ref="demoFrame"
                src="https://unlighthouse-demo.netlify.app/"
                tabindex="0"
                class="block w-full h-full bg-white"
                title="Unlighthouse v1 beta demo"
              />
              <div v-else class="flex h-full flex-col items-center justify-center gap-6 px-6 text-center">
                <UIcon name="i-carbon-dashboard" class="size-12 text-primary" aria-hidden="true" />
                <h2 class="text-2xl font-bold text-highlighted">
                  Unlighthouse v1 beta demo
                </h2>
                <p class="text-muted">
                  Explore a real scan of unlighthouse.dev. This demo is read-only.
                </p>
                <UButton size="xl" color="neutral" @click="loadDemo">
                  Load v1 demo
                </UButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features -->
    <section class="px-5 py-16 lg:py-20 bg-elevated/60 border-y border-default">
      <div class="max-w-6xl mx-auto">
        <h2 class="text-2xl font-bold mb-8 text-center text-highlighted">
          Why Unlighthouse
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UIcon name="i-carbon-meter-alt" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Lighthouse audits
              </h3>
            </div>
            <p class="text-sm text-muted">
              Run performance audits one at a time or in parallel.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <UIcon name="i-carbon-search-locate" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                URL discovery
              </h3>
            </div>
            <p class="text-sm text-muted">
              Crawl server-rendered links, use sitemaps, or supply explicit URLs.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <UIcon name="i-carbon-devices" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Mobile and desktop
              </h3>
            </div>
            <p class="text-sm text-muted">
              Run mobile and desktop audits in one scan, with separate results for each.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <UIcon name="i-carbon-time" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Scan history
              </h3>
            </div>
            <p class="text-sm text-muted">
              Reopen scans saved on your machine without starting another scan.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UIcon name="i-carbon-flow" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                CI reports
              </h3>
            </div>
            <p class="text-sm text-muted">
              Export JSON or CSV reports and check performance budgets in CI.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default">
            <div class="flex items-center gap-3 mb-2">
              <div class="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <UIcon name="i-carbon-bot" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                MCP for AI agents
              </h3>
            </div>
            <p class="text-sm text-muted">
              Connect your AI agent through MCP to run scans and read results.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Explore -->
    <section class="px-5 py-16 lg:py-20" aria-labelledby="explore-heading">
      <div class="max-w-6xl mx-auto">
        <div class="max-w-2xl mb-8">
          <h2 id="explore-heading" class="text-2xl font-bold mb-3 text-highlighted">
            Improve every page
          </h2>
          <p class="text-muted">
            Go from a site-wide audit to the tools and guidance needed to understand and fix each result.
          </p>
        </div>
        <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <li v-for="link in exploreLinks" :key="link.to">
            <NuxtLink
              :to="link.to"
              class="group flex h-full items-start gap-4 p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors"
            >
              <UIcon :name="link.icon" class="w-6 h-6 mt-0.5 text-primary shrink-0" aria-hidden="true" />
              <span>
                <span class="block font-semibold mb-1 text-highlighted group-hover:text-primary transition-colors">
                  {{ link.title }}
                </span>
                <span class="block text-sm text-muted">
                  {{ link.description }}
                </span>
              </span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- Stats -->
    <section class="px-5 py-16 lg:py-20">
      <div class="max-w-6xl mx-auto">
        <div class="flex flex-col lg:flex-row items-center justify-between gap-10 mb-10">
          <div class="text-center lg:text-left">
            <div class="text-4xl lg:text-5xl font-bold mb-2 text-highlighted tabular-nums">
              {{ humanNumber(stats?.downloads?.averageDownloads30 || 0) }}
            </div>
            <p class="text-muted">
              downloads per day
            </p>
          </div>
          <div class="flex gap-10 lg:gap-16">
            <div class="text-center">
              <div class="text-3xl lg:text-4xl font-light flex items-center gap-2 text-highlighted tabular-nums">
                <UIcon name="i-carbon-chart-line-smooth" class="w-8 h-8 text-primary" aria-hidden="true" />
                {{ humanNumber(stats?.downloads?.totalDownloads30 || 0) }}
              </div>
              <p class="text-sm text-muted mt-1">
                monthly downloads
              </p>
            </div>
            <div class="text-center">
              <div class="text-3xl lg:text-4xl font-light flex items-center gap-2 text-highlighted tabular-nums">
                <UIcon name="i-carbon-star" class="w-8 h-8 text-amber-500" aria-hidden="true" />
                {{ humanNumber(stats?.stars?.stars || 0) }}
              </div>
              <p class="text-sm text-muted mt-1">
                GitHub stars
              </p>
            </div>
          </div>
        </div>
        <LazyUnlighthouseDownloads hydrate-on-visible class="rounded-xl mx-auto max-w-2xl w-full overflow-hidden" />
      </div>
    </section>

    <!-- Sponsors -->
    <section class="px-5 py-16 lg:py-20 bg-elevated/60 border-t border-default">
      <div class="max-w-6xl mx-auto">
        <div class="lg:grid grid-cols-2 gap-12">
          <div class="mb-10 lg:mb-0">
            <h2 class="text-3xl lg:text-4xl font-bold mb-4 text-highlighted">
              Community Funded
            </h2>
            <p class="text-muted text-lg mb-6 max-w-md">
              Unlighthouse is free and open-source thanks to generous community sponsors.
            </p>
            <UButton size="lg" color="neutral" to="https://github.com/sponsors/harlan-zw">
              Become a sponsor
            </UButton>
          </div>
          <div v-if="sponsors?._tag === 'available'">
            <div v-if="sponsors.tiers.top?.length" class="mb-6">
              <h3 class="text-sm font-semibold text-muted mb-3">
                Top Sponsors
              </h3>
              <div class="flex flex-wrap gap-4">
                <NuxtLink v-for="entry in sponsors.tiers.top" :key="entry.login" :to="entry.websiteUrl || entry.profileUrl" class="flex items-center gap-2 hover:opacity-80 transition">
                  <NuxtImg v-bind="{ loading: 'lazy', alt: '' } satisfies { loading: 'lazy', alt: string }" width="40" height="40" :src="entry.avatarUrl" class="w-10 h-10 rounded-full" />
                  <span class="font-medium">{{ entry.name || entry.login }}</span>
                </NuxtLink>
              </div>
            </div>
            <div v-if="sponsors.tiers.gold?.length" class="mb-6">
              <h3 class="text-sm font-semibold text-muted mb-3">
                Gold Sponsors
              </h3>
              <div class="flex flex-wrap gap-3">
                <NuxtLink v-for="entry in sponsors.tiers.gold" :key="entry.login" :to="entry.websiteUrl || entry.profileUrl" class="hover:opacity-80 transition">
                  <NuxtImg v-bind="{ loading: 'lazy', alt: entry.name || entry.login } satisfies { loading: 'lazy', alt: string }" width="36" height="36" :src="entry.avatarUrl" class="w-9 h-9 rounded-full" />
                </NuxtLink>
              </div>
            </div>
            <div v-if="sponsors.ungrouped.length">
              <h3 class="text-sm font-semibold text-muted mb-3">
                Backers
              </h3>
              <div class="flex flex-wrap gap-2">
                <UTooltip v-for="entry in sponsors.ungrouped" :key="entry.login" :text="entry.name || entry.login">
                  <NuxtLink :to="(entry.monthlyDollars > 5 ? entry.websiteUrl : entry.profileUrl) || entry.profileUrl" class="hover:opacity-80 transition">
                    <NuxtImg v-bind="{ loading: 'lazy', alt: entry.name || entry.login } satisfies { loading: 'lazy', alt: string }" width="32" height="32" :src="entry.avatarUrl" class="w-8 h-8 rounded-full" :class="entry.monthlyDollars > 5 ? ['ring-emerald-500 ring-2'] : []" />
                  </NuxtLink>
                </UTooltip>
              </div>
            </div>
          </div>
          <div v-else-if="sponsors?._tag === 'unavailable'" class="text-muted">
            The sponsor list is unavailable right now. See it on
            <NuxtLink to="https://github.com/sponsors/harlan-zw" class="underline">
              GitHub Sponsors
            </NuxtLink>.
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ul-hero-stage {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: var(--ul-hero-bg, #DDDAD2);
  color: var(--ul-fg, #111316);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.ul-hero-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
  opacity: var(--ul-hero-photo-opacity, 1);
  pointer-events: none;
  z-index: 0;
}

.ul-hero-dark-scrim {
  position: absolute;
  inset: 0;
  opacity: var(--ul-hero-scrim-opacity, 0);
  background: linear-gradient(180deg, rgba(7, 8, 10, 0.88) 0%, rgba(7, 8, 10, 0.52) 48%, rgba(7, 8, 10, 0.24) 100%);
  pointer-events: none;
  z-index: 1;
}

.ul-hero-inner {
  position: relative;
  z-index: 5;
  width: 100%;
  max-width: 90rem;
  margin-inline: auto;
  padding: clamp(82px, 8vw, 104px) clamp(16px, 2.4vw, 32px) 0;
}

.ul-poster-lockup {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ul-poster-row-1 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: clamp(18px, 3vw, 38px);
}

.ul-poster-giant {
  font-family: var(--font-poster, 'Anton', 'Bricolage Grotesque', sans-serif);
  font-size: clamp(50px, 7.6vw, 112px);
  font-weight: 400;
  line-height: 0.9;
  letter-spacing: -0.015em;
  margin: 0;
  transform: rotate(-1.3deg);
  text-transform: uppercase;
  text-align: center;
}

.ul-poster-row-2 {
  margin-top: 8px;
}

@media (prefers-reduced-motion: reduce) {
  .ul-poster-giant {
    transform: none;
  }
}

.ul-poster-notch {
  max-width: 372px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ul-poster-copy {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.44;
  opacity: 0.9;
  margin: 0;
}

.ul-poster-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ul-hero-pill-ink {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-ink-bg, #111316);
  background: var(--ul-pill-ink-bg, #111316);
  color: var(--ul-pill-ink-fg, #F2EFE8);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  transition: opacity 120ms ease;
}

.ul-hero-pill-ink:hover {
  opacity: 0.9;
}

.ul-hero-pill-outline {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.22));
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.8));
  color: var(--ul-fg, #111316);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ul-hero-pill-outline:hover {
  background: var(--ul-pill-bg-hover, #FFFFFF);
  border-color: var(--ul-pill-border-hover, rgba(17, 19, 22, 0.44));
}

.ul-hero-bench-spacer {
  min-height: clamp(210px, 31vw, 390px);
}

.ul-proof-strip {
  position: relative;
  z-index: 10;
  background: var(--ul-strip-bg, rgba(242, 239, 232, 0.92));
  border-top: 1px solid var(--ul-strip-border, rgba(17, 19, 22, 0.14));
  border-bottom: 1px solid var(--ul-strip-border, rgba(17, 19, 22, 0.12));
  backdrop-filter: blur(10px);
}

.ul-proof-inner {
  max-width: 90rem;
  margin-inline: auto;
  padding: 12px clamp(16px, 2.4vw, 32px);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ul-runtime-pill {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.86));
  color: var(--ul-fg, #111316);
  font-family: var(--font-mono, 'Fira Code', monospace);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

@media (min-width: 640px) {
  .ul-runtime-pill {
    min-height: 36px;
    padding: 4px 13px;
  }
}

.ul-runtime-pill--active {
  background: var(--ul-pill-ink-bg, #111316);
  border-color: var(--ul-pill-ink-bg, #111316);
  color: var(--ul-pill-ink-fg, #F2EFE8);
}

.ul-cmd-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  max-width: 100%;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  background: var(--ul-cmd-bg, #FAF8F4);
  color: var(--ul-fg, #111316);
  font-family: var(--font-mono, 'Fira Code', monospace);
  font-size: 12.5px;
  cursor: pointer;
}

@media (min-width: 640px) {
  .ul-cmd-pill {
    min-height: 36px;
  }
}

.ul-cmd-copy {
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--ul-pill-ink-bg, #111316);
  color: var(--ul-pill-ink-fg, #F2EFE8);
  font-size: 11px;
  font-weight: 700;
}
</style>
