<script setup lang="ts">
import type { ParsedHarEntry } from '../../utils/har'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-search',
    ariaLabel: 'HAR File Viewer',
  },
})

const faqs = [
  {
    question: 'What is a HAR file?',
    answer: 'A HAR (HTTP Archive) file is a JSON log of every HTTP transaction between a browser and a site. It records URLs, headers, timing phases, status codes, and transfer sizes so you can debug slow requests, redirect chains, and failed API calls.',
  },
  {
    question: 'Can I use this instead of Google HAR Analyzer?',
    answer: 'Yes. This viewer parses HAR files inside your browser with zero server uploads. You get a network waterfall, timing phases, status codes, domain totals, cache hit rate, and HTTP protocol distribution without sending sensitive cookies or tokens over the network.',
  },
  {
    question: 'How do I export a HAR file from Chrome?',
    answer: 'Open Chrome DevTools (F12), select the Network tab, and reload the page. Right-click the request list and select "Save all as HAR with content," or click the download icon in the Network toolbar. Enable "Preserve log" first if you need to capture redirects.',
  },
  {
    question: 'How do I export a HAR file from Firefox?',
    answer: 'Open Firefox DevTools (F12), select the Network tab, and reload the page. Click the gear icon and choose "Save All As HAR." Firefox exports include the same request timing and header fields as Chrome.',
  },
  {
    question: 'Is my data safe when using this HAR viewer?',
    answer: 'Yes. Everything runs locally in your browser and no file is uploaded to a server. However, OWASP warns that HAR files capture full request payloads, including plaintext passwords in postData and active Cookie tokens. Always sanitize sensitive headers before sharing a HAR file publicly.',
  },
  {
    question: 'How do I read a network waterfall chart?',
    answer: 'Each horizontal bar represents one HTTP request split into colored timing phases. A staircase pattern shows sequential loading, while aligned bars show HTTP/2 or HTTP/3 multiplexing. Long "TTFB" (wait) bars point to slow server responses, and long "receive" bars indicate large payloads.',
  },
  {
    question: 'Why is my HAR file so large?',
    answer: 'HAR exports include full response bodies by default, with binary files like images and fonts base64-encoded. A single page load often produces a 5 to 50 MB file. Export without response bodies when you only need timing and header data.',
  },
]

useToolSeo({
  title: 'HAR File Viewer: Browser-Side Network Waterfall Analyzer',
  description: 'Inspect HAR files in your browser with zero uploads. View network waterfalls, request timing phases, domain totals, and HTTP protocols.',
  faqs,
})

const { report, error, loading, loadFromFile, loadFromText, clear } = useToolHarReport()

const { trackUse } = useToolTracking('har-viewer')
watch(report, (r) => {
  if (r)
    trackUse()
})

const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const pasteText = ref('')
const showPasteModal = ref(false)
const sortKey = ref<'time' | 'size' | 'status' | 'url'>('time')
const sortAsc = ref(false)
const expandedEntry = ref<number | null>(null)

function handleDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file)
    loadFromFile(file)
}

function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file)
    loadFromFile(file)
}

function handlePaste() {
  if (pasteText.value.trim()) {
    loadFromText(pasteText.value)
    showPasteModal.value = false
    pasteText.value = ''
  }
}

function loadSample() {
  loading.value = true
  $fetch('/har-sample.json')
    .then((data) => {
      loadFromText(JSON.stringify(data))
    })
    .catch(() => {
      error.value = 'Failed to load sample HAR file'
      loading.value = false
    })
}

function truncateUrl(url: string, maxLen = 60): string {
  const u = new URL(url)
  const path = u.pathname + u.search
  if (path.length <= maxLen)
    return path
  return `${path.slice(0, maxLen - 3)}...`
}

function getStatusBadgeClass(status: number): string {
  if (status >= 200 && status < 300)
    return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
  if (status >= 300 && status < 400)
    return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
  if (status >= 400 && status < 500)
    return 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300'
  if (status >= 500)
    return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
  return 'bg-muted text-muted'
}

const timingColors: Record<string, string> = {
  blocked: 'bg-zinc-400',
  dns: 'bg-sky-500',
  connect: 'bg-amber-500',
  ssl: 'bg-rose-500',
  send: 'bg-emerald-500',
  wait: 'bg-sky-600',
  receive: 'bg-emerald-400',
}

const resourceColors: Record<string, string> = {
  script: 'bg-amber-500',
  font: 'bg-rose-500',
  stylesheet: 'bg-sky-500',
  document: 'bg-emerald-500',
  image: 'bg-rose-400',
  other: 'bg-zinc-400',
  media: 'bg-sky-400',
}

const sortedEntries = computed(() => {
  if (!report.value)
    return []
  const entries = [...report.value.entries]
  const key = sortKey.value
  const asc = sortAsc.value

  entries.sort((a, b) => {
    let cmp = 0
    if (key === 'time')
      cmp = a.time - b.time
    else if (key === 'size')
      cmp = a.transferSize - b.transferSize
    else if (key === 'status')
      cmp = a.status - b.status
    else if (key === 'url')
      cmp = a.url.localeCompare(b.url)
    return asc
      ? cmp
      : -cmp
  })
  return entries
})

function toggleSort(key: typeof sortKey.value) {
  if (sortKey.value === key) {
    sortAsc.value = !sortAsc.value
  }
  else {
    sortKey.value = key
    sortAsc.value = key === 'url'
  }
}

function getSortIcon(key: string) {
  if (sortKey.value !== key)
    return 'i-carbon-arrows-vertical'
  return sortAsc.value ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'
}

// Waterfall: show top 100 entries by start time
const waterfallEntries = computed(() => {
  if (!report.value)
    return []
  return [...report.value.entries]
    .sort((a, b) => a.startedDateTime - b.startedDateTime)
    .slice(0, 100)
})

function getTimingBarStyle(entry: ParsedHarEntry) {
  if (!report.value)
    return {}
  const total = report.value.totalTime || 1
  const left = (entry.startedDateTime / total) * 100
  const width = Math.max((entry.time / total) * 100, 0.3)
  return { left: `${left}%`, width: `${width}%` }
}

function getTimingPhaseWidths(entry: ParsedHarEntry) {
  const total = entry.time || 1
  return Object.entries(entry.timings)
    .filter(([_, v]) => v > 0)
    .map(([phase, v]) => ({
      phase,
      width: `${(v / total) * 100}%`,
      color: timingColors[phase] || 'bg-gray-300',
    }))
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero title="HAR File" accent="Viewer" description="Inspect HTTP Archive (HAR) waterfalls, request timings, resource weights, and protocol breakdowns locally in your browser. Files never leave your device." color="sky" />

    <ToolCard icon="i-carbon-search" title="HAR File Analyzer" color="sky" max-width="max-w-5xl">
      <div v-if="report" class="flex items-center justify-end gap-1 sm:gap-2 px-4 sm:px-6 py-2">
        <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full">
          HAR {{ report.version }}
        </span>
        <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full">
          {{ report.totalRequests }} requests
        </span>
        <UButton variant="ghost" color="neutral" size="xs" @click="clear">
          <UIcon name="i-carbon-close" class="w-4 h-4" />
          <span class="hidden sm:inline">Clear</span>
        </UButton>
      </div>

      <!-- Upload Zone -->
      <div v-if="!report && !loading" class="p-6">
        <div
          class="relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-all cursor-pointer"
          :class="isDragging
            ? 'border-sky-500 bg-sky-500/10'
            : 'border-default hover:border-sky-500/50 hover:bg-default/50'"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
          @click="fileInput?.click()"
        >
          <input
            ref="fileInput"
            type="file"
            accept=".har,.json,application/json"
            class="hidden"
            @change="handleFileSelect"
          >

          <div class="flex flex-col items-center">
            <UIcon name="i-carbon-upload" class="w-8 h-8 text-muted mb-3" aria-hidden="true" />
            <p class="text-base font-medium text-highlighted mb-2">
              Drop your HAR file here
            </p>
            <p class="text-sm text-muted mb-4">
              or click to browse files
            </p>
            <div class="flex flex-wrap justify-center gap-2">
              <UButton variant="soft" size="sm" color="primary" @click.stop="showPasteModal = true">
                <UIcon name="i-carbon-copy" class="w-4 h-4 mr-1" />
                Paste JSON
              </UButton>
              <UButton variant="soft" size="sm" color="neutral" @click.stop="loadSample">
                <UIcon name="i-carbon-chemistry" class="w-4 h-4 mr-1" />
                Load Sample
              </UButton>
            </div>
          </div>
        </div>

        <div class="mt-6 p-4 rounded-lg bg-muted/60 border border-default">
          <p class="text-xs font-medium text-default mb-2">
            How to export a HAR file:
          </p>
          <ol class="text-xs text-muted space-y-1 list-decimal list-inside">
            <li>Open Chrome DevTools (F12) → Network tab</li>
            <li>Reload the page to capture all requests</li>
            <li>Right-click the request list → "Save all as HAR with content"</li>
          </ol>
        </div>
      </div>

      <ToolLoadingPill v-if="loading" message="Parsing HAR file..." color="sky" />

      <!-- Error -->
      <UAlert
        v-if="error"
        color="error"
        variant="subtle"
        icon="i-carbon-warning"
        class="mx-4 sm:mx-6 my-4"
      >
        <template #title>
          {{ error }}
        </template>
      </UAlert>

      <!-- Results -->
      <div v-if="report" class="p-4 sm:p-6 space-y-6">
        <!-- Page Info -->
        <div v-if="report?.pages?.length" class="p-3 rounded-lg bg-muted/60">
          <div class="flex items-center gap-2 min-w-0">
            <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" />
            <span class="text-sm text-default truncate">{{ report.pages[0]?.title }}</span>
          </div>
        </div>

        <!-- Summary Stats -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ report?.totalRequests }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ formatBytes(report?.totalTransferSize || 0) }}
            </p>
            <p class="text-xs text-muted">
              Transfer Size
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ formatMs(report?.totalTime || 0) }}
            </p>
            <p class="text-xs text-muted">
              Total Time
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ report?.domainBreakdown?.length }}
            </p>
            <p class="text-xs text-muted">
              Domains
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ (report.cacheStats.hitRate * 100).toFixed(0) }}%
            </p>
            <p class="text-xs text-muted">
              Cache Hit Rate
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted">
              {{ formatBytes(report.totalSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed
            </p>
          </div>
        </div>

        <!-- Waterfall Chart -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-menu" class="w-4 h-4 text-sky-500" />
            Network Waterfall
            <span class="text-xs font-normal text-muted">(first {{ waterfallEntries.length }} requests)</span>
          </h2>

          <!-- Timing legend -->
          <div class="flex flex-wrap gap-3 mb-3">
            <div v-for="(color, phase) in timingColors" :key="phase" class="flex items-center gap-1">
              <div class="w-3 h-2 rounded-sm" :class="[color]" />
              <span class="text-[10px] text-muted capitalize">{{ phase === 'wait' ? 'TTFB' : phase }}</span>
            </div>
          </div>

          <div class="overflow-x-auto rounded-lg border border-default">
            <div class="min-w-[700px]">
              <div
                v-for="(entry, idx) in waterfallEntries"
                :key="idx"
                class="flex items-center gap-2 px-3 py-1 border-b border-default/50 hover:bg-muted/50 text-xs"
              >
                <!-- URL + status -->
                <div class="w-[280px] shrink-0 flex items-center gap-2 min-w-0">
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0" :class="[getStatusBadgeClass(entry.status)]">
                    {{ entry.status }}
                  </span>
                  <span class="truncate text-default font-mono" :title="entry.url">
                    {{ truncateUrl(entry.url, 40) }}
                  </span>
                </div>

                <!-- Timing bar -->
                <div class="flex-1 h-5 relative bg-muted rounded-sm overflow-hidden">
                  <div
                    class="absolute top-0 h-full flex rounded-sm overflow-hidden"
                    :style="getTimingBarStyle(entry)"
                  >
                    <div
                      v-for="phase in getTimingPhaseWidths(entry)"
                      :key="phase.phase"
                      :class="phase.color"
                      :style="{ width: phase.width }"
                      class="h-full"
                    />
                  </div>
                </div>

                <!-- Time -->
                <div class="w-[60px] shrink-0 text-right text-muted font-mono">
                  {{ formatMs(entry.time) }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Resource Breakdown -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-pie" class="w-4 h-4 text-sky-500" />
            Resource Breakdown
          </h2>

          <!-- Stacked bar -->
          <div class="h-4 rounded-full overflow-hidden flex mb-4">
            <div
              v-for="res in report.resourceBreakdown"
              :key="res.type"
              :class="resourceColors[res.type] || 'bg-gray-400'"
              :style="{ width: `${(res.size / report.totalTransferSize) * 100}%` }"
              class="h-full"
              :title="`${res.label}: ${formatBytes(res.size)}`"
            />
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div
              v-for="res in report.resourceBreakdown"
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
                {{ res.count }} {{ res.count === 1 ? 'request' : 'requests' }}
              </p>
            </div>
          </div>
        </div>

        <!-- Request Table -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-table" class="w-4 h-4 text-sky-500" />
            All Requests
          </h2>

          <div class="rounded-lg border border-default overflow-x-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/60">
                <tr>
                  <th class="text-left p-2 font-medium text-muted cursor-pointer hover:text-highlighted" @click="toggleSort('url')">
                    <span class="flex items-center gap-1">URL <UIcon :name="getSortIcon('url')" class="w-3 h-3" /></span>
                  </th>
                  <th class="text-left p-2 font-medium text-muted cursor-pointer hover:text-highlighted w-16" @click="toggleSort('status')">
                    <span class="flex items-center gap-1">Status <UIcon :name="getSortIcon('status')" class="w-3 h-3" /></span>
                  </th>
                  <th class="text-left p-2 font-medium text-muted w-20">
                    Type
                  </th>
                  <th class="text-right p-2 font-medium text-muted cursor-pointer hover:text-highlighted w-20" @click="toggleSort('size')">
                    <span class="flex items-center justify-end gap-1">Size <UIcon :name="getSortIcon('size')" class="w-3 h-3" /></span>
                  </th>
                  <th class="text-right p-2 font-medium text-muted cursor-pointer hover:text-highlighted w-20" @click="toggleSort('time')">
                    <span class="flex items-center justify-end gap-1">Time <UIcon :name="getSortIcon('time')" class="w-3 h-3" /></span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <template v-for="(entry, idx) in sortedEntries" :key="idx">
                  <tr
                    class="border-t border-default/50 hover:bg-muted/50 cursor-pointer"
                    @click="expandedEntry = expandedEntry === idx ? null : idx"
                  >
                    <td class="p-2 font-mono truncate max-w-[300px]" :title="entry.url">
                      <div class="flex items-center gap-1">
                        <UIcon
                          :name="expandedEntry === idx ? 'i-carbon-chevron-down' : 'i-carbon-chevron-right'"
                          class="w-3 h-3 shrink-0 text-dimmed"
                        />
                        <span class="truncate">{{ truncateUrl(entry.url, 50) }}</span>
                      </div>
                    </td>
                    <td class="p-2">
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-mono" :class="[getStatusBadgeClass(entry.status)]">
                        {{ entry.status }}
                      </span>
                    </td>
                    <td class="p-2">
                      <span class="px-1.5 py-0.5 rounded bg-muted text-[10px] font-medium text-muted">
                        {{ entry.type }}
                      </span>
                    </td>
                    <td class="p-2 text-right font-mono text-muted">
                      {{ formatBytes(entry.transferSize) }}
                    </td>
                    <td class="p-2 text-right font-mono text-muted">
                      {{ formatMs(entry.time) }}
                    </td>
                  </tr>

                  <!-- Expanded details -->
                  <tr v-if="expandedEntry === idx" class="bg-muted/40">
                    <td colspan="5" class="p-3">
                      <div class="space-y-3">
                        <!-- Full URL -->
                        <div>
                          <p class="text-[10px] font-medium text-muted mb-1">
                            Full URL
                          </p>
                          <p class="text-xs font-mono text-default break-all">
                            {{ entry.url }}
                          </p>
                        </div>

                        <!-- Timing breakdown -->
                        <div>
                          <p class="text-[10px] font-medium text-muted mb-1">
                            Timing
                          </p>
                          <div class="flex flex-wrap gap-2">
                            <span
                              v-for="(val, phase) in entry.timings"
                              :key="phase"
                              class="px-2 py-0.5 rounded text-[10px] font-mono"
                              :class="val > 0 ? 'bg-muted text-default' : 'text-dimmed'"
                            >
                              {{ phase }}: {{ formatMs(val) }}
                            </span>
                          </div>
                        </div>

                        <!-- Info row -->
                        <div class="flex flex-wrap gap-4 text-[10px] text-muted">
                          <span>Method: <strong class="text-default">{{ entry.method }}</strong></span>
                          <span>Protocol: <strong class="text-default">{{ entry.protocol }}</strong></span>
                          <span>Domain: <strong class="text-default">{{ entry.domain }}</strong></span>
                          <span v-if="entry.fromCache" class="text-green-600 dark:text-green-400">From Cache</span>
                          <span>Uncompressed: <strong class="text-default">{{ formatBytes(entry.size) }}</strong></span>
                        </div>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Domain Breakdown -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-data-base" class="w-4 h-4 text-sky-500" />
            Domain Breakdown
          </h2>
          <div class="space-y-2">
            <div
              v-for="domain in report.domainBreakdown.slice(0, 10)"
              :key="domain.domain"
              class="flex items-center gap-3 p-2 rounded-lg bg-muted/60"
            >
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-highlighted truncate">
                  {{ domain.domain }}
                </p>
                <div class="flex items-center gap-2 mt-1">
                  <div class="flex-1 h-1.5 rounded-full bg-accented overflow-hidden">
                    <div
                      class="h-full rounded-full bg-sky-500"
                      :style="{ width: `${report.domainBreakdown[0] ? (domain.size / report.domainBreakdown[0].size) * 100 : 0}%` }"
                    />
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-bold text-highlighted">
                  {{ formatBytes(domain.size) }}
                </p>
                <p class="text-[10px] text-muted">
                  {{ domain.count }} reqs
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Protocol Breakdown -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-connection-signal" class="w-4 h-4 text-sky-500" />
            Protocol Distribution
          </h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div
              v-for="proto in report.protocolBreakdown"
              :key="proto.protocol"
              class="p-3 rounded-lg bg-muted/60 border border-default text-center"
            >
              <p class="text-sm font-bold text-highlighted uppercase">
                {{ proto.protocol }}
              </p>
              <p class="text-lg font-bold text-sky-700 dark:text-sky-400">
                {{ proto.count }}
              </p>
              <p class="text-[10px] text-muted">
                {{ ((proto.count / report.totalRequests) * 100).toFixed(0) }}% of requests
              </p>
            </div>
          </div>
        </div>

        <!-- Related Tools CTA -->
        <div class="p-4 rounded-xl bg-default border border-default">
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="text-center sm:text-left">
              <p class="text-sm font-medium text-highlighted">
                Want to analyze performance further?
              </p>
              <p class="text-xs text-muted">
                Use our Lighthouse tools for deeper performance insights
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm">
                PageSpeed Insights
              </UButton>
              <UButton to="/tools/lighthouse-report-viewer" variant="outline" size="sm">
                Lighthouse Viewer
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <!-- Feedback -->
        <ToolFeedback tool-id="har-viewer" :ready="!!report" :context="{ hasReport: !!report }" />

        <!-- HAR debugging guide -->
        <section class="mt-14 max-w-5xl mx-auto">
          <h2 class="text-xl font-semibold text-highlighted mb-4">
            What to check in a HAR waterfall
          </h2>
          <div class="grid md:grid-cols-3 gap-4">
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                1. Keep traces local
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                HAR exports capture session cookies, authorization headers, and form <code class="font-mono text-xs text-default">postData</code>. This viewer parses the file locally in your browser with zero uploads, making it a private replacement for hosted tools like Google HAR Analyzer.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                2. Read timing phases
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Long <strong>Blocked</strong> bars mean requests waited in the browser queue. Long <strong>DNS</strong>, <strong>Connect</strong>, or <strong>SSL</strong> bars flag cold connections. Long <strong>TTFB</strong> bars point to slow origin work or cache misses, and long <strong>Receive</strong> bars indicate heavy downloads.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                3. Spot payloads and errors
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Sort requests by <strong>Size</strong> to isolate oversized scripts or images, then sort by <strong>Status</strong> to catch <code class="font-mono text-xs text-default">3xx</code> redirect chains and <code class="font-mono text-xs text-default">4xx</code>/<code class="font-mono text-xs text-default">5xx</code> failures. Check <strong>Cache Hit Rate</strong> and <strong>Domain Breakdown</strong> for uncached third-party requests.
              </p>
            </div>
          </div>
        </section>

        <!-- FAQ -->
        <ToolFaq :faqs="faqs" color="sky" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <p class="text-sm text-muted mb-4">
            Explore more performance tools
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/lighthouse-report-viewer" variant="outline" size="sm" icon="i-carbon-document-view">
              Lighthouse Viewer
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              PageSpeed Insights
            </UButton>
            <UButton to="/tools/cwv-checker" variant="outline" size="sm" icon="i-carbon-checkmark-outline">
              Core Web Vitals Checker
            </UButton>
          </div>
        </div>
      </div>
    </section>

    <!-- Paste Modal -->
    <UModal v-model:open="showPasteModal">
      <template #content>
        <div class="p-6">
          <h3 class="text-lg font-semibold mb-4">
            Paste HAR JSON
          </h3>
          <textarea
            v-model="pasteText"
            placeholder="Paste your HAR JSON here..."
            rows="10"
            spellcheck="false"
            class="w-full rounded-lg border border-default bg-default px-3 py-2 font-mono text-xs text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y"
          />
          <div class="flex justify-end gap-2 mt-4">
            <UButton variant="ghost" @click="showPasteModal = false">
              Cancel
            </UButton>
            <UButton @click="handlePaste">
              Load HAR
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
