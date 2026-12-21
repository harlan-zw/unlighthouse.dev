<script setup lang="ts">
import type { RiplhPreviewNeedsBrowser } from '~~/shared/riplh-preview'
import { watchDebounced } from '@vueuse/core'
import { serializeCsv } from '../../utils/csv'
import { readToolQueryValue, replaceToolQuery } from '../../utils/tool-url'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-grid',
    ariaLabel: 'Bulk PageSpeed Test',
  },
})

const faqs = [
  {
    question: 'What is bulk PageSpeed testing?',
    answer: 'Bulk PageSpeed testing audits multiple URLs in one batch through the PageSpeed Insights API. Submit up to 10 URLs at once to compare Lighthouse Performance scores and lab metrics side by side.',
  },
  {
    question: 'How do I use the PageSpeed Insights API for bulk testing?',
    answer: 'The PageSpeed Insights API (pagespeedonline/v5/runpagespeed) accepts a URL and returns Lighthouse results as JSON. This tool runs those calls for up to 10 URLs at once. For scripted runs with higher limits, call the API directly with your own key.',
  },
  {
    question: 'Is there a limit to bulk PageSpeed testing?',
    answer: 'This browser tool tests up to 10 URLs per batch. The PageSpeed Insights API limits anonymous callers to 400 requests per day, or 25,000 requests per day with an API key. To scan an entire site locally or in CI, use Unlighthouse CLI.',
  },
  {
    question: 'What metrics does bulk PageSpeed testing show?',
    answer: 'Each URL starts with a fast SSR preview from riplh, then upgrades to a full Lighthouse lab audit showing Performance score (0 to 100), LCP, CLS, FCP, TBT, Speed Index, and score-band counts. Export the full table to CSV or JSON.',
  },
  {
    question: 'When should I use bulk testing vs full site scanning?',
    answer: 'Use this bulk tool for quick checks on up to 10 key landing pages, product pages, or competitor URLs. For full-site scans that crawl your sitemap and discover every route automatically, use Unlighthouse CLI.',
  },
]

useToolSeo({
  title: 'Bulk PageSpeed Test: Check Up to 10 URLs at Once',
  description: 'Test up to 10 URLs at once via the PageSpeed Insights API. Compare Lighthouse Performance scores and lab metrics, export CSV or JSON, or scan full sites with CLI.',
  faqs,
})

const { trackUse } = useToolTracking('bulk-pagespeed')

const SAMPLE_URLS = [
  'https://nuxt.com',
  'https://vuejs.org',
  'https://vite.dev',
  'https://nitro.build',
].join('\n')

interface MetricResult {
  value: number
  displayValue: string
  rating: 'good' | 'needs-improvement' | 'poor'
}

interface BulkPSIResult {
  url: string
  status: 'queued' | 'processing' | 'success' | 'error'
  source?: 'riplh' | 'psi'
  performance: number | null
  lcp: MetricResult | null
  cls: MetricResult | null
  fcp: MetricResult | null
  tbt: MetricResult | null
  si: MetricResult | null
  ttfb?: MetricResult | null
  needsBrowser?: RiplhPreviewNeedsBrowser
  psiWarning?: string
  error?: string
}

interface BulkResponse {
  results: BulkPSIResult[]
  summary: {
    totalUrls: number
    successCount: number
    errorCount: number
    avgPerformance: number
    goodCount: number
    needsWorkCount: number
    poorCount: number
  }
  device: 'mobile' | 'desktop'
  timestamp: number
}

// State
const urlInput = ref('')
const device = ref<'mobile' | 'desktop'>('mobile')
const loading = ref(false)
const error = ref<string | null>(null)
const results = ref<BulkPSIResult[]>([])
const summary = ref<BulkResponse['summary'] | null>(null)
const completedAt = ref<number | null>(null)
const startedAt = ref<number>()
const sortColumn = ref<'url' | 'performance' | 'lcp' | 'cls' | 'fcp' | 'tbt' | 'si'>('performance')
const sortDirection = ref<'asc' | 'desc'>('desc')
let activeAbortController: AbortController | null = null

const route = useRoute()
const router = useRouter()

function serializeUrlsParam(raw: string): string {
  return raw
    .split('\n')
    .map(u => u.trim())
    .filter(u => u.length > 0)
    .slice(0, 10)
    .join(',')
}

onMounted(() => {
  const deviceParam = readToolQueryValue(route.query.device)
  if (deviceParam === 'desktop' || deviceParam === 'mobile')
    device.value = deviceParam

  const urlsParam = readToolQueryValue(route.query.urls)
  if (urlsParam) {
    const parsed = urlsParam
      .split(/[\n,]/)
      .map(u => u.trim())
      .filter(u => u.length > 0)
      .slice(0, 10)
    if (parsed.length > 0) {
      urlInput.value = parsed.join('\n')
      void runTest()
    }
  }
})

watchDebounced(
  urlInput,
  (val) => {
    void replaceToolQuery(router, 'urls', serializeUrlsParam(val)).catch((err) => {
      console.warn('[bulk-pagespeed] Failed to sync urls query parameter', err)
    })
  },
  { debounce: 500 },
)

watch(device, (val) => {
  void replaceToolQuery(router, 'device', val, 'mobile').catch((err) => {
    console.warn('[bulk-pagespeed] Failed to sync device query parameter', err)
  })
})

// Computed progress stats
const progressStats = computed(() => {
  const total = results.value.length
  const queued = results.value.filter(r => r.status === 'queued').length
  const processing = results.value.filter(r => r.status === 'processing').length
  const completed = results.value.filter(r => r.status === 'success' || r.status === 'error').length
  return { total, queued, processing, completed }
})
const progressPercent = computed(() => progressStats.value.total > 0
  ? (progressStats.value.completed / progressStats.value.total) * 100
  : 0,
)
const { elapsedLabel } = useToolElapsed(startedAt)

const urlCount = computed(() => {
  const urls = urlInput.value.split('\n').map(u => u.trim()).filter(u => u.length > 0)
  return Math.min(urls.length, 10)
})

const firstTestedUrl = computed(() => results.value[0]?.url || urlInput.value.split('\n').map(u => u.trim()).find(Boolean) || '')

// Five run at a time server side, each PageSpeed run taking about half a minute.
// Saying so up front is the difference between waiting and wondering.
const estimatedWaitLabel = computed(() => {
  if (urlCount.value === 0)
    return ''
  const seconds = Math.ceil(urlCount.value / 5) * 35
  return seconds < 60
    ? `about ${seconds}s`
    : `about ${Math.ceil(seconds / 60)} min`
})

const sortedResults = computed(() => {
  if (results.value.length === 0)
    return []

  return [...results.value].sort((a, b) => {
    let aVal: number | string = 0
    let bVal: number | string = 0

    if (sortColumn.value === 'url') {
      aVal = a.url
      bVal = b.url
      return sortDirection.value === 'asc'
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal)
    }

    if (sortColumn.value === 'performance') {
      aVal = a.performance ?? -1
      bVal = b.performance ?? -1
    }
    else {
      const metric = a[sortColumn.value]
      const metricB = b[sortColumn.value]
      aVal = metric?.value ?? -1
      bVal = metricB?.value ?? -1
    }

    return sortDirection.value === 'asc'
      ? aVal - bVal
      : bVal - aVal
  })
})

const failedResults = computed(() =>
  results.value.filter(r => r.status === 'error'),
)

function toggleSort(column: typeof sortColumn.value) {
  if (sortColumn.value === column) {
    sortDirection.value = sortDirection.value === 'asc'
      ? 'desc'
      : 'asc'
  }
  else {
    sortColumn.value = column
    sortDirection.value = column === 'url'
      ? 'asc'
      : 'desc'
  }
}

function buildSummary(resultList: BulkPSIResult[]): BulkResponse['summary'] {
  const successfulResults = resultList.filter(r => r.status === 'success' && r.performance !== null)
  const avgPerformance = successfulResults.length > 0
    ? Math.round(successfulResults.reduce((sum, r) => sum + (r.performance || 0), 0) / successfulResults.length)
    : 0

  return {
    totalUrls: resultList.length,
    successCount: successfulResults.length,
    errorCount: resultList.filter(r => r.status === 'error').length,
    avgPerformance,
    goodCount: successfulResults.filter(r => (r.performance || 0) >= 90).length,
    needsWorkCount: successfulResults.filter(r => (r.performance || 0) >= 50 && (r.performance || 0) < 90).length,
    poorCount: successfulResults.filter(r => (r.performance || 0) < 50).length,
  }
}

const PROTOCOL_RE = /^https?:\/\//
const TRAILING_SLASH_RE = /\/$/

function formatUrl(url: string) {
  return url.replace(PROTOCOL_RE, '').replace(TRAILING_SLASH_RE, '')
}

function pasteFromClipboard() {
  if (import.meta.client) {
    readClipboardText().then((res) => {
      if (res._tag === 'Ok')
        urlInput.value = res.text
      else
        error.value = res.message
    })
  }
}

function loadSampleUrls() {
  if (loading.value)
    return
  urlInput.value = SAMPLE_URLS
}

function stopTest() {
  if (activeAbortController) {
    activeAbortController.abort()
    activeAbortController = null
  }
  loading.value = false
}

async function getResponseErrorMessage(response: Response) {
  const fallback = `Failed to start bulk test (${response.status})`
  const text = await response.text().catch(() => '')
  if (!text)
    return fallback

  try {
    const data = JSON.parse(text) as { message?: string, statusMessage?: string, data?: { message?: string } }
    return data.data?.message || data.message || data.statusMessage || fallback
  }
  catch {
    return text.length > 160
      ? `${text.slice(0, 160)}...`
      : text
  }
}

type RunMode = 'replace' | 'merge'

async function runTest(urlsOverride?: string[], mode: RunMode = 'replace') {
  const urls = (urlsOverride || urlInput.value.split('\n'))
    .map(u => u.trim())
    .filter(u => u.length > 0)
    .slice(0, 10)

  if (urls.length === 0) {
    error.value = 'Enter at least one URL'
    return
  }

  // Clean up previous connection
  stopTest()

  const controller = new AbortController()
  activeAbortController = controller

  loading.value = true
  startedAt.value = Date.now()
  error.value = null
  if (mode === 'replace') {
    results.value = []
  }
  else {
    const retrySet = new Set(urls)
    results.value = results.value.map(item =>
      retrySet.has(item.url)
        ? {
            ...item,
            status: 'queued',
            source: undefined,
            performance: null,
            lcp: null,
            cls: null,
            fcp: null,
            tbt: null,
            si: null,
            ttfb: null,
            psiWarning: undefined,
            error: undefined,
          }
        : item,
    )
  }
  summary.value = null
  completedAt.value = null

  // POST to get SSE stream
  const response = await fetch('/api/tools/bulk-pagespeed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls, device: device.value }),
    signal: controller.signal,
  }).catch((err: Error) => {
    if (err.name === 'AbortError')
      return null
    error.value = err.message || 'Failed to connect'
    loading.value = false
    return null
  })

  if (!response) {
    if (!controller.signal.aborted && !error.value)
      error.value = 'Failed to start bulk test'
    loading.value = false
    return
  }

  if (!response.ok) {
    error.value = await getResponseErrorMessage(response)
    loading.value = false
    return
  }

  if (!response.body) {
    error.value = 'Failed to start bulk test: no response stream'
    loading.value = false
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  const processStream = async () => {
    while (true) {
      const { done, value } = await reader.read()
      if (done)
        break

      buffer += decoder.decode(value, { stream: true })

      // Process complete SSE messages
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6))

          if (data.type === 'init') {
            if (mode === 'replace')
              results.value = data.results as BulkPSIResult[]
          }
          else if (data.type === 'preview') {
            const previewRow = data.result as BulkPSIResult
            const targetIndex = mode === 'merge'
              ? results.value.findIndex(r => r.url === previewRow.url)
              : data.index
            if (targetIndex > -1)
              results.value[targetIndex] = previewRow
          }
          else if (data.type === 'status') {
            const targetIndex = mode === 'merge'
              ? results.value.findIndex(r => r.url === data.url)
              : data.index
            const current = results.value[targetIndex]
            if (current) {
              results.value[targetIndex] = { ...current, status: data.status as BulkPSIResult['status'] }
            }
          }
          else if (data.type === 'result') {
            const finalRow = data.result as BulkPSIResult
            const targetIndex = mode === 'merge'
              ? results.value.findIndex(r => r.url === finalRow.url)
              : data.index
            if (targetIndex > -1)
              results.value[targetIndex] = finalRow
          }
          else if (data.type === 'complete') {
            summary.value = mode === 'merge'
              ? buildSummary(results.value)
              : data.summary
            completedAt.value = typeof data.timestamp === 'number'
              ? data.timestamp
              : Date.now()
            loading.value = false
            trackUse()
          }
        }
      }
    }
  }

  processStream().catch((err: Error) => {
    if (err.name === 'AbortError')
      return
    error.value = err.message || 'Stream error'
    loading.value = false
  })
}

function retryFailed() {
  if (failedResults.value.length === 0 || loading.value)
    return
  runTest(failedResults.value.map(r => r.url), 'merge')
}

onUnmounted(() => {
  stopTest()
})

const csvContent = computed(() => {
  if (results.value.length === 0)
    return ''

  const headers = [
    'URL',
    'Source',
    'Performance',
    'LCP',
    'CLS',
    'FCP',
    'TBT',
    'SI',
    'Status',
    'Warning',
    'Error',
  ]
  const rows = results.value.map(r => [
    r.url,
    r.source ?? '',
    String(r.performance ?? 'N/A'),
    r.lcp?.displayValue ?? 'N/A',
    r.cls?.displayValue ?? 'N/A',
    r.fcp?.displayValue ?? 'N/A',
    r.tbt?.displayValue ?? 'N/A',
    r.si?.displayValue ?? 'N/A',
    r.status,
    r.psiWarning ?? '',
    r.error ?? '',
  ])

  return serializeCsv(headers, rows)
})

const jsonExportData = computed(() => {
  if (results.value.length === 0)
    return undefined
  return {
    results: results.value,
    summary: summary.value,
    device: device.value,
    ...(completedAt.value
      ? { timestamp: completedAt.value }
      : {}),
  }
})

const reportMarkdown = computed(() => {
  if (results.value.length === 0)
    return ''
  const header = `| URL | Source | Perf | LCP | CLS | FCP | TBT | SI |`
  const divider = `| --- | --- | --- | --- | --- | --- | --- | --- |`
  const rows = sortedResults.value.map(r => `| ${r.url} | ${r.source === 'psi'
    ? 'PSI'
    : r.source === 'riplh'
      ? 'Fast preview'
      : r.status} | ${r.performance ?? 'N/A'} | ${r.lcp?.displayValue ?? 'N/A'} | ${r.cls?.displayValue ?? 'N/A'} | ${r.fcp?.displayValue ?? 'N/A'} | ${r.tbt?.displayValue ?? 'N/A'} | ${r.si?.displayValue ?? 'N/A'} |`)
  return [
    `# Bulk PageSpeed Test (${device.value})`,
    '',
    header,
    divider,
    ...rows,
  ].join('\n')
})
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Bulk PageSpeed"
      accent="Test"
      description="Test up to 10 URLs at once with instant riplh previews and full PageSpeed Insights API audits. Compare Lighthouse Performance scores and lab metrics, or run full-site scans with Unlighthouse CLI."
      color="amber"
    />

    <ToolCard icon="i-carbon-grid" title="Bulk PageSpeed Test" color="amber" max-width="max-w-5xl">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-4" @submit.prevent="runTest()">
          <div>
            <label for="bulk-pagespeed-urls" class="block text-sm font-medium text-default mb-2">
              Enter URLs <span class="text-muted">(one per line, max 10)</span>
            </label>
            <textarea
              id="bulk-pagespeed-urls"
              v-model="urlInput"
              name="urls"
              rows="8"
              placeholder="https://example.com
https://example.com/about
https://example.com/products
https://example.com/contact
https://example.com/blog
https://example.com/pricing"
              spellcheck="false"
              :disabled="loading"
              class="w-full min-h-[180px] rounded-lg border border-default bg-default px-3 py-2.5 font-mono text-sm text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y disabled:opacity-60"
            />
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs text-muted">
                {{ urlCount }}/10 URLs<template v-if="estimatedWaitLabel">, {{ estimatedWaitLabel }} to run</template>
              </span>
              <div class="flex flex-wrap gap-2">
                <UButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  icon="i-carbon-list"
                  :disabled="loading"
                  class="cursor-pointer"
                  @click="loadSampleUrls"
                >
                  Load samples
                </UButton>
                <UButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  icon="i-carbon-copy"
                  :disabled="loading"
                  class="cursor-pointer"
                  @click="pasteFromClipboard"
                >
                  Paste
                </UButton>
                <UButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  icon="i-carbon-close"
                  :disabled="loading || !urlInput"
                  class="cursor-pointer"
                  @click="urlInput = ''"
                >
                  Clear
                </UButton>
              </div>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div class="flex items-center gap-2">
              <span class="text-sm text-muted">Device:</span>
              <ToolDeviceToggle v-model="device" :disabled="loading" show-labels />
            </div>

            <UButton
              type="submit"
              size="lg"
              :loading="loading"
              :disabled="urlCount === 0 || loading"
              color="primary"
              class="w-full sm:w-auto"
            >
              <UIcon name="i-carbon-flash" class="w-4 h-4" />
              Run Bulk Test
            </UButton>
          </div>
        </form>
      </div>

      <!-- Progress State -->
      <div v-if="loading && results.length > 0" role="status" aria-live="polite" aria-busy="true" class="p-4 sm:p-6">
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 10 }"
          :animate="{ opacity: 1, y: 0 }"
          class="p-6 rounded-xl bg-amber-500/8 border border-amber-500/30"
        >
          <!-- Progress bar -->
          <div class="mb-4">
            <div class="flex justify-between text-sm mb-2 gap-2 flex-wrap">
              <span class="font-medium text-highlighted">
                Testing {{ progressStats.total }} URLs
              </span>
              <span class="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                {{ progressStats.completed }}/{{ progressStats.total }} complete · {{ Math.round(progressPercent) }}% · {{ elapsedLabel }}
              </span>
            </div>
            <div role="progressbar" aria-label="Bulk test progress" :aria-valuenow="Math.round(progressPercent)" aria-valuemin="0" aria-valuemax="100" class="h-2 bg-amber-500/20 rounded-full overflow-hidden">
              <div
                class="h-full bg-amber-500 transition-all duration-300"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
          </div>

          <!-- Status breakdown -->
          <div class="flex flex-wrap gap-4 text-sm">
            <div class="flex items-center gap-2">
              <div class="w-2 h-2 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" />
              <span class="text-amber-700 dark:text-amber-300">{{ progressStats.processing }} processing</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-2 h-2 rounded-full bg-zinc-400" />
              <span class="text-muted">{{ progressStats.queued }} queued</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-2 h-2 rounded-full bg-emerald-500" />
              <span class="text-muted">{{ progressStats.completed }} done</span>
            </div>
          </div>

          <p class="mt-4 text-xs text-amber-700 dark:text-amber-400">
            Processing 5 URLs at a time. Fast SSR previews arrive first, followed by full Lighthouse audits.
          </p>
        </div>
      </div>

      <!-- Initial Loading State (before results arrive) -->
      <ToolLoadingPill v-else-if="loading" message="Starting bulk PageSpeed test..." color="amber" :started-at="startedAt" expected="Fast previews arrive in 1 to 3 seconds; full audits take up to 35 seconds per wave." />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Results Section -->
      <div v-if="results.length > 0" class="space-y-6">
        <!-- Summary Cards (only show when complete) -->
        <div
          v-if="summary"
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          class="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 sm:p-6 pb-0"
        >
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold font-mono tabular-nums" :class="getScoreColor(summary.avgPerformance)">
              {{ summary.avgPerformance }}
            </div>
            <div class="text-xs text-muted mt-1">
              Avg. Performance
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
              {{ summary.goodCount }}
            </div>
            <div class="text-xs text-muted mt-1">
              Good (90+)
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold font-mono text-amber-700 dark:text-amber-400 tabular-nums">
              {{ summary.needsWorkCount }}
            </div>
            <div class="text-xs text-muted mt-1">
              Needs improvement (50 to 89)
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold font-mono text-rose-700 dark:text-rose-400 tabular-nums">
              {{ summary.poorCount }}
            </div>
            <div class="text-xs text-muted mt-1">
              Poor (&lt;50)
            </div>
          </div>
        </div>

        <!-- Results Table -->
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 20 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ delay: 0.1 }"
        >
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="bg-default border-b border-default">
                  <th
                    class="text-left px-4 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors"
                    @click="toggleSort('url')"
                  >
                    <div class="flex items-center gap-1">
                      URL
                      <UIcon
                        v-if="sortColumn === 'url'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors"
                    @click="toggleSort('performance')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      Perf
                      <UIcon
                        v-if="sortColumn === 'performance'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors hidden sm:table-cell"
                    @click="toggleSort('lcp')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      LCP
                      <UIcon
                        v-if="sortColumn === 'lcp'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors hidden sm:table-cell"
                    @click="toggleSort('cls')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      CLS
                      <UIcon
                        v-if="sortColumn === 'cls'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors hidden md:table-cell"
                    @click="toggleSort('fcp')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      FCP
                      <UIcon
                        v-if="sortColumn === 'fcp'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors hidden md:table-cell"
                    @click="toggleSort('tbt')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      TBT
                      <UIcon
                        v-if="sortColumn === 'tbt'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th
                    class="text-center px-3 py-3 font-medium text-default cursor-pointer hover:bg-muted transition-colors hidden lg:table-cell"
                    @click="toggleSort('si')"
                  >
                    <div class="flex items-center justify-center gap-1">
                      SI
                      <UIcon
                        v-if="sortColumn === 'si'"
                        :name="sortDirection === 'asc' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                        class="w-3 h-3"
                      />
                    </div>
                  </th>
                  <th class="text-center px-3 py-3 font-medium text-default">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(item, idx) in sortedResults"
                  :key="item.url"
                  v-motion="{}"
                  :initial="{ opacity: 0, x: -10 }"
                  :animate="{ opacity: 1, x: 0 }"
                  :transition="{ delay: idx * 0.05 }"
                  class="border-b border-default last:border-0 hover:bg-muted/50 transition-colors"
                >
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <NuxtLink
                        :to="{ path: '/tools/pagespeed-insights-performance', query: { url: item.url, strategy: device } }"
                        class="text-amber-700 dark:text-amber-400 hover:underline font-mono text-xs truncate block max-w-[190px] md:max-w-[280px]"
                        :title="`Inspect ${item.url} in PageSpeed Insights Performance`"
                      >
                        {{ formatUrl(item.url) }}
                      </NuxtLink>
                      <a
                        :href="item.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-muted hover:text-highlighted shrink-0 p-0.5"
                        :aria-label="`Open ${formatUrl(item.url)} in new tab`"
                        title="Open site in new tab"
                      >
                        <UIcon name="i-carbon-launch" class="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                    <div class="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span
                        v-if="item.source === 'riplh'"
                        class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-sky-500/12 text-sky-700 dark:text-sky-400"
                      >
                        Fast preview
                      </span>
                      <span
                        v-else-if="item.source === 'psi' && item.status === 'success'"
                        class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                      >
                        PSI
                      </span>
                    </div>
                    <p
                      v-if="item.psiWarning"
                      class="mt-1 text-xs text-amber-700 dark:text-amber-400 truncate max-w-[220px] md:max-w-[340px]"
                      :title="item.psiWarning"
                    >
                      PSI fallback: {{ item.psiWarning }}
                    </p>
                    <p
                      v-if="item.status === 'error' && item.error"
                      class="mt-1 text-xs text-rose-700 dark:text-rose-400 truncate max-w-[220px] md:max-w-[340px]"
                      :title="item.error"
                    >
                      {{ item.error }}
                    </p>
                  </td>
                  <td class="px-3 py-3 text-center">
                    <div
                      v-if="item.performance !== null && (item.status === 'success' || item.source === 'riplh')"
                      class="inline-flex items-center justify-center w-10 h-10 rounded-full font-mono tabular-nums font-bold text-[#07080A] text-sm"
                      :class="[getScoreBg(item.performance), item.source === 'riplh' && item.status === 'processing' ? 'opacity-80 ring-2 ring-sky-500/50' : '']"
                      :title="item.source === 'riplh' ? 'Estimated score from fast preview' : 'Lighthouse Performance score'"
                    >
                      {{ item.performance }}
                    </div>
                    <div
                      v-else-if="item.status === 'processing'"
                      class="inline-flex items-center justify-center w-10 h-10 rounded-full border-2 border-amber-500/40"
                    >
                      <UIcon name="i-carbon-renew" class="w-5 h-5 text-amber-500 animate-spin motion-reduce:animate-none" />
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden sm:table-cell">
                    <div v-if="item.lcp" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(item.lcp.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(item.lcp.rating)" class="text-xs font-mono tabular-nums">
                        {{ item.lcp.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden sm:table-cell">
                    <div v-if="item.cls" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(item.cls.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(item.cls.rating)" class="text-xs font-mono tabular-nums">
                        {{ item.cls.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden md:table-cell">
                    <div v-if="item.fcp" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(item.fcp.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(item.fcp.rating)" class="text-xs font-mono tabular-nums">
                        {{ item.fcp.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden md:table-cell">
                    <div v-if="item.tbt" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(item.tbt.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(item.tbt.rating)" class="text-xs font-mono tabular-nums">
                        {{ item.tbt.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden lg:table-cell">
                    <div v-if="item.si" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(item.si.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(item.si.rating)" class="text-xs font-mono tabular-nums">
                        {{ item.si.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed font-mono text-xs">N/A</span>
                  </td>
                  <td class="px-3 py-3 text-center">
                    <!-- Queued -->
                    <span
                      v-if="item.status === 'queued'"
                      class="inline-flex items-center gap-1 text-xs text-muted"
                    >
                      <span class="w-2 h-2 rounded-full bg-zinc-400" />
                      Queued
                    </span>
                    <!-- Processing -->
                    <span
                      v-else-if="item.status === 'processing'"
                      class="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400"
                    >
                      <UIcon name="i-carbon-renew" class="w-4 h-4 animate-spin motion-reduce:animate-none" />
                      {{ item.source === 'riplh' ? 'PSI running' : 'Testing' }}
                    </span>
                    <!-- Success with PSI warning (riplh fallback) -->
                    <UTooltip v-else-if="item.status === 'success' && item.psiWarning" :text="item.psiWarning">
                      <span class="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                        <UIcon name="i-carbon-warning" class="w-4 h-4" />
                        Preview
                      </span>
                    </UTooltip>
                    <!-- Success -->
                    <UIcon
                      v-else-if="item.status === 'success'"
                      name="i-carbon-checkmark-outline"
                      class="w-5 h-5 text-emerald-600 dark:text-emerald-400"
                    />
                    <!-- Error -->
                    <UTooltip v-else :text="item.error || 'Failed'">
                      <span class="inline-flex items-center gap-1 text-xs text-rose-700 dark:text-rose-400">
                        <UIcon
                          name="i-carbon-close-outline"
                          class="w-4 h-4"
                        />
                        Failed
                      </span>
                    </UTooltip>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Export & Retry Actions -->
          <div class="px-4 py-3 bg-muted/60 border-t border-default flex flex-wrap items-center justify-between gap-2">
            <ToolActionBar
              :markdown="reportMarkdown"
              :json-data="jsonExportData"
              json-filename="bulk-pagespeed-results.json"
              :csv-content="csvContent"
              csv-filename="bulk-pagespeed-results.csv"
            >
              <UButton
                type="button"
                size="xs"
                variant="outline"
                color="neutral"
                class="cursor-pointer min-h-11 sm:min-h-8"
                icon="i-carbon-renew"
                :disabled="loading"
                @click="runTest()"
              >
                Re-test
              </UButton>
              <UButton
                v-if="failedResults.length"
                type="button"
                size="xs"
                variant="soft"
                color="error"
                class="cursor-pointer min-h-11 sm:min-h-8"
                icon="i-carbon-renew"
                :disabled="loading"
                @click="retryFailed"
              >
                Retry Failed ({{ failedResults.length }})
              </UButton>
            </ToolActionBar>
          </div>
        </div>

        <!-- CLI Command -->
        <div class="px-4 sm:px-6 pb-2">
          <ToolCliCommand
            :site="firstTestedUrl"
            description="Skip the 10-URL batch cap and scan every route on your site automatically."
          />
        </div>
      </div>

      <!-- Feedback -->
      <div v-if="summary || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="bulk-pagespeed"
          :ready="!!summary"
          :has-error="Boolean(error) || (summary?.errorCount ?? 0) > 0"
          :context="{ device, urlCount: summary?.totalUrls ?? urlCount, errorCount: summary?.errorCount ?? 0, hasError: Boolean(error) || (summary?.errorCount ?? 0) > 0 }"
        />
      </div>

      <ToolEmptyState v-if="!results.length && !loading && !error" icon="i-carbon-grid" message="Enter URLs to run a bulk PageSpeed test" hint="Test up to 10 URLs at once" />
    </ToolCard>

    <!-- FAQ Section -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <ToolFaq :faqs="faqs" color="amber" />

        <!-- Related Guides -->
        <div class="mt-10 text-center">
          <h3 class="text-sm font-semibold text-highlighted mb-4">
            Related Guides
          </h3>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Fix LCP Issues
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Fix CLS Issues
            </UButton>
            <UButton to="/learn-lighthouse/bulk-lighthouse-testing" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Bulk Testing Guide
            </UButton>
            <UButton to="/glossary/speed-index" variant="ghost" size="sm">
              <UIcon name="i-carbon-time" class="w-4 h-4 mr-1" />
              Understand Speed Index
            </UButton>
          </div>
        </div>
      </div>
    </section>

    <!-- Upsell Section -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 md:p-8">
          <div class="flex items-center gap-2.5 mb-4">
            <UIcon name="i-carbon-rocket" class="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
            <h3 class="text-xl font-bold text-highlighted">
              Need to scan your entire site?
            </h3>
          </div>

          <p class="text-muted mb-6 max-w-xl">
            Unlighthouse automatically discovers and audits hundreds of pages on your site. Get comprehensive performance insights with a single command.
          </p>

          <div class="bg-[#111316] dark:bg-[#07080A] border border-default rounded-lg p-4 mb-6 font-mono text-sm">
            <span class="text-emerald-400 font-bold">$</span>
            <span class="text-[var(--ul-chalk)]"> npx unlighthouse@beta</span>
            <span class="text-amber-400"> --site</span>
            <span class="text-sky-400"> example.com</span>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <UButton
              to="/v1/guide/getting-started/installation"
              color="neutral"
              size="lg"
              class="w-full sm:w-auto justify-center"
              trailing-icon="i-carbon-arrow-right"
            >
              Try Unlighthouse v1
            </UButton>
            <UButton
              to="/v1/integrations/ci"
              size="lg"
              variant="outline"
              color="neutral"
              class="w-full sm:w-auto justify-center"
            >
              <UIcon name="i-carbon-cloud" class="w-4 h-4" />
              Automate Audits in CI
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
