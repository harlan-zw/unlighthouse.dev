<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import { useClipboard } from '@vueuse/core'
import { createRunGate } from '~~/shared/run-gate'
import { serializeCsv } from '../../utils/csv'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-meter',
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
  description: 'Check total transfer weight, resource breakdown, third-party script weight, unused code, performance budgets, and HTTP Archive percentiles for any URL.',
  faqs,
})

const { trackUse } = useToolTracking('page-size')

const loadingMessage = 'Measuring page weight with Lighthouse...'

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

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<PageSizeResult>('page-size', {
  title: 'Page Size',
  path: '/tools/page-size',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const toast = useToast()
const { copy: copyBudget, copied: budgetCopied } = useClipboard({ copiedDuring: 2000 })

/**
 * The fast pass, read straight off the wire while Lighthouse runs.
 * Paired with riplh-preview so third-party weight, unused CSS, and an estimated
 * performance score appear within ~1 second while Lighthouse finishes.
 */
const fastResult = ref<PageWeightResult | null>(null)
const riplhPreview = ref<RiplhPreviewResponse | null>(null)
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
  riplhPreview.value = null
  const run = fastPassGate.begin()

  $fetch<PageWeightResult>('/api/tools/page-weight', {
    query: { url: urlInput.value },
  })
    .then((weight) => {
      if (!result.value && fastPassGate.isCurrent(run))
        fastResult.value = weight
    })
    .catch((err) => {
      console.warn('[page-size] The fast weight pass failed; waiting on Lighthouse', err)
    })

  $fetch<RiplhPreviewResponse>('/api/tools/riplh-preview', {
    query: { url: urlInput.value, strategy: strategy.value },
  })
    .then((preview) => {
      if (!result.value && fastPassGate.isCurrent(run))
        riplhPreview.value = preview
    })
    .catch((err) => {
      console.warn('[page-size] Fast riplh preview failed; waiting on Lighthouse', err)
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

// HTTP Archive percentiles (2025 to 2026 mobile data, in KB)
const httpArchivePercentiles = [
  { label: 'P10', kb: 489 },
  { label: 'P25', kb: 1024 },
  { label: 'P50', kb: 2559 },
  { label: 'P75', kb: 5120 },
  { label: 'P90', kb: 8300 },
]

function getPercentilePosition(bytes: number): { percentile: string, position: number } {
  const kb = bytes / 1024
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

const hasFastPreview = computed(() => Boolean((fastResult.value || riplhPreview.value) && !result.value))
const activeUrl = computed(() => result.value?.url || riplhPreview.value?.url || fastResult.value?.fetchedUrl || '')

function roundBudgetKb(bytes: number): number {
  const kb = Math.ceil((bytes * 1.1) / 1024)
  return Math.max(10, Math.ceil(kb / 10) * 10)
}

const budgetJson = computed(() => {
  const sourceResources = result.value?.resources ?? riplhPreview.value?.resources ?? []
  const totalBytes = result.value?.totalSize ?? riplhPreview.value?.totalSize ?? fastResult.value?.totalUncompressedSize ?? 0
  if (!totalBytes && !sourceResources.length)
    return ''

  const findBytes = (type: string) => sourceResources.find(r => r.type === type)?.size ?? 0
  const resourceSizes = [
    {
      resourceType: 'script',
      budget: roundBudgetKb(findBytes('script')),
    },
    {
      resourceType: 'stylesheet',
      budget: roundBudgetKb(findBytes('stylesheet')),
    },
    {
      resourceType: 'image',
      budget: roundBudgetKb(findBytes('image')),
    },
    {
      resourceType: 'font',
      budget: roundBudgetKb(findBytes('font')),
    },
    {
      resourceType: 'third-party',
      budget: roundBudgetKb(result.value?.thirdPartySize ?? findBytes('third-party')),
    },
    {
      resourceType: 'total',
      budget: roundBudgetKb(totalBytes),
    },
  ].filter(row => row.budget > 0)

  const totalRequests = result.value?.totalRequests ?? riplhPreview.value?.totalRequests ?? fastResult.value?.totalRequests ?? 0
  const budget = [
    {
      path: '/*',
      resourceSizes,
      resourceCounts: [
        {
          resourceType: 'total',
          budget: Math.max(10, Math.ceil(totalRequests * 1.15)),
        },
      ],
    },
  ]
  return JSON.stringify(budget, null, 2)
})

async function handleCopyBudget() {
  if (!budgetJson.value)
    return
  try {
    await copyBudget(budgetJson.value)
  }
  catch (err) {
    console.warn('[page-size] Failed to copy budget.json', err)
    toast.add({
      title: 'Could not copy budget.json',
      description: 'Select and copy the snippet manually.',
      color: 'error',
    })
  }
}

const csvContent = computed(() => {
  if (result.value) {
    const headers = [
      'Category',
      'Type',
      'Label / URL',
      'Requests',
      'Transfer Bytes',
      'Size',
    ]
    const rows: string[][] = [
      ...result.value.resources.map(r => [
        'Resource',
        r.type,
        r.label,
        String(r.count),
        String(r.size),
        formatBytes(r.size),
      ]),
      ...result.value.largestResources.map(r => [
        'Largest Asset',
        '',
        r.url,
        '1',
        String(r.size),
        formatBytes(r.size),
      ]),
      ...result.value.thirdPartyDomains.map(tp => [
        'Third-Party',
        'third-party',
        tp.entity,
        '',
        String(tp.size),
        formatBytes(tp.size),
      ]),
    ]
    return serializeCsv(headers, rows)
  }
  if (fastResult.value) {
    const headers = [
      'Type',
      'Requests',
      'Uncompressed Bytes',
      'Size',
    ]
    const rows = fastResult.value.groups.map(g => [
      g.type,
      String(g.count),
      String(g.size),
      formatBytes(g.size),
    ])
    return serializeCsv(headers, rows)
  }
  return ''
})

const reportMarkdown = computed(() => {
  if (result.value) {
    const lines = [
      `# Page Size Report: ${result.value.fetchedUrl}`,
      '',
      `- Strategy: ${result.value.strategy}`,
      `- Total transfer size: ${formatBytes(result.value.totalSize)} (${getWeightLabel(result.value.totalSize)}, ${getPercentilePosition(result.value.totalSize).percentile})`,
      `- Uncompressed size: ${formatBytes(result.value.totalUncompressedSize)} (${result.value.compressionRatio.toFixed(1)}x compression)`,
      `- Total requests: ${result.value.totalRequests}`,
      `- Performance score: ${result.value.performanceScore}/100`,
      `- Third-party weight: ${formatBytes(result.value.thirdPartySize)} (${result.value.thirdPartyPercent.toFixed(0)}%)`,
      `- Unused bytes: ${formatBytes(result.value.unusedBytes)} (${result.value.unusedPercent.toFixed(0)}%)`,
    ]
    return lines.join('\n')
  }
  if (fastResult.value || riplhPreview.value) {
    const url = riplhPreview.value?.fetchedUrl || fastResult.value?.fetchedUrl || activeUrl.value
    const lines = [
      `# Page Size Fast Preview: ${url}`,
      '',
      ...(fastResult.value?.complete
        ? [`- Uncompressed weight: ${formatBytes(fastResult.value.totalUncompressedSize)}`]
        : []),
      ...(riplhPreview.value?.performanceScore !== null && riplhPreview.value?.performanceScore !== undefined
        ? [`- Estimated performance score: ${riplhPreview.value.performanceScore}/100`]
        : []),
      ...(riplhPreview.value?.unusedCssBytes
        ? [`- Unused CSS: ${formatBytes(riplhPreview.value.unusedCssBytes)}`]
        : []),
    ]
    return lines.join('\n')
  }
  return ''
})

const exportPayload = computed(() => {
  if (result.value)
    return result.value
  if (fastResult.value || riplhPreview.value)
    return { fastWeight: fastResult.value, riplhPreview: riplhPreview.value }
  return undefined
})

const nextToolLinks = [
  {
    id: 'pagespeed-insights',
    label: 'PageSpeed Insights Report',
    to: '/tools/pagespeed-insights-performance',
    icon: 'i-carbon-chart-bar',
  },
  {
    id: 'lcp',
    label: 'LCP Element Finder',
    to: '/tools/lcp-finder',
    icon: 'i-carbon-image',
  },
  {
    id: 'har-viewer',
    label: 'HAR Viewer',
    to: '/tools/har-viewer',
    icon: 'i-carbon-document-view',
  },
  {
    id: 'json-size',
    label: 'JSON Size Calculator',
    to: '/tools/json-size',
    icon: 'i-carbon-json',
  },
]
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="sky" />

    <ToolPageHero
      title="Page Size"
      accent="Checker"
      description="Analyze page weight, resource breakdown, third-party scripts, unused code, and performance budgets with instant previews and Lighthouse data."
      color="sky"
    />

    <ToolCard title="Page Size Analysis">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="flex flex-col md:flex-row gap-3" @submit.prevent="analyze">
          <UInput
            v-model="urlInput"
            aria-label="Page URL"
            placeholder="Enter URL (e.g., example.com)"
            size="lg"
            class="flex-1"
            :ui="{ base: 'h-full min-h-11' }"
            icon="i-carbon-globe"
            :disabled="loading"
          />
          <div class="flex gap-2 justify-between sm:justify-start">
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton
              type="submit"
              :loading="loading"
              :disabled="!urlInput.trim() || loading"
              color="primary"
              size="lg"
              class="flex-1 sm:flex-none justify-center"
            >
              <UIcon name="i-carbon-search" class="w-4 h-4 mr-1" />
              Check Size
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading -->
      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="sky" :started-at="startedAt" expected="Fast page weight + riplh preview in ~1s; full Lighthouse audit in 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Empty State -->
      <ToolEmptyState v-if="!result && !hasFastPreview && !loading && !error" icon="i-carbon-meter" message="Enter a URL to check page size" />

      <!-- Fast Pass + riplh Preview (shown until Lighthouse lands, or as fallback on PSI error) -->
      <div v-if="hasFastPreview" class="p-4 sm:p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs text-muted">
            <UIcon name="i-carbon-flash" class="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span v-if="error">Read directly from the page and riplh. The full Lighthouse audit failed, so transfer compression and JS coverage are unavailable.</span>
            <span v-else>Read directly from the page and riplh. The full Lighthouse audit is still running.</span>
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="page-size-preview.json"
            :csv-content="csvContent"
            csv-filename="page-size-preview.csv"
          />
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div v-if="fastResult?.complete" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums" :class="getWeightColor(fastResult.totalUncompressedSize)">
              {{ formatBytes(fastResult.totalUncompressedSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed weight
            </p>
          </div>
          <div v-else-if="riplhPreview?.totalSize" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums" :class="getWeightColor(riplhPreview.totalSize)">
              {{ formatBytes(riplhPreview.totalSize) }}
            </p>
            <p class="text-xs text-muted">
              Estimated weight
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums text-highlighted">
              {{ fastResult?.totalRequests ?? riplhPreview?.totalRequests ?? 0 }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div v-if="riplhPreview?.performanceScore !== null && riplhPreview?.performanceScore !== undefined" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums" :class="getScoreColor(riplhPreview.performanceScore)">
              {{ riplhPreview.performanceScore }}
            </p>
            <p class="text-xs text-muted">
              Estimated Perf Score
            </p>
          </div>
          <div v-if="riplhPreview?.unusedCssBytes" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {{ formatBytes(riplhPreview.unusedCssBytes) }}
            </p>
            <p class="text-xs text-muted">
              Unused CSS
            </p>
          </div>
          <div v-else-if="fastResult" class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums text-highlighted">
              {{ fastResult.groups.length }}
            </p>
            <p class="text-xs text-muted">
              Resource types
            </p>
          </div>
        </div>

        <p v-if="fastResult && !fastResult.complete" class="text-xs text-amber-700 dark:text-amber-400">
          Measured {{ fastResult.measured }} of {{ fastResult.discovered }} resources. The rest could not be read this run, so no uncompressed total is shown. Lighthouse will report the full weight.
        </p>

        <div v-if="fastResult?.groups.length" class="space-y-2">
          <div v-for="group in fastResult.groups" :key="group.type" class="flex items-center gap-3">
            <span class="w-24 text-xs text-muted capitalize">{{ group.type }}</span>
            <div class="flex-1 h-2 rounded-full bg-muted overflow-hidden">
              <div
                class="h-full rounded-full bg-sky-500"
                :style="{ width: `${Math.max(2, (group.size / Math.max(fastResult.groups[0]!.size, 1)) * 100)}%` }"
              />
            </div>
            <span class="w-20 text-right text-xs font-mono text-muted tabular-nums">{{ formatBytes(group.size) }}</span>
            <span class="w-10 text-right text-xs font-mono text-muted tabular-nums">{{ group.count }}</span>
          </div>
        </div>

        <!-- Early Third-Party Weight from riplh -->
        <div v-if="riplhPreview?.thirdParties.length" class="space-y-2">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-muted">
            Third-Party Weight (riplh preview)
          </h3>
          <div class="grid sm:grid-cols-2 gap-2">
            <div
              v-for="tp in riplhPreview.thirdParties.slice(0, 6)"
              :key="tp.entity"
              class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/60 border border-default text-xs"
            >
              <span class="font-medium text-highlighted truncate">{{ tp.entity }}</span>
              <span class="font-mono text-muted shrink-0 tabular-nums">{{ formatBytes(tp.size) }} ({{ tp.requests }})</span>
            </div>
          </div>
        </div>

        <p class="text-xs text-muted">
          No JavaScript executes in this fast pass, so assets loaded dynamically after initial HTML are measured once Lighthouse finishes.
        </p>
      </div>

      <!-- Full Lighthouse Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-6">
        <!-- URL info + Action bar -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="p-2.5 rounded-lg bg-muted/60 flex items-center gap-2 min-w-0">
            <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" />
            <span class="text-sm font-mono text-default truncate">{{ result.fetchedUrl }}</span>
            <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full shrink-0">
              {{ result.strategy }}
            </span>
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="page-size-report.json"
            :csv-content="csvContent"
            csv-filename="page-size-report.csv"
          />
        </div>

        <!-- Hero Stat: Total Page Weight -->
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.3 }"
          class="text-center p-6 rounded-xl bg-muted/50 border border-default"
        >
          <p class="text-5xl sm:text-6xl font-black font-mono tabular-nums tracking-tight" :class="getWeightColor(result.totalSize)">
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
            <div class="relative h-6 mb-2">
              <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500" />
              <div
                class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-default border-2 border-highlighted shadow-md z-10"
                :style="{ left: `${Math.min(getPercentilePosition(result.totalSize).position, 95)}%` }"
              />
            </div>
            <div class="flex justify-between text-[10px] font-mono text-muted mt-1">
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
            <p class="text-lg font-bold font-mono tabular-nums text-highlighted">
              {{ result.totalRequests }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums text-highlighted">
              {{ formatBytes(result.totalUncompressedSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold font-mono tabular-nums text-highlighted">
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

          <div class="h-4 rounded-full overflow-hidden flex mb-4">
            <div
              v-for="res in visualResources"
              :key="res.type"
              :class="resourceColors[res.type] || 'bg-zinc-400'"
              :style="{ width: `${result.totalSize > 0 ? (res.size / result.totalSize) * 100 : 0}%` }"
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
                <div class="w-2.5 h-2.5 rounded-full" :class="[resourceColors[res.type] || 'bg-zinc-400']" />
                <span class="text-xs font-medium text-highlighted">{{ res.label }}</span>
              </div>
              <p class="text-sm font-bold font-mono tabular-nums text-highlighted">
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
                  <td class="p-2 text-right font-mono text-muted tabular-nums">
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
                      class="h-full rounded-full bg-rose-500"
                      :style="{ width: `${(result.thirdPartyDomains[0]?.size || 0) > 0 ? (tp.size / result.thirdPartyDomains[0]!.size) * 100 : 0}%` }"
                    />
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-mono font-bold text-highlighted tabular-nums">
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
          class="p-4 rounded-xl bg-amber-500/8 border border-amber-500/30"
        >
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-warning-alt" class="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p class="text-sm font-medium text-amber-800 dark:text-amber-300">
                {{ formatBytes(result.unusedBytes) }} of unused code shipped ({{ result.unusedPercent.toFixed(0) }}% of transfer)
              </p>
              <p class="text-xs text-muted mt-1">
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
          class="p-4 rounded-xl bg-sky-500/8 border border-sky-500/30"
        >
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-package" class="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p class="text-sm font-medium text-sky-800 dark:text-sky-300">
                Compression saving {{ formatBytes(result.totalUncompressedSize - result.totalSize) }} ({{ result.compressionRatio.toFixed(1) }}x ratio)
              </p>
              <p class="text-xs text-muted mt-1">
                {{ result.compressionRatio >= 3 ? 'Good compression ratio. Your server is using gzip or brotli effectively.' : 'Low compression ratio. Ensure your server enables brotli or gzip for text-based resources (HTML, CSS, JS, JSON).' }}
              </p>
            </div>
          </div>
        </div>

        <!-- Copyable Performance Budget (budget.json) -->
        <div v-if="budgetJson" class="rounded-xl border border-default bg-elevated p-4 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
                <UIcon name="i-carbon-document-tasks" class="w-4 h-4 text-sky-600 dark:text-sky-400" />
                Performance Budget (budget.json)
              </h2>
              <p class="text-xs text-muted mt-0.5">
                Baseline Lighthouse and Unlighthouse CI budget with 10% headroom above current transfer weights (in KB).
              </p>
            </div>
            <UButton
              type="button"
              size="xs"
              color="neutral"
              variant="soft"
              class="cursor-pointer"
              :icon="budgetCopied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              @click="handleCopyBudget"
            >
              {{ budgetCopied ? 'Copied' : 'Copy budget.json' }}
            </UButton>
          </div>
          <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-sky-300 overflow-x-auto max-h-64"><code>{{ budgetJson }}</code></pre>
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="page-size"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="result.fetchedUrl"
          description="Enforce page-weight budgets across every route on your site with Unlighthouse."
        />
      </div>

      <!-- Feedback -->
      <div v-if="result || hasFastPreview || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="page-size"
          :ready="Boolean(result || hasFastPreview)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl || urlInput, strategy, hasResult: Boolean(result), hasError: Boolean(error) }"
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-7xl mx-auto">
        <ToolFaq :faqs="faqs" color="sky" />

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
