<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-compare',
    ariaLabel: 'Page Size Checker',
  },
})

const faqs = [
  {
    question: 'What is a good page size?',
    answer: 'Under 1 MB total transfer size is fast on mobile connections. Between 1 and 2 MB is typical for content-rich pages. Over 3 MB slows mobile loads significantly. Aim to keep your transfer size as lean as your content allows.',
  },
  {
    question: 'How does page size affect performance?',
    answer: 'Larger pages take longer to download (hurting LCP) and require more CPU to parse JavaScript (hurting TBT and INP). Images generally cost less CPU time than JavaScript byte-for-byte.',
  },
  {
    question: 'What is the median web page size?',
    answer: 'HTTP Archive reports a median mobile page weight around 2.5 MB and desktop around 2.8 MB, with JavaScript and images making up the largest share.',
  },
  {
    question: 'Does page size affect SEO?',
    answer: 'Indirectly, yes. Page weight affects Core Web Vitals (LCP, INP, and CLS), which Google includes among its page experience signals, and heavier pages increase crawl and bandwidth overhead.',
  },
  {
    question: 'What is the difference between transfer size and uncompressed size?',
    answer: 'Transfer size is the actual bytes sent over the network after gzip or brotli compression. Uncompressed size is the raw content before compression. Text-based resources (HTML, CSS, JS, JSON) typically compress 3 to 5x. Images are already compressed so transfer and uncompressed sizes are similar.',
  },
  {
    question: 'How do I reduce my page size?',
    answer: 'Compress images with AVIF or WebP, code-split JavaScript, remove unused CSS, enable brotli compression on your server, lazy-load below-the-fold images, and audit third-party scripts.',
  },
]

useToolSeo({
  title: 'Page Size Checker: Test Page Weight & Resource Breakdown',
  description: 'Check total transfer weight, resource breakdown, third-party script weight, unused code, and HTTP Archive percentiles for any URL.',
  faqs,
})

const { trackUse } = useToolTracking('page-size')

const loadingMessage = 'Measuring page weight with Lighthouse...'

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<PageSizeResult>('page-size', {
  title: 'Page Size',
  path: '/tools/page-size',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)

interface PageSizeResult {
  url: string
  fetchedUrl: string
  timestamp: number
  strategy: 'mobile' | 'desktop'
  performanceScore: number
  totalSize: number
  totalUncompressedSize: number
  totalRequests: number
  compressionRatio: number
  resources: Array<{ type: string, label: string, count: number, size: number }>
  largestResources: Array<{ url: string, size: number }>
  thirdPartySize: number
  thirdPartyPercent: number
  thirdPartyDomains: Array<{ entity: string, size: number, mainThreadTime: number }>
  unusedBytes: number
  unusedPercent: number
  screenshot: { data: string, width: number, height: number } | null
}

interface PageWeightResult {
  fetchedUrl: string
  totalUncompressedSize: number
  totalRequests: number
  groups: Array<{ type: string, count: number, size: number }>
  largestResources: Array<{ url: string, size: number, type: string }>
  complete: boolean
  discovered: number
  measured: number
  absent: number
}

/**
 * The fast pass, read straight off the wire while Lighthouse runs.
 *
 * It answers in a second or two where the audit takes around 25, so the
 * breakdown is on screen almost immediately. Lighthouse still owns the
 * transfer figure, the score and everything derived from the audit, and takes
 * over these panels the moment it lands.
 */
const fastResult = ref<PageWeightResult | null>(null)
/**
 * One generation per analyze run. A fast pass that started for URL A must not
 * land after the visitor has already submitted URL B, or A's breakdown would
 * render as B's preview.
 */
const fastPassGate = createRunGate()

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  fastResult.value = null
  const run = fastPassGate.begin()
  $fetch<PageWeightResult>('/api/tools/page-weight', {
    query: { url: urlInput.value },
  })
    .then((weight) => {
      // A Lighthouse result that already arrived is the better answer, so a
      // slow fast pass never replaces it. A run the visitor superseded is not
      // this run, so its resolution is dropped too.
      if (!result.value && fastPassGate.isCurrent(run))
        fastResult.value = weight
    })
    .catch((error) => {
      // This pass only buys time. The Lighthouse run below still answers, so a
      // failure here costs the visitor nothing but the early preview.
      console.warn('[page-size] The fast weight pass failed; waiting on Lighthouse', error)
    })

  runBg(
    () => $fetch<PageSizeResult>('/api/tools/page-size', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

function getWeightColor(bytes: number): string {
  if (bytes < 1048576)
    return 'text-emerald-700 dark:text-emerald-400' // < 1MB
  if (bytes < 3145728)
    return 'text-amber-700 dark:text-amber-400' // < 3MB
  return 'text-rose-700 dark:text-rose-400'
}

function getWeightBg(bytes: number): string {
  if (bytes < 1048576)
    return 'bg-emerald-500'
  if (bytes < 3145728)
    return 'bg-amber-500'
  return 'bg-rose-500'
}

function getWeightLabel(bytes: number): string {
  if (bytes < 1048576)
    return 'Lightweight'
  if (bytes < 2097152)
    return 'Average'
  if (bytes < 3145728)
    return 'Heavy'
  return 'Very Heavy'
}

// HTTP Archive percentiles (2025-2026 mobile data, in KB)
const httpArchivePercentiles = [
  { label: 'P10', kb: 489 },
  { label: 'P25', kb: 1024 },
  { label: 'P50', kb: 2559 },
  { label: 'P75', kb: 5120 },
  { label: 'P90', kb: 8300 },
]

function getPercentilePosition(bytes: number): { percentile: string, position: number } {
  const kb = bytes / 1024
  // Interpolate between percentile breakpoints for smooth marker positioning
  const breakpoints = [
    { pct: 0, kb: 0 },
    { pct: 10, kb: 489 },
    { pct: 25, kb: 1024 },
    { pct: 50, kb: 2559 },
    { pct: 75, kb: 5120 },
    { pct: 90, kb: 8300 },
    { pct: 100, kb: 12000 },
  ]

  let position = 95
  for (let i = 1; i < breakpoints.length; i++) {
    const prev = breakpoints[i - 1]
    const curr = breakpoints[i]
    if (prev && curr && kb <= curr.kb) {
      const ratio = (kb - prev.kb) / (curr.kb - prev.kb)
      position = prev.pct + ratio * (curr.pct - prev.pct)
      break
    }
  }

  let percentile = ''
  if (position <= 10)
    percentile = 'top 10%'
  else if (position <= 25)
    percentile = 'top 25%'
  else if (position <= 50)
    percentile = 'top 50%'
  else if (position <= 75)
    percentile = 'top 75%'
  else
    percentile = 'bottom 10%'

  return {
    percentile,
    position: Math.min(position, 95),
  }
}

function truncateUrl(url: string, maxLen = 60): string {
  try {
    const u = new URL(url)
    const path = u.pathname + u.search
    if (path.length <= maxLen)
      return path
    return `${path.slice(0, maxLen - 3)}...`
  }
  catch {
    return url.length <= maxLen
      ? url
      : `${url.slice(0, maxLen - 3)}...`
  }
}

const resourceColors: Record<string, string> = {
  'script': 'bg-amber-500',
  'font': 'bg-rose-500',
  'stylesheet': 'bg-sky-500',
  'document': 'bg-emerald-500',
  'image': 'bg-rose-400',
  'other': 'bg-zinc-400',
  'media': 'bg-sky-400',
  'third-party': 'bg-rose-600',
}

const visualResources = computed(() => {
  if (!result.value)
    return []
  return result.value.resources.filter(r => r.type !== 'total' && r.type !== 'third-party' && r.size > 0)
})
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="green" />

    <ToolPageHero
      title="Page Size"
      accent="Checker"
      description="Analyze page weight, resource breakdown, third-party scripts, and unused code with real Lighthouse data."
      color="green"
    />

    <ToolCard icon="i-carbon-compare" title="Page Size Analysis" color="green" max-width="max-w-5xl">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="flex flex-col gap-3" @submit.prevent="analyze">
          <UInput
            v-model="urlInput"
            placeholder="Enter URL (e.g., example.com)"
            size="lg"
            class="flex-1"
            icon="i-carbon-globe"
            :disabled="loading"
          />
          <div class="flex gap-2 justify-between sm:justify-start">
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton type="submit" :loading="loading" color="primary" size="lg">
              <UIcon name="i-carbon-search" class="w-4 h-4 mr-1" />
              Check Size
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading -->
      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="green" :started-at="startedAt" expected="Usually 10 to 30 seconds." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Empty State -->
      <ToolEmptyState v-if="!result && !loading && !error" icon="i-carbon-compare" message="Enter a URL to check page size" />

      <!-- Results -->
      <!--
        The fast pass, shown only until Lighthouse lands.

        It reports uncompressed bytes, which is a different and larger number
        than the transfer size the audit reports, so it is labelled rather than
        presented as the same figure. A run that could not read every resource
        shows the breakdown without a total, because a total short by half is
        worse than waiting for the real one.
      -->
      <div v-if="fastResult && !result" class="p-4 sm:p-6 space-y-4">
        <div class="flex items-center gap-2 text-xs text-muted">
          <UIcon name="i-carbon-flash" class="w-4 h-4 text-green-500" />
          <span v-if="error">Read directly from the page. The full Lighthouse audit failed, so the panels it fills are unavailable.</span>
          <span v-else>Read directly from the page. The full Lighthouse audit is still running.</span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div v-if="fastResult.complete" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold" :class="getWeightColor(fastResult.totalUncompressedSize)">
              {{ formatBytes(fastResult.totalUncompressedSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed weight
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ fastResult.totalRequests }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ fastResult.groups.length }}
            </p>
            <p class="text-xs text-muted">
              Resource types
            </p>
          </div>
        </div>

        <p v-if="!fastResult.complete" class="text-xs text-amber-700 dark:text-amber-400">
          Measured {{ fastResult.measured }} of {{ fastResult.discovered }} resources. The rest could not be read this run, so no total is shown. Lighthouse will report the full weight.
        </p>

        <div v-if="fastResult.groups.length" class="space-y-2">
          <div v-for="group in fastResult.groups" :key="group.type" class="flex items-center gap-3">
            <span class="w-24 text-xs text-muted capitalize">{{ group.type }}</span>
            <div class="flex-1 h-2 rounded-full bg-muted overflow-hidden">
              <div
                class="h-full rounded-full bg-emerald-500"
                :style="{ width: `${Math.max(2, (group.size / Math.max(fastResult.groups[0]!.size, 1)) * 100)}%` }"
              />
            </div>
            <span class="w-20 text-right text-xs font-mono text-muted">{{ formatBytes(group.size) }}</span>
            <span class="w-10 text-right text-xs font-mono text-muted">{{ group.count }}</span>
          </div>
        </div>

        <p class="text-xs text-muted">
          No JavaScript runs in this pass, so anything a script loads later is not counted here.
        </p>
      </div>

      <div v-if="result" class="p-4 sm:p-6 space-y-6">
        <!-- URL info -->
        <div class="p-3 rounded-lg bg-muted/60 flex items-center gap-2 min-w-0">
          <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" />
          <span class="text-sm text-default truncate">{{ result.fetchedUrl }}</span>
          <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full shrink-0">
            {{ result.strategy }}
          </span>
        </div>

        <!-- Hero Stat: Total Page Weight -->
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3 }"
          class="text-center p-6 rounded-xl bg-muted/50 border border-default"
        >
          <p class="text-5xl sm:text-6xl font-black tracking-tight" :class="getWeightColor(result.totalSize)">
            {{ formatBytes(result.totalSize) }}
          </p>
          <p class="text-sm text-muted mt-2">
            Total Transfer Size
          </p>
          <div class="mt-3 inline-flex items-center gap-2">
            <span
              class="px-3 py-1 rounded-full text-xs font-semibold text-[#07080A]"
              :class="getWeightBg(result.totalSize)"
            >
              {{ getWeightLabel(result.totalSize) }}
            </span>
            <span class="text-xs text-muted">
              {{ getPercentilePosition(result.totalSize).percentile }} of all websites
            </span>
          </div>
        </div>

        <!-- Percentile Comparison -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-bar" class="w-4 h-4 text-muted" />
            HTTP Archive Comparison
          </h2>
          <div class="p-4 rounded-lg bg-muted/60">
            <!-- Percentile scale -->
            <div class="relative h-6 mb-2">
              <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-gradient-to-r from-green-400 via-orange-400 to-red-500" />
              <!-- Your position marker -->
              <div
                class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-gray-900 dark:border-white shadow-md z-10"
                :style="{ left: `${Math.min(getPercentilePosition(result.totalSize).position, 95)}%` }"
              />
            </div>
            <div class="flex justify-between text-[10px] text-muted mt-1">
              <span v-for="p in httpArchivePercentiles" :key="p.label" class="text-center">
                <span class="block font-medium">{{ p.label }}</span>
                <span>{{ formatBytes(p.kb * 1024) }}</span>
              </span>
            </div>
          </div>
        </div>

        <!-- Summary Stats -->
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3, delay: 0.15 }"
          class="grid grid-cols-2 sm:grid-cols-4 gap-3"
        >
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ result.totalRequests }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ formatBytes(result.totalUncompressedSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ result.compressionRatio.toFixed(1) }}x
            </p>
            <p class="text-xs text-muted">
              Compression Ratio
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums" :class="result.performanceScore >= 90 ? 'text-emerald-700 dark:text-emerald-400' : result.performanceScore >= 50 ? 'text-amber-700 dark:text-amber-400' : 'text-rose-700 dark:text-rose-400'">
              {{ result.performanceScore }}
            </p>
            <p class="text-xs text-muted">
              Perf Score
            </p>
          </div>
        </div>

        <!-- Resource Breakdown -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-pie" class="w-4 h-4 text-muted" />
            Resource Breakdown
          </h2>

          <!-- Stacked bar -->
          <div class="h-4 rounded-full overflow-hidden flex mb-4">
            <div
              v-for="res in visualResources"
              :key="res.type"
              :class="resourceColors[res.type] || 'bg-gray-400'"
              :style="{ width: `${(res.size / result.totalSize) * 100}%` }"
              class="h-full"
              :title="`${res.label}: ${formatBytes(res.size)}`"
            />
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div
              v-for="res in visualResources"
              :key="res.type"
              class="p-3 rounded-lg bg-muted/60 border border-default"
            >
              <div class="flex items-center gap-2 mb-1">
                <div class="w-2.5 h-2.5 rounded-full" :class="[resourceColors[res.type] || 'bg-gray-400']" />
                <span class="text-xs font-medium text-highlighted">{{ res.label }}</span>
              </div>
              <p class="text-sm font-bold text-highlighted">
                {{ formatBytes(res.size) }}
              </p>
              <p class="text-[10px] text-muted">
                {{ res.count }} {{ res.count === 1 ? 'request' : 'requests' }} · {{ result.totalSize > 0 ? ((res.size / result.totalSize) * 100).toFixed(0) : 0 }}%
              </p>
            </div>
          </div>
        </div>

        <!-- Largest Resources -->
        <div
          v-if="result.largestResources.length"
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3, delay: 0.25 }"
        >
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-line" class="w-4 h-4 text-muted" />
            Largest Resources
          </h2>
          <div class="rounded-lg border border-default overflow-x-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/60">
                <tr>
                  <th class="text-left p-2 font-medium text-muted">
                    URL
                  </th>
                  <th class="text-right p-2 font-medium text-muted w-24">
                    Size
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(res, idx) in result.largestResources"
                  :key="idx"
                  class="border-t border-default/50 hover:bg-muted/50 transition-colors"
                >
                  <td class="p-2 font-mono truncate max-w-[400px]" :title="res.url">
                    {{ truncateUrl(res.url) }}
                  </td>
                  <td class="p-2 text-right font-mono text-muted">
                    {{ formatBytes(res.size) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Third-Party Weight -->
        <div
          v-if="result.thirdPartyDomains.length"
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3, delay: 0.3 }"
        >
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-data-base" class="w-4 h-4 text-muted" />
            Third-Party Weight
            <span class="text-xs font-normal text-muted">{{ result.thirdPartyPercent.toFixed(0) }}% of total</span>
          </h2>
          <div class="space-y-2">
            <div
              v-for="tp in result.thirdPartyDomains"
              :key="tp.entity"
              class="flex items-center gap-3 p-2 rounded-lg bg-muted/60"
            >
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-highlighted truncate">
                  {{ tp.entity }}
                </p>
                <div class="flex items-center gap-2 mt-1">
                  <div class="flex-1 h-1.5 rounded-full bg-accented overflow-hidden">
                    <div
                      class="h-full rounded-full bg-red-400"
                      :style="{ width: `${(result.thirdPartyDomains[0]?.size || 0) > 0 ? (tp.size / result.thirdPartyDomains[0]!.size) * 100 : 0}%` }"
                    />
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-bold text-highlighted">
                  {{ formatBytes(tp.size) }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Unused Code -->
        <div
          v-if="result.unusedBytes > 0"
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3, delay: 0.35 }"
          class="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800"
        >
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-warning-alt" class="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p class="text-sm font-medium text-amber-900 dark:text-amber-200">
                {{ formatBytes(result.unusedBytes) }} of unused code shipped ({{ result.unusedPercent.toFixed(0) }}% of transfer)
              </p>
              <p class="text-xs text-amber-700 dark:text-amber-400 mt-1">
                Unused JavaScript and CSS are downloaded, parsed, and compiled but never executed on initial page load. Use code splitting, tree shaking, and dynamic imports to reduce this overhead.
              </p>
            </div>
          </div>
        </div>

        <!-- Compression Efficiency -->
        <div
          v-if="result.compressionRatio > 1"
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3, delay: 0.4 }"
          class="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
        >
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-package" class="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p class="text-sm font-medium text-blue-900 dark:text-blue-200">
                Compression saving {{ formatBytes(result.totalUncompressedSize - result.totalSize) }} ({{ result.compressionRatio.toFixed(1) }}x ratio)
              </p>
              <p class="text-xs text-blue-700 dark:text-blue-400 mt-1">
                {{ result.compressionRatio >= 3 ? 'Good compression ratio. Your server is using gzip or brotli effectively.' : 'Low compression ratio. Ensure your server enables brotli or gzip for text-based resources (HTML, CSS, JS, JSON).' }}
              </p>
            </div>
          </div>
        </div>

        <!-- Related Tools CTA -->
        <div class="p-4 rounded-xl bg-default border border-default">
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="text-center sm:text-left">
              <p class="text-sm font-medium text-highlighted">
                Dive deeper into performance
              </p>
              <p class="text-xs text-muted">
                Analyze LCP, network requests, and full Lighthouse reports
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm">
                PageSpeed Insights Report
              </UButton>
              <UButton to="/tools/har-viewer" variant="outline" size="sm">
                HAR Viewer
              </UButton>
              <UButton to="/tools/json-size" variant="outline" size="sm">
                JSON Size
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <ToolFeedback tool-id="page-size" :ready="!!result" :has-error="!!error" :context="{ url: urlInput, strategy, hasResult: !!result, hasError: !!error }" />
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <h2 class="text-sm font-semibold text-highlighted mb-2">
            Explore more performance tools
          </h2>
          <p class="text-xs text-muted mb-4 max-w-xl mx-auto">
            Heavy JavaScript bundles do more than increase download size; parsing and executing unused code raises
            <NuxtLink to="/glossary/tbt" class="text-primary hover:underline font-medium">Total Blocking Time</NuxtLink>
            on mobile devices.
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              PageSpeed Insights Report
            </UButton>
            <UButton to="/tools/lcp-finder" variant="outline" size="sm" icon="i-carbon-image">
              LCP Finder
            </UButton>
            <UButton to="/tools/har-viewer" variant="outline" size="sm" icon="i-carbon-search">
              HAR Viewer
            </UButton>
            <UButton to="/tools/json-size" variant="outline" size="sm" icon="i-carbon-json">
              JSON Size
            </UButton>
            <UButton to="/glossary/tbt" variant="outline" size="sm" icon="i-heroicons-book-open">
              Total Blocking Time
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
