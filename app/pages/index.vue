<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-solid-home',
    ariaLabel: 'Home',
  },
})

const homepageDescription = 'Crawl your routes, run Google Lighthouse 13 across mobile and desktop, and inspect every audit in one dashboard. Free and open source.'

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
const lastCopiedCommand = ref('')
const copyFailed = ref(false)
const commandTextRef = ref<HTMLElement | null>(null)
let copyResetTimer: ReturnType<typeof setTimeout> | undefined

const isCurrentCommandCopied = computed(() => lastCopiedCommand.value === currentCommand.value && !copyFailed.value)

watch(activeRuntime, () => {
  copyFailed.value = false
})

onBeforeUnmount(() => {
  if (copyResetTimer)
    clearTimeout(copyResetTimer)
})

function selectCommandText() {
  if (!import.meta.client || !commandTextRef.value)
    return
  const range = document.createRange()
  range.selectNodeContents(commandTextRef.value)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

async function copyCurrentCommand() {
  const command = currentCommand.value
  copyFailed.value = false
  if (copyResetTimer)
    clearTimeout(copyResetTimer)

  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard API unavailable')
    await navigator.clipboard.writeText(command)
    lastCopiedCommand.value = command
    copyResetTimer = setTimeout(() => {
      if (lastCopiedCommand.value === command)
        lastCopiedCommand.value = ''
    }, 2000)
  }
  catch {
    lastCopiedCommand.value = ''
    copyFailed.value = true
    await nextTick()
    selectCommandText()
  }
}

const exploreLinks = [
  {
    title: 'Performance Tools',
    description: 'Check CrUX field data, test Core Web Vitals, and inspect HAR or Lighthouse JSON files.',
    icon: 'i-carbon-tool-box',
    to: '/tools',
  },
  {
    title: 'Learn Lighthouse',
    description: 'Practical guides on LCP, CLS, INP, and fixing Lighthouse audits.',
    icon: 'i-ph-books-duotone',
    to: '/learn-lighthouse',
  },
  {
    title: 'Integrations',
    description: 'Run Unlighthouse v1 from the CLI, CI pipelines, or an MCP-compatible agent.',
    icon: 'i-carbon-connection-signal',
    to: '/v1/integrations/cli',
  },
  {
    title: 'Web Performance Glossary',
    description: 'Plain-language definitions for Core Web Vitals and Lighthouse metrics.',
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
            <h1 class="ul-poster-giant ul-poster-line-1">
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
                  <span>See live demo</span>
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

          <div class="flex flex-col items-end gap-1.5 max-w-full">
            <button
              type="button"
              class="ul-cmd-pill"
              :aria-label="`Copy command: ${currentCommand}`"
              @click="copyCurrentCommand"
            >
              <span class="text-emerald-700 dark:text-emerald-400 font-bold" aria-hidden="true">$</span>
              <span ref="commandTextRef" class="truncate select-all">{{ currentCommand }}</span>
              <span class="ul-cmd-copy">{{ isCurrentCommandCopied ? 'Copied' : 'Copy' }}</span>
            </button>
            <p v-if="copyFailed" role="status" class="text-xs font-mono text-muted max-w-full break-all">
              Copy manually: <code class="select-all text-highlighted">{{ currentCommand }}</code>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Demo - Full width showcase -->
    <section id="demo" class="px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <div class="max-w-7xl mx-auto">
        <div class="relative">
          <!-- Browser frame -->
          <div class="relative bg-elevated rounded-2xl overflow-hidden shadow-xl ring-1 ring-default">
            <div
              class="h-[3px] w-full"
              style="background: linear-gradient(90deg, #0EA5E9 0%, #10B981 35%, #F59E0B 68%, #F43F5E 100%);"
              aria-hidden="true"
            />
            <!-- Browser chrome -->
            <div class="flex items-center gap-3 px-4 py-3 bg-muted/70 border-b border-default">
              <div class="flex gap-2" aria-hidden="true">
                <div class="w-3 h-3 rounded-full bg-rose-500/85" />
                <div class="w-3 h-3 rounded-full bg-amber-400/85" />
                <div class="w-3 h-3 rounded-full bg-emerald-500/85" />
              </div>
              <div class="flex-1 min-w-0 max-w-md mx-auto">
                <div class="bg-default border border-default rounded-full px-4 py-1 text-xs text-muted font-mono text-center truncate">
                  demo.unlighthouse.dev
                </div>
              </div>
              <NuxtLink to="https://demo.unlighthouse.dev/" external target="_blank" class="shrink-0 inline-flex items-center gap-1 text-xs font-mono font-semibold text-default hover:text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary transition-colors">
                <span>Open demo</span>
                <UIcon name="i-carbon-launch" class="size-3.5" aria-hidden="true" />
              </NuxtLink>
            </div>

            <!-- Demo iframe -->
            <div class="block w-full h-[70vh] min-h-[500px] bg-default">
              <iframe
                v-if="shouldLoadDemoFrame"
                ref="demoFrame"
                src="https://demo.unlighthouse.dev/"
                tabindex="0"
                class="block w-full h-full bg-white"
                title="Unlighthouse v1 beta demo"
              />
              <div v-else class="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
                <Logo :size="48" :show-wordmark="false" :to="false" />
                <div class="space-y-2 max-w-md">
                  <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                    Live scan
                  </p>
                  <h2 class="text-2xl sm:text-3xl font-bold tracking-tight text-highlighted">
                    Inspect a real site-wide scan
                  </h2>
                  <p class="text-muted">
                    Read-only v1 dashboard from a full scan of unlighthouse.dev.
                  </p>
                </div>
                <button type="button" class="ul-hero-pill-ink cursor-pointer" @click="loadDemo">
                  <span class="size-2 rounded-full bg-emerald-400 inline-block" aria-hidden="true" />
                  <span>Load live demo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features -->
    <section class="px-5 py-16 lg:py-20 bg-elevated/50 border-y border-default">
      <div class="max-w-6xl mx-auto">
        <div class="text-center max-w-2xl mx-auto mb-10">
          <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-2">
            Capabilities
          </p>
          <h2 class="text-2xl sm:text-3xl font-bold tracking-tight text-highlighted">
            Every route, one dashboard
          </h2>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UIcon name="i-carbon-meter-alt" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Lighthouse 13 audits
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Run Google Lighthouse across every discovered route, serially for clean timings or in parallel for speed.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-400">
                <UIcon name="i-carbon-search-locate" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Automatic URL discovery
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Find pages from your sitemap, crawl server-rendered links, or pass an explicit URL list.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
                <UIcon name="i-carbon-devices" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Mobile and desktop
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Audit both viewports in one scan and inspect mobile and desktop results side by side.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400">
                <UIcon name="i-carbon-time" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Saved scan history
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Keep SQLite scan history on disk to compare regressions without rerunning Chrome.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UIcon name="i-carbon-flow" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                CI score budgets
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Run unlighthouse-ci in CI to fail builds on regressions and export JSON or CSV reports.
            </p>
          </div>
          <div class="p-5 rounded-xl bg-elevated border border-default hover:border-accented transition-colors">
            <div class="flex items-center gap-3 mb-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-400">
                <UIcon name="i-carbon-bot" class="size-4" aria-hidden="true" />
              </div>
              <h3 class="font-semibold text-highlighted">
                Local MCP server
              </h3>
            </div>
            <p class="text-sm text-muted leading-relaxed">
              Connect Claude Code or your coding agent over MCP to run scans and inspect failing audits.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Explore -->
    <section class="px-5 py-16 lg:py-20" aria-labelledby="explore-heading">
      <div class="max-w-6xl mx-auto">
        <div class="max-w-2xl mb-8">
          <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-2">
            Guides and tools
          </p>
          <h2 id="explore-heading" class="text-2xl sm:text-3xl font-bold tracking-tight mb-3 text-highlighted">
            Improve every page
          </h2>
          <p class="text-muted">
            Go from one site-wide scan to the tools and guides that fix each audit.
          </p>
        </div>
        <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <li v-for="link in exploreLinks" :key="link.to">
            <NuxtLink
              :to="link.to"
              class="group flex h-full items-start gap-4 p-5 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors"
            >
              <div class="flex size-9 items-center justify-center rounded-lg bg-default text-primary shrink-0 group-hover:bg-primary/10 transition-colors">
                <UIcon :name="link.icon" class="size-5" aria-hidden="true" />
              </div>
              <span>
                <span class="block font-semibold mb-1 text-highlighted group-hover:text-primary transition-colors">
                  {{ link.title }}
                </span>
                <span class="block text-sm text-muted leading-relaxed">
                  {{ link.description }}
                </span>
              </span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- Stats -->
    <section class="px-5 py-16 lg:py-20 border-t border-default">
      <div class="max-w-6xl mx-auto">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
          <div class="p-6 rounded-2xl bg-elevated border border-default">
            <p class="font-mono text-xs font-semibold uppercase tracking-wider text-muted mb-2">
              npm downloads
            </p>
            <div class="text-4xl font-bold text-highlighted tabular-nums tracking-tight">
              {{ humanNumber(stats?.downloads?.averageDownloads30 || 0) }}
            </div>
            <p class="text-sm text-muted mt-1">
              average per day
            </p>
          </div>
          <div class="p-6 rounded-2xl bg-elevated border border-default">
            <p class="font-mono text-xs font-semibold uppercase tracking-wider text-muted mb-2">
              Monthly volume
            </p>
            <div class="text-4xl font-bold flex items-center gap-2.5 text-highlighted tabular-nums tracking-tight">
              <UIcon name="i-carbon-chart-line-smooth" class="size-7 text-primary shrink-0" aria-hidden="true" />
              <span>{{ humanNumber(stats?.downloads?.totalDownloads30 || 0) }}</span>
            </div>
            <p class="text-sm text-muted mt-1">
              last 30 days
            </p>
          </div>
          <div class="p-6 rounded-2xl bg-elevated border border-default">
            <p class="font-mono text-xs font-semibold uppercase tracking-wider text-muted mb-2">
              Open source
            </p>
            <div class="text-4xl font-bold flex items-center gap-2.5 text-highlighted tabular-nums tracking-tight">
              <UIcon name="i-carbon-star" class="size-7 text-amber-500 shrink-0" aria-hidden="true" />
              <span>{{ humanNumber(stats?.stars?.stars || 0) }}</span>
            </div>
            <p class="text-sm text-muted mt-1">
              GitHub stars
            </p>
          </div>
        </div>
        <LazyUnlighthouseDownloads hydrate-on-visible class="rounded-2xl border border-default bg-elevated mx-auto max-w-3xl w-full overflow-hidden" />
      </div>
    </section>

    <!-- Sponsors -->
    <section class="px-5 py-16 lg:py-20 bg-elevated/50 border-t border-default">
      <div class="max-w-6xl mx-auto">
        <div class="lg:grid grid-cols-2 gap-12">
          <div class="mb-10 lg:mb-0">
            <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-2">
              Community
            </p>
            <h2 class="text-3xl lg:text-4xl font-bold tracking-tight mb-4 text-highlighted">
              Funded by sponsors
            </h2>
            <p class="text-muted text-lg mb-6 max-w-md">
              Unlighthouse is free and MIT-licensed, maintained independently with support from GitHub Sponsors.
            </p>
            <a
              href="https://github.com/sponsors/harlan-zw"
              target="_blank"
              rel="noopener"
              class="ul-hero-pill-ink"
            >
              <span>Become a sponsor</span>
              <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
            </a>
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

@media (max-width: 960px) {
  .ul-poster-row-1 {
    display: contents;
  }

  .ul-poster-line-1 {
    order: 1;
  }

  .ul-poster-row-2 {
    order: 2;
    margin-top: 4px;
  }

  .ul-poster-notch {
    order: 3;
    max-width: 30rem;
    align-items: center;
    text-align: center;
    margin-top: 18px;
  }

  .ul-poster-actions {
    justify-content: center;
  }

  .ul-hero-bench-spacer {
    min-height: clamp(250px, 50vw, 410px);
  }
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
