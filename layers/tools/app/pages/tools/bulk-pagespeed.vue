<script setup lang="ts">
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
    answer: 'Each URL receives a Lighthouse lab audit showing the Lighthouse Performance score (0 to 100), LCP, CLS, TBT, FCP, Speed Index, and score-band counts. Export the full table to CSV or JSON.',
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

interface MetricResult {
  value: number
  displayValue: string
  rating: 'good' | 'needs-improvement' | 'poor'
}

interface BulkPSIResult {
  url: string
  status: 'queued' | 'processing' | 'success' | 'error'
  performance: number | null
  lcp: MetricResult | null
  cls: MetricResult | null
  fcp: MetricResult | null
  tbt: MetricResult | null
  si: MetricResult | null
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
const startedAt = ref<number>()
const sortColumn = ref<'url' | 'performance' | 'lcp' | 'cls' | 'fcp' | 'tbt'>('performance')
const sortDirection = ref<'asc' | 'desc'>('desc')
let eventSource: EventSource | null = null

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
    readClipboardText().then((result) => {
      if (result._tag === 'Ok')
        urlInput.value = result.text
      else
        error.value = result.message
    })
  }
}

function stopTest() {
  if (eventSource) {
    eventSource.close()
    eventSource = null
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

  loading.value = true
  startedAt.value = Date.now()
  error.value = null
  if (mode === 'replace') {
    results.value = []
  }
  else {
    const retrySet = new Set(urls)
    results.value = results.value.map(result =>
      retrySet.has(result.url)
        ? {
            ...result,
            status: 'queued',
            performance: null,
            lcp: null,
            cls: null,
            fcp: null,
            tbt: null,
            si: null,
            error: undefined,
          }
        : result,
    )
  }
  summary.value = null

  // POST to get SSE stream
  // We need to use fetch + ReadableStream since EventSource only supports GET
  const response = await fetch('/api/tools/bulk-pagespeed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls, device: device.value }),
  }).catch((err) => {
    error.value = err.message || 'Failed to connect'
    loading.value = false
    return null
  })

  if (!response) {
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
            const result = data.result as BulkPSIResult
            const targetIndex = mode === 'merge'
              ? results.value.findIndex(r => r.url === result.url)
              : data.index
            if (targetIndex > -1)
              results.value[targetIndex] = result
          }
          else if (data.type === 'complete') {
            summary.value = mode === 'merge'
              ? buildSummary(results.value)
              : data.summary
            loading.value = false
            trackUse()
          }
        }
      }
    }
  }

  processStream().catch((err) => {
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

function escapeCSVCell(value: unknown) {
  const text = String(value ?? '')
  if (!/[",\n\r]/.test(text))
    return text
  return `"${text.replace(/"/g, '""')}"`
}

function exportCSV() {
  if (results.value.length === 0)
    return

  const headers = [
    'URL',
    'Performance',
    'LCP',
    'CLS',
    'FCP',
    'TBT',
    'Status',
    'Error',
  ]
  const rows = results.value.map(r => [
    r.url,
    r.performance ?? 'N/A',
    r.lcp?.displayValue ?? 'N/A',
    r.cls?.displayValue ?? 'N/A',
    r.fcp?.displayValue ?? 'N/A',
    r.tbt?.displayValue ?? 'N/A',
    r.status,
    r.error ?? '',
  ])

  const csv = [headers, ...rows]
    .map(row => row.map(escapeCSVCell).join(','))
    .join('\n')
  downloadFile(csv, 'bulk-pagespeed-results.csv', 'text/csv')
}

function exportJSON() {
  if (results.value.length === 0)
    return
  const exportData = {
    results: results.value,
    summary: summary.value,
    device: device.value,
    timestamp: Date.now(),
  }
  downloadFile(JSON.stringify(exportData, null, 2), 'bulk-pagespeed-results.json', 'application/json')
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Bulk PageSpeed"
      accent="Test"
      description="Test up to 10 URLs at once with the PageSpeed Insights API. Compare Lighthouse Performance scores and lab metrics, or run full-site scans with Unlighthouse CLI."
      color="amber"
    />

    <ToolCard icon="i-carbon-grid" title="Bulk PageSpeed Test" color="amber" max-width="max-w-5xl">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <div class="space-y-4">
          <div>
            <label for="bulk-pagespeed-urls" class="block text-sm font-medium text-default mb-2">
              Enter URLs <span class="text-muted">(one per line, max 10)</span>
            </label>
            <textarea
              id="bulk-pagespeed-urls"
              v-model="urlInput"
              name="urls"
              rows="10"
              placeholder="https://example.com
https://example.com/about
https://example.com/products
https://example.com/contact
https://example.com/blog
https://example.com/pricing"
              spellcheck="false"
              :disabled="loading"
              class="w-full min-h-[200px] rounded-lg border border-default bg-default px-3 py-2.5 font-mono text-sm text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y disabled:opacity-60"
            />
            <div class="mt-2 flex items-center justify-between">
              <span class="text-xs text-muted">
                {{ urlCount }}/10 URLs<template v-if="estimatedWaitLabel">, {{ estimatedWaitLabel }} to run</template>
              </span>
              <div class="flex gap-2">
                <UButton
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  icon="i-carbon-copy"
                  :disabled="loading"
                  @click="pasteFromClipboard"
                >
                  Paste
                </UButton>
                <UButton
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  icon="i-carbon-close"
                  :disabled="loading || !urlInput"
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
              size="lg"
              :loading="loading"
              :disabled="urlCount === 0 || loading"
              color="primary"
              class="w-full sm:w-auto"
              @click="runTest()"
            >
              <UIcon name="i-carbon-flash" class="w-4 h-4" />
              Run Bulk Test
            </UButton>
          </div>
        </div>
      </div>

      <!-- Progress State -->
      <div v-if="loading && results.length > 0" role="status" aria-live="polite" aria-busy="true" class="p-4 sm:p-6">
        <div
          v-motion="{}"
          :initial="{ opacity: 0, y: 10 }"
          :animate="{ opacity: 1, y: 0 }"
          class="p-6 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800"
        >
          <!-- Progress bar -->
          <div class="mb-4">
            <div class="flex justify-between text-sm mb-2">
              <span class="font-medium text-amber-900 dark:text-amber-100">
                Testing {{ progressStats.total }} URLs
              </span>
              <span class="text-amber-700 dark:text-amber-300">
                {{ progressStats.completed }}/{{ progressStats.total }} complete · {{ Math.round(progressPercent) }}% · {{ elapsedLabel }}
              </span>
            </div>
            <div role="progressbar" aria-label="Bulk test progress" :aria-valuenow="Math.round(progressPercent)" aria-valuemin="0" aria-valuemax="100" class="h-2 bg-amber-200 dark:bg-amber-800 rounded-full overflow-hidden">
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
              <div class="w-2 h-2 rounded-full bg-gray-400" />
              <span class="text-muted">{{ progressStats.queued }} queued</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-2 h-2 rounded-full bg-green-500" />
              <span class="text-muted">{{ progressStats.completed }} done</span>
            </div>
          </div>

          <p class="mt-4 text-xs text-amber-600 dark:text-amber-400">
            Processing 3 URLs at a time. Each URL takes up to 2 minutes for a full Lighthouse audit.
          </p>
        </div>
      </div>

      <!-- Initial Loading State (before results arrive) -->
      <ToolLoadingPill v-else-if="loading" message="Starting bulk PageSpeed test..." color="amber" :started-at="startedAt" expected="The first result usually arrives within 30 seconds." />

      <!-- Error -->
      <UAlert
        v-if="error"
        color="error"
        variant="subtle"
        icon="i-carbon-warning"
        class="mx-4 sm:mx-6 my-4"
        :title="error"
      />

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
            <div class="text-3xl font-bold tabular-nums" :class="getScoreColor(summary.avgPerformance)">
              {{ summary.avgPerformance }}
            </div>
            <div class="text-xs text-muted mt-1">
              Avg. Performance
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold text-green-500 tabular-nums">
              {{ summary.goodCount }}
            </div>
            <div class="text-xs text-muted mt-1">
              Good (90+)
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold text-orange-500 tabular-nums">
              {{ summary.needsWorkCount }}
            </div>
            <div class="text-xs text-muted mt-1">
              Needs improvement (50-89)
            </div>
          </div>
          <div class="p-4 rounded-xl bg-elevated border border-default text-center">
            <div class="text-3xl font-bold text-red-500 tabular-nums">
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
                  <th class="text-center px-3 py-3 font-medium text-default">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(result, idx) in sortedResults"
                  :key="result.url"
                  v-motion="{}"
                  :initial="{ opacity: 0, x: -10 }"
                  :animate="{ opacity: 1, x: 0 }"
                  :transition="{ delay: idx * 0.05 }"
                  class="border-b border-default last:border-0 hover:bg-muted/50 transition-colors"
                >
                  <td class="px-4 py-3">
                    <a
                      :href="result.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-amber-600 dark:text-amber-400 hover:underline font-mono text-xs truncate block max-w-[200px] md:max-w-[300px]"
                      :title="result.url"
                    >
                      {{ formatUrl(result.url) }}
                    </a>
                    <p
                      v-if="result.status === 'error' && result.error"
                      class="mt-1 text-xs text-red-600 dark:text-red-400 truncate max-w-[220px] md:max-w-[360px]"
                      :title="result.error"
                    >
                      {{ result.error }}
                    </p>
                  </td>
                  <td class="px-3 py-3 text-center">
                    <div
                      v-if="result.status === 'success' && result.performance !== null"
                      class="inline-flex items-center justify-center w-10 h-10 rounded-full font-mono tabular-nums font-bold text-[#07080A] text-sm"
                      :class="getScoreBg(result.performance)"
                    >
                      {{ result.performance }}
                    </div>
                    <div
                      v-else-if="result.status === 'processing'"
                      class="inline-flex items-center justify-center w-10 h-10 rounded-full border-2 border-amber-300 dark:border-amber-700"
                    >
                      <UIcon name="i-carbon-renew" class="w-5 h-5 text-amber-500 animate-spin motion-reduce:animate-none" />
                    </div>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden sm:table-cell">
                    <div v-if="result.lcp" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(result.lcp.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(result.lcp.rating)" class="text-xs tabular-nums">
                        {{ result.lcp.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden sm:table-cell">
                    <div v-if="result.cls" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(result.cls.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(result.cls.rating)" class="text-xs tabular-nums">
                        {{ result.cls.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden md:table-cell">
                    <div v-if="result.fcp" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(result.fcp.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(result.fcp.rating)" class="text-xs tabular-nums">
                        {{ result.fcp.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                  <td class="px-3 py-3 text-center hidden md:table-cell">
                    <div v-if="result.tbt" class="flex items-center justify-center gap-1">
                      <span :class="getRatingDot(result.tbt.rating)" class="w-1.5 h-1.5 rounded-full" />
                      <span :class="getRatingColor(result.tbt.rating)" class="text-xs tabular-nums">
                        {{ result.tbt.displayValue }}
                      </span>
                    </div>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                  <td class="px-3 py-3 text-center">
                    <!-- Queued -->
                    <span
                      v-if="result.status === 'queued'"
                      class="inline-flex items-center gap-1 text-xs text-muted"
                    >
                      <span class="w-2 h-2 rounded-full bg-gray-400" />
                      Queued
                    </span>
                    <!-- Processing -->
                    <span
                      v-else-if="result.status === 'processing'"
                      class="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400"
                    >
                      <UIcon name="i-carbon-renew" class="w-4 h-4 animate-spin motion-reduce:animate-none" />
                      Testing
                    </span>
                    <!-- Success -->
                    <UIcon
                      v-else-if="result.status === 'success'"
                      name="i-carbon-checkmark-outline"
                      class="w-5 h-5 text-green-500"
                    />
                    <!-- Error -->
                    <UTooltip v-else :text="result.error || 'Failed'">
                      <span class="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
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

          <!-- Export Actions -->
          <div class="px-4 py-3 bg-muted/60 border-t border-default flex flex-wrap gap-2">
            <UButton
              size="sm"
              variant="outline"
              color="neutral"
              icon="i-carbon-document-download"
              @click="exportCSV"
            >
              Export CSV
            </UButton>
            <UButton
              size="sm"
              variant="outline"
              color="neutral"
              icon="i-carbon-code"
              @click="exportJSON"
            >
              Export JSON
            </UButton>
            <UButton
              size="sm"
              variant="outline"
              color="neutral"
              icon="i-carbon-renew"
              @click="runTest()"
            >
              Re-test
            </UButton>
            <UButton
              v-if="failedResults.length"
              size="sm"
              variant="soft"
              color="error"
              icon="i-carbon-renew"
              :disabled="loading"
              @click="retryFailed"
            >
              Retry Failed ({{ failedResults.length }})
            </UButton>
          </div>
        </div>
      </div>

      <!-- Feedback -->
      <div v-if="summary || error" class="px-4 sm:px-6 pb-4">
        <ToolFeedback
          tool-id="bulk-pagespeed"
          :ready="!!summary"
          :has-error="!!error || (summary?.errorCount ?? 0) > 0"
          :context="{ device, urlCount: summary?.totalUrls ?? 0, errorCount: summary?.errorCount ?? 0, hasError: !!error || (summary?.errorCount ?? 0) > 0 }"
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
            <span class="text-[#F2EFE8]"> npx unlighthouse@beta</span>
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
              to="/integrations/ci"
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
