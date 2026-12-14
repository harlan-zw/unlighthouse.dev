<script setup lang="ts">
import type { ParsedHarEntry } from '../../utils/har'
import { useClipboard } from '@vueuse/core'
import { serializeCsv } from '../../utils/csv'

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
    answer: 'Yes. Everything runs locally in your browser and no file is uploaded to a server. However, OWASP warns that HAR files capture full request payloads, including plaintext passwords in postData and active Cookie tokens. Use Export sanitized HAR before sharing a trace publicly.',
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
  description: 'Inspect HAR files in your browser with zero uploads. View network waterfalls, request timing phases, headers, domain totals, and HTTP protocols.',
  faqs,
})

const { report, error, loading, loadFromText, clear: clearHar } = useToolHarReport()
const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const { trackUse } = useToolTracking('har-viewer')
watch(report, (r) => {
  if (r)
    trackUse()
})

const rawHarText = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const pasteText = ref('')
const showPasteModal = ref(false)
const sortKey = ref<'time' | 'size' | 'status' | 'url'>('time')
const sortAsc = ref(false)
const expandedEntryKey = ref<string | null>(null)
const expandedWaterfallKey = ref<string | null>(null)
const copiedCurlKey = ref<string | null>(null)

// Filters
type ResourceFilter = 'all' | 'document' | 'script' | 'stylesheet' | 'image' | 'font' | 'fetch'
type StatusFilter = 'all' | '2xx' | '3xx' | 'errors'

const searchQuery = ref('')
const resourceFilter = ref<ResourceFilter>('all')
const statusFilter = ref<StatusFilter>('all')
const slowOnly = ref(false)

const resourceFilterOptions: Array<{ value: ResourceFilter, label: string }> = [
  { value: 'all', label: 'All types' },
  { value: 'document', label: 'Document' },
  { value: 'script', label: 'Script' },
  { value: 'stylesheet', label: 'Stylesheet' },
  { value: 'image', label: 'Image' },
  { value: 'font', label: 'Font' },
  { value: 'fetch', label: 'Fetch/XHR' },
]

const statusFilterOptions: Array<{ value: StatusFilter, label: string }> = [
  { value: 'all', label: 'All status' },
  { value: '2xx', label: '2xx' },
  { value: '3xx', label: '3xx' },
  { value: 'errors', label: '4xx/5xx' },
]

function resetFilters() {
  searchQuery.value = ''
  resourceFilter.value = 'all'
  statusFilter.value = 'all'
  slowOnly.value = false
}

const hasActiveFilters = computed(() =>
  Boolean(searchQuery.value.trim())
  || resourceFilter.value !== 'all'
  || statusFilter.value !== 'all'
  || slowOnly.value,
)

function clear() {
  clearHar()
  rawHarText.value = null
  expandedEntryKey.value = null
  expandedWaterfallKey.value = null
  resetFilters()
}

async function ingestFile(file: File) {
  loading.value = true
  error.value = null
  try {
    const text = await file.text()
    rawHarText.value = text
    loadFromText(text)
  }
  catch {
    error.value = 'Failed to read HAR file.'
    loading.value = false
  }
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file)
    void ingestFile(file)
}

function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file)
    void ingestFile(file)
  target.value = ''
}

function handlePaste() {
  if (pasteText.value.trim()) {
    rawHarText.value = pasteText.value
    loadFromText(pasteText.value)
    showPasteModal.value = false
    pasteText.value = ''
  }
}

function loadSample() {
  loading.value = true
  error.value = null
  $fetch('/har-sample.json')
    .then((data) => {
      const serialized = JSON.stringify(data)
      rawHarText.value = serialized
      loadFromText(serialized)
    })
    .catch(() => {
      error.value = 'Failed to load sample HAR file.'
      loading.value = false
    })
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
    if (url.length <= maxLen)
      return url
    return `${url.slice(0, maxLen - 3)}...`
  }
}

function getStatusBadgeClass(status: number): string {
  if (status >= 200 && status < 300)
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  if (status >= 300 && status < 400)
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
  if (status >= 400 && status < 500)
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
  if (status >= 500)
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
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

const timingLabels: Record<string, string> = {
  blocked: 'Blocked',
  dns: 'DNS',
  connect: 'Connect',
  ssl: 'SSL',
  send: 'Send',
  wait: 'TTFB',
  receive: 'Receive',
}

const resourceColors: Record<string, string> = {
  script: 'bg-amber-500',
  font: 'bg-rose-500',
  stylesheet: 'bg-sky-500',
  document: 'bg-emerald-500',
  image: 'bg-rose-400',
  other: 'bg-zinc-400',
  media: 'bg-sky-400',
  fetch: 'bg-amber-400',
  xhr: 'bg-amber-400',
}

const statusGroups = computed(() => {
  const breakdown = report.value?.statusBreakdown ?? []
  let s2xx = 0
  let s3xx = 0
  let s4xx = 0
  let s5xx = 0
  for (const item of breakdown) {
    if (item.status >= 200 && item.status < 300)
      s2xx += item.count
    else if (item.status >= 300 && item.status < 400)
      s3xx += item.count
    else if (item.status >= 400 && item.status < 500)
      s4xx += item.count
    else if (item.status >= 500)
      s5xx += item.count
  }
  return [
    {
      key: '2xx' as const,
      label: '2xx OK',
      count: s2xx,
      filter: '2xx' as StatusFilter,
      classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    {
      key: '3xx' as const,
      label: '3xx Redirect',
      count: s3xx,
      filter: '3xx' as StatusFilter,
      classes: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    },
    {
      key: '4xx' as const,
      label: '4xx Client',
      count: s4xx,
      filter: 'errors' as StatusFilter,
      classes: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    {
      key: '5xx' as const,
      label: '5xx Server',
      count: s5xx,
      filter: 'errors' as StatusFilter,
      classes: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    },
  ]
})

const timingPhaseSummary = computed(() => {
  const phases = report.value?.timingPhases ?? []
  const sum = phases.reduce((acc, item) => acc + item.total, 0)
  return phases
    .filter(item => item.total > 0)
    .map(item => ({
      phase: item.phase,
      label: timingLabels[item.phase] || item.phase,
      total: item.total,
      percent: sum > 0
        ? (item.total / sum) * 100
        : 0,
      color: timingColors[item.phase] || 'bg-zinc-400',
    }))
})

interface IndexedHarEntry {
  key: string
  entry: ParsedHarEntry
}

function matchesResourceFilter(entry: ParsedHarEntry, filter: ResourceFilter): boolean {
  if (filter === 'all')
    return true
  if (filter === 'fetch') {
    if (entry.type === 'fetch' || entry.type === 'xhr')
      return true
    const ct = entry.headers.response['content-type']?.toLowerCase() || ''
    return ct.includes('application/json') || ct.includes('application/xml')
  }
  return entry.type === filter
}

function matchesStatusFilter(entry: ParsedHarEntry, filter: StatusFilter): boolean {
  if (filter === 'all')
    return true
  if (filter === '2xx')
    return entry.status >= 200 && entry.status < 300
  if (filter === '3xx')
    return entry.status >= 300 && entry.status < 400
  return entry.status >= 400
}

const filteredEntries = computed<IndexedHarEntry[]>(() => {
  if (!report.value)
    return []
  const needle = searchQuery.value.trim().toLowerCase()
  const out: IndexedHarEntry[] = []

  report.value.entries.forEach((entry, index) => {
    if (needle && !entry.url.toLowerCase().includes(needle) && !entry.domain.toLowerCase().includes(needle))
      return
    if (!matchesResourceFilter(entry, resourceFilter.value))
      return
    if (!matchesStatusFilter(entry, statusFilter.value))
      return
    if (slowOnly.value && entry.time <= 500)
      return
    out.push({ key: `${index}-${entry.url}`, entry })
  })

  return out
})

const sortedEntries = computed(() => {
  const entries = [...filteredEntries.value]
  const key = sortKey.value
  const asc = sortAsc.value

  entries.sort((a, b) => {
    let cmp = 0
    if (key === 'time')
      cmp = a.entry.time - b.entry.time
    else if (key === 'size')
      cmp = a.entry.transferSize - b.entry.transferSize
    else if (key === 'status')
      cmp = a.entry.status - b.entry.status
    else if (key === 'url')
      cmp = a.entry.url.localeCompare(b.entry.url)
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
  return sortAsc.value
    ? 'i-carbon-chevron-up'
    : 'i-carbon-chevron-down'
}

// Waterfall: show top 100 filtered entries by start time
const waterfallEntries = computed(() => {
  return [...filteredEntries.value]
    .sort((a, b) => a.entry.startedDateTime - b.entry.startedDateTime)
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
      color: timingColors[phase] || 'bg-zinc-400',
    }))
}

function quoteShellArg(value: string): string {
  return `'${value.replace(/'/g, '\'\\\'\'')}'`
}

function buildCurlCommand(entry: ParsedHarEntry): string {
  const parts: string[] = ['curl']
  const method = (entry.method || 'GET').toUpperCase()
  if (method !== 'GET')
    parts.push('-X', quoteShellArg(method))
  parts.push('--globoff', quoteShellArg(entry.url))

  const skippedHeaders = new Set(['content-length', 'host'])
  for (const [name, value] of Object.entries(entry.headers.request)) {
    const lower = name.toLowerCase()
    if (lower.startsWith(':') || skippedHeaders.has(lower))
      continue
    parts.push('-H', quoteShellArg(`${name}: ${value}`))
  }
  return parts.join(' \\\n  ')
}

async function copyAsCurl(key: string, entry: ParsedHarEntry) {
  try {
    await copyToClipboard(buildCurlCommand(entry))
    copiedCurlKey.value = key
    setTimeout(() => {
      if (copiedCurlKey.value === key)
        copiedCurlKey.value = null
    }, 2000)
  }
  catch (err) {
    console.warn('[har-viewer] Failed to copy cURL command', err)
    toast.add({
      title: 'Could not copy cURL',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

const SENSITIVE_HEADER_NAMES = new Set([
  'cookie',
  'set-cookie',
  'authorization',
  'proxy-authorization',
  'proxy-authenticate',
  'www-authenticate',
  'x-api-key',
  'api-key',
  'apikey',
  'x-auth-token',
  'x-access-token',
  'x-csrf-token',
  'x-xsrf-token',
  'csrf-token',
  'xsrf-token',
  'x-session-token',
  'x-session-id',
  'x-amz-security-token',
  'x-goog-api-key',
])

const SENSITIVE_HEADER_RE = /(?:^|[-_])(?:auth|token|secret|api[-_]?key|csrf|xsrf|session|password|passwd|credential|signature|jwt|bearer)(?:$|[-_])/i
const SENSITIVE_QUERY_PARAM_RE = /^(?:(?:access|id|refresh|auth|csrf|xsrf|session)_?token|api[-_]?key|key|token|secret|password|passwd|auth|jwt|session(?:_?id)?|sig|signature|code|x-amz-(?:signature|credential|security-token))$/i

function isSensitiveHeader(name: string): boolean {
  const normalized = name.trim().toLowerCase()
  return SENSITIVE_HEADER_NAMES.has(normalized) || SENSITIVE_HEADER_RE.test(normalized)
}

function stripSensitiveHeaders(headers: unknown): unknown {
  if (!Array.isArray(headers))
    return headers
  return headers.filter((header) => {
    const name = typeof header?.name === 'string'
      ? header.name
      : ''
    return !isSensitiveHeader(name)
  })
}

function sanitizeQueryStringEntries(queryString: unknown): unknown {
  if (!Array.isArray(queryString))
    return queryString
  return queryString.map((param) => {
    if (!param || typeof param !== 'object')
      return param
    const name = typeof (param as { name?: unknown }).name === 'string'
      ? (param as { name: string }).name
      : ''
    if (!SENSITIVE_QUERY_PARAM_RE.test(name.trim()))
      return param
    return { ...param, value: 'REDACTED' }
  })
}

function sanitizeUrlSecrets(rawUrl: unknown): unknown {
  if (typeof rawUrl !== 'string' || !rawUrl.includes('?'))
    return rawUrl
  try {
    const parsed = new URL(rawUrl)
    let changed = false
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (SENSITIVE_QUERY_PARAM_RE.test(key.trim())) {
        parsed.searchParams.set(key, 'REDACTED')
        changed = true
      }
    }
    return changed
      ? parsed.toString()
      : rawUrl
  }
  catch {
    return rawUrl
  }
}

function exportSanitizedHar() {
  if (!import.meta.client || !report.value)
    return

  let sanitizedPayload: unknown
  if (rawHarText.value) {
    try {
      const cloned = JSON.parse(rawHarText.value) as { log?: { entries?: Array<Record<string, any>> } }
      if (cloned?.log && Array.isArray(cloned.log.entries)) {
        for (const entry of cloned.log.entries) {
          if (entry?.request && typeof entry.request === 'object') {
            entry.request.url = sanitizeUrlSecrets(entry.request.url)
            entry.request.headers = stripSensitiveHeaders(entry.request.headers)
            if (Array.isArray(entry.request.queryString))
              entry.request.queryString = sanitizeQueryStringEntries(entry.request.queryString)
            if (Array.isArray(entry.request.cookies))
              entry.request.cookies = []
            delete entry.request.postData
          }
          if (entry?.response && typeof entry.response === 'object') {
            entry.response.headers = stripSensitiveHeaders(entry.response.headers)
            if (typeof entry.response.redirectURL === 'string')
              entry.response.redirectURL = sanitizeUrlSecrets(entry.response.redirectURL)
            if (Array.isArray(entry.response.cookies))
              entry.response.cookies = []
            if (entry.response.content && typeof entry.response.content === 'object') {
              delete entry.response.content.text
              delete entry.response.content.encoding
            }
          }
        }
      }
      sanitizedPayload = cloned
    }
    catch {
      toast.add({
        title: 'Could not sanitize raw HAR',
        description: 'Falling back to sanitized summary export.',
        color: 'warning',
      })
      sanitizedPayload = null
    }
  }

  if (!sanitizedPayload) {
    sanitizedPayload = {
      log: {
        version: report.value.version,
        entries: report.value.entries.map(entry => ({
          time: entry.time,
          timings: entry.timings,
          request: {
            method: entry.method,
            url: sanitizeUrlSecrets(entry.url),
            headers: Object.entries(entry.headers.request)
              .filter(([name]) => !isSensitiveHeader(name))
              .map(([name, value]) => ({ name, value })),
            cookies: [],
          },
          response: {
            status: entry.status,
            headers: Object.entries(entry.headers.response)
              .filter(([name]) => !isSensitiveHeader(name))
              .map(([name, value]) => ({ name, value })),
            cookies: [],
            bodySize: entry.transferSize,
            content: { size: entry.size },
          },
        })),
      },
    }
  }

  const blob = new Blob([
    JSON.stringify(sanitizedPayload, null, 2),
  ], { type: 'application/json;charset=utf-8' })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = 'sanitized-trace.har'
  link.click()
  URL.revokeObjectURL(objectUrl)
}

const harCsv = computed(() => {
  if (!report.value)
    return ''
  const headers = [
    'URL',
    'Method',
    'Status',
    'Type',
    'Domain',
    'Protocol',
    'Transfer Size (bytes)',
    'Uncompressed Size (bytes)',
    'Time (ms)',
    'TTFB (ms)',
    'From Cache',
  ]
  const rows = filteredEntries.value.map(({ entry }) => [
    entry.url,
    entry.method,
    String(entry.status),
    entry.type,
    entry.domain,
    entry.protocol,
    String(entry.transferSize),
    String(entry.size),
    String(Math.round(entry.time)),
    String(Math.round(entry.timings.wait)),
    entry.fromCache
      ? 'yes'
      : 'no',
  ])
  return serializeCsv(headers, rows)
})

const primarySite = computed(() => {
  const firstEntry = report.value?.entries[0]
  if (firstEntry?.url) {
    try {
      return new URL(firstEntry.url).origin
    }
    catch {
      // Ignore malformed entry URL and fall back to domain
    }
  }
  if (firstEntry?.domain)
    return `https://${firstEntry.domain}`
  return undefined
})

function headerEntries(record: Record<string, string>): Array<[string, string]> {
  return Object.entries(record).sort(([a], [b]) => a.localeCompare(b))
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero title="HAR File" accent="Viewer" description="Inspect HTTP Archive (HAR) waterfalls, request timings, headers, resource weights, and protocol breakdowns locally in your browser. Files never leave your device." color="sky" />

    <ToolCard icon="i-carbon-search" title="HAR File Analyzer" color="sky" max-width="max-w-5xl">
      <div v-if="report" class="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-default">
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full font-mono">
            HAR {{ report.version }}
          </span>
          <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full font-mono tabular-nums">
            {{ report.totalRequests }} requests
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <ToolActionBar
            :csv-content="harCsv"
            csv-filename="har-requests.csv"
            :json-data="report"
            json-filename="har-summary.json"
          >
            <UButton
              type="button"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-carbon-security"
              class="cursor-pointer min-h-11 sm:min-h-8"
              @click="exportSanitizedHar"
            >
              Export sanitized HAR
            </UButton>
          </ToolActionBar>
          <UButton variant="ghost" color="neutral" size="xs" class="min-h-11 sm:min-h-8" @click="clear">
            <UIcon name="i-carbon-close" class="w-4 h-4" />
            <span class="hidden sm:inline">Clear</span>
          </UButton>
        </div>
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
              <UButton variant="soft" size="sm" color="primary" class="min-h-11 sm:min-h-8" @click.stop="showPasteModal = true">
                <UIcon name="i-carbon-copy" class="w-4 h-4 mr-1" />
                Paste JSON
              </UButton>
              <UButton variant="soft" size="sm" color="neutral" class="min-h-11 sm:min-h-8" @click.stop="loadSample">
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
            <li>Open Chrome DevTools (F12) and select the Network tab</li>
            <li>Reload the page to capture all requests</li>
            <li>Right-click the request list and choose "Save all as HAR with content"</li>
          </ol>
        </div>
      </div>

      <ToolLoadingPill v-if="loading" message="Parsing HAR file..." color="sky" />

      <ToolError :error="error" />

      <!-- Results -->
      <div v-if="report" class="p-4 sm:p-6 space-y-6">
        <!-- Page Info -->
        <div v-if="report.pages.length" class="p-3 rounded-lg bg-muted/60">
          <div class="flex items-center gap-2 min-w-0">
            <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" />
            <span class="text-sm text-default truncate">{{ report.pages[0]?.title }}</span>
          </div>
        </div>

        <!-- Summary Stats -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ report.totalRequests }}
            </p>
            <p class="text-xs text-muted">
              Requests
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ formatBytes(report.totalTransferSize || 0) }}
            </p>
            <p class="text-xs text-muted">
              Transfer Size
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ formatMs(report.totalTime || 0) }}
            </p>
            <p class="text-xs text-muted">
              Total Time
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ report.domainBreakdown.length }}
            </p>
            <p class="text-xs text-muted">
              Domains
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ (report.cacheStats.hitRate * 100).toFixed(0) }}%
            </p>
            <p class="text-xs text-muted">
              Cache Hit Rate
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ formatBytes(report.totalSize) }}
            </p>
            <p class="text-xs text-muted">
              Uncompressed
            </p>
          </div>
        </div>

        <!-- Status Breakdown & Timing Phases -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <!-- Status Code Summary Pills -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
                <UIcon name="i-carbon-http" class="w-4 h-4 text-sky-500" />
                Status Breakdown
              </h2>
              <span class="text-[11px] text-muted">Click a group to filter</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                v-for="group in statusGroups"
                :key="group.key"
                type="button"
                class="rounded-lg border px-2.5 py-2 text-left transition-opacity min-h-11"
                :class="[group.classes, group.count === 0 ? 'opacity-45' : 'hover:opacity-90 cursor-pointer']"
                :disabled="group.count === 0"
                @click="statusFilter = statusFilter === group.filter ? 'all' : group.filter"
              >
                <div class="font-mono text-base font-bold tabular-nums">
                  {{ group.count }}
                </div>
                <div class="text-[11px] font-medium">
                  {{ group.label }}
                </div>
              </button>
            </div>
            <div v-if="report.statusBreakdown.length" class="flex flex-wrap gap-1.5 pt-1">
              <span
                v-for="item in report.statusBreakdown"
                :key="item.status"
                class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-mono tabular-nums"
                :class="getStatusBadgeClass(item.status)"
              >
                <strong>{{ item.status }}</strong>
                <span class="opacity-75">x{{ item.count }}</span>
              </span>
            </div>
          </div>

          <!-- Timing Phase Breakdown -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
              <UIcon name="i-carbon-time" class="w-4 h-4 text-sky-500" />
              Aggregate Timing Phases
            </h2>
            <div v-if="timingPhaseSummary.length" class="space-y-3">
              <div class="h-3.5 rounded-full overflow-hidden flex bg-muted">
                <div
                  v-for="item in timingPhaseSummary"
                  :key="item.phase"
                  :class="item.color"
                  :style="{ width: `${item.percent}%` }"
                  class="h-full"
                  :title="`${item.label}: ${formatMs(item.total)} (${item.percent.toFixed(1)}%)`"
                />
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div
                  v-for="item in timingPhaseSummary"
                  :key="item.phase"
                  class="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs"
                >
                  <span class="flex items-center gap-1.5 text-muted">
                    <span class="size-2.5 rounded-sm shrink-0" :class="item.color" />
                    <span>{{ item.label }}</span>
                  </span>
                  <span class="font-mono text-highlighted tabular-nums">
                    {{ formatMs(item.total) }}
                  </span>
                </div>
              </div>
            </div>
            <p v-else class="text-xs text-muted">
              No granular timing phase durations were recorded in this HAR file.
            </p>
          </div>
        </div>

        <!-- Search & Filter Bar -->
        <div class="rounded-xl border border-default bg-muted/40 p-3.5 space-y-3">
          <div class="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <UInput
              v-model="searchQuery"
              placeholder="Filter by domain or URL substring..."
              icon="i-carbon-search"
              size="sm"
              class="flex-1"
            />
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                :aria-pressed="slowOnly"
                class="min-h-11 sm:min-h-8 px-3 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                :class="slowOnly
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'border-default bg-default text-muted hover:text-highlighted'"
                @click="slowOnly = !slowOnly"
              >
                Slow (&gt;500ms)
              </button>
              <UButton
                v-if="hasActiveFilters"
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                class="min-h-11 sm:min-h-8"
                @click="resetFilters"
              >
                Reset
              </UButton>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by resource type">
              <button
                v-for="opt in resourceFilterOptions"
                :key="opt.value"
                type="button"
                :aria-pressed="resourceFilter === opt.value"
                class="min-h-9 sm:min-h-7 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border"
                :class="resourceFilter === opt.value
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300'
                  : 'border-transparent bg-default/70 text-muted hover:text-highlighted'"
                @click="resourceFilter = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status code">
              <button
                v-for="opt in statusFilterOptions"
                :key="opt.value"
                type="button"
                :aria-pressed="statusFilter === opt.value"
                class="min-h-9 sm:min-h-7 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border"
                :class="statusFilter === opt.value
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300'
                  : 'border-transparent bg-default/70 text-muted hover:text-highlighted'"
                @click="statusFilter = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="text-xs text-muted font-mono tabular-nums">
            Showing {{ filteredEntries.length }} of {{ report.totalRequests }} requests
          </div>
        </div>

        <!-- Waterfall Chart -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-menu" class="w-4 h-4 text-sky-500" />
            Network Waterfall
            <span class="text-xs font-normal text-muted">(showing {{ waterfallEntries.length }} requests, click a row for headers)</span>
          </h2>

          <!-- Timing legend -->
          <div class="flex flex-wrap gap-3 mb-3">
            <div v-for="(color, phase) in timingColors" :key="phase" class="flex items-center gap-1">
              <div class="w-3 h-2 rounded-sm" :class="[color]" />
              <span class="text-[10px] text-muted">{{ timingLabels[phase] || phase }}</span>
            </div>
          </div>

          <div class="overflow-x-auto rounded-lg border border-default">
            <div v-if="waterfallEntries.length" class="min-w-[700px]">
              <div
                v-for="item in waterfallEntries"
                :key="item.key"
                class="border-b border-default/50 last:border-b-0"
              >
                <button
                  type="button"
                  :aria-expanded="expandedWaterfallKey === item.key"
                  class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted/50 text-xs text-left cursor-pointer"
                  @click="expandedWaterfallKey = expandedWaterfallKey === item.key ? null : item.key"
                >
                  <!-- URL + status -->
                  <div class="w-[290px] shrink-0 flex items-center gap-1.5 min-w-0">
                    <UIcon
                      :name="expandedWaterfallKey === item.key ? 'i-carbon-chevron-down' : 'i-carbon-chevron-right'"
                      class="w-3 h-3 shrink-0 text-dimmed"
                    />
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 tabular-nums" :class="[getStatusBadgeClass(item.entry.status)]">
                      {{ item.entry.status }}
                    </span>
                    <span class="truncate text-default font-mono" :title="item.entry.url">
                      {{ truncateUrl(item.entry.url, 38) }}
                    </span>
                  </div>

                  <!-- Timing bar -->
                  <div class="flex-1 h-5 relative bg-muted rounded-sm overflow-hidden">
                    <div
                      class="absolute top-0 h-full flex rounded-sm overflow-hidden"
                      :style="getTimingBarStyle(item.entry)"
                    >
                      <div
                        v-for="phase in getTimingPhaseWidths(item.entry)"
                        :key="phase.phase"
                        :class="phase.color"
                        :style="{ width: phase.width }"
                        class="h-full"
                      />
                    </div>
                  </div>

                  <!-- Time -->
                  <div class="w-[64px] shrink-0 text-right text-muted font-mono tabular-nums">
                    {{ formatMs(item.entry.time) }}
                  </div>
                </button>

                <!-- Waterfall expanded headers & cURL -->
                <div v-if="expandedWaterfallKey === item.key" class="bg-muted/40 px-4 py-3 border-t border-default/50 space-y-3">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <p class="text-xs font-mono text-default break-all flex-1">
                      {{ item.entry.method }} {{ item.entry.url }}
                    </p>
                    <UButton
                      type="button"
                      size="xs"
                      variant="outline"
                      color="neutral"
                      :icon="copiedCurlKey === `wf-${item.key}` ? 'i-carbon-checkmark' : 'i-carbon-terminal'"
                      class="shrink-0 min-h-9 sm:min-h-7 cursor-pointer"
                      @click="copyAsCurl(`wf-${item.key}`, item.entry)"
                    >
                      {{ copiedCurlKey === `wf-${item.key}` ? 'cURL copied' : 'Copy as cURL' }}
                    </UButton>
                  </div>

                  <div class="flex flex-wrap gap-2">
                    <span
                      v-for="(val, phase) in item.entry.timings"
                      :key="phase"
                      class="px-2 py-0.5 rounded text-[10px] font-mono tabular-nums"
                      :class="val > 0 ? 'bg-default border border-default text-default' : 'text-dimmed'"
                    >
                      {{ timingLabels[phase] || phase }}: {{ formatMs(val) }}
                    </span>
                  </div>

                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div class="rounded-lg border border-default bg-default p-2.5 space-y-1.5">
                      <div class="text-[11px] font-semibold text-highlighted">
                        Request Headers ({{ headerEntries(item.entry.headers.request).length }})
                      </div>
                      <dl v-if="headerEntries(item.entry.headers.request).length" class="space-y-1 max-h-44 overflow-y-auto font-mono text-[11px]">
                        <div v-for="[name, value] in headerEntries(item.entry.headers.request)" :key="name" class="break-all">
                          <span class="text-muted">{{ name }}:</span> <span class="text-default">{{ value }}</span>
                        </div>
                      </dl>
                      <p v-else class="text-[11px] text-muted">
                        No request headers recorded.
                      </p>
                    </div>
                    <div class="rounded-lg border border-default bg-default p-2.5 space-y-1.5">
                      <div class="text-[11px] font-semibold text-highlighted">
                        Response Headers ({{ headerEntries(item.entry.headers.response).length }})
                      </div>
                      <dl v-if="headerEntries(item.entry.headers.response).length" class="space-y-1 max-h-44 overflow-y-auto font-mono text-[11px]">
                        <div v-for="[name, value] in headerEntries(item.entry.headers.response)" :key="name" class="break-all">
                          <span class="text-muted">{{ name }}:</span> <span class="text-default">{{ value }}</span>
                        </div>
                      </dl>
                      <p v-else class="text-[11px] text-muted">
                        No response headers recorded.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="p-6 text-center text-xs text-muted">
              No requests match the active filters.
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
          <div class="h-4 rounded-full overflow-hidden flex mb-4 bg-muted">
            <div
              v-for="res in report.resourceBreakdown"
              :key="res.type"
              :class="resourceColors[res.type] || 'bg-zinc-400'"
              :style="{ width: `${report.totalTransferSize > 0 ? (res.size / report.totalTransferSize) * 100 : 0}%` }"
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
                <div class="w-2.5 h-2.5 rounded-full" :class="[resourceColors[res.type] || 'bg-zinc-400']" />
                <span class="text-xs font-medium text-highlighted">{{ res.label }}</span>
              </div>
              <p class="text-sm font-bold text-highlighted tabular-nums">
                {{ formatBytes(res.size) }}
              </p>
              <p class="text-[10px] text-muted tabular-nums">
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
            <span class="text-xs font-normal text-muted">({{ sortedEntries.length }})</span>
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
                <template v-for="item in sortedEntries" :key="item.key">
                  <tr
                    class="border-t border-default/50 hover:bg-muted/50 cursor-pointer"
                    @click="expandedEntryKey = expandedEntryKey === item.key ? null : item.key"
                  >
                    <td class="p-2 font-mono truncate max-w-[300px]" :title="item.entry.url">
                      <div class="flex items-center gap-1">
                        <UIcon
                          :name="expandedEntryKey === item.key ? 'i-carbon-chevron-down' : 'i-carbon-chevron-right'"
                          class="w-3 h-3 shrink-0 text-dimmed"
                        />
                        <span class="truncate">{{ truncateUrl(item.entry.url, 50) }}</span>
                      </div>
                    </td>
                    <td class="p-2">
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums" :class="[getStatusBadgeClass(item.entry.status)]">
                        {{ item.entry.status }}
                      </span>
                    </td>
                    <td class="p-2">
                      <span class="px-1.5 py-0.5 rounded bg-muted text-[10px] font-medium text-muted">
                        {{ item.entry.type }}
                      </span>
                    </td>
                    <td class="p-2 text-right font-mono text-muted tabular-nums">
                      {{ formatBytes(item.entry.transferSize) }}
                    </td>
                    <td class="p-2 text-right font-mono text-muted tabular-nums">
                      {{ formatMs(item.entry.time) }}
                    </td>
                  </tr>

                  <!-- Expanded details -->
                  <tr v-if="expandedEntryKey === item.key" class="bg-muted/40">
                    <td colspan="5" class="p-3">
                      <div class="space-y-3">
                        <!-- Full URL + Copy as cURL -->
                        <div class="flex flex-wrap items-start justify-between gap-2">
                          <div class="flex-1 min-w-0">
                            <p class="text-[10px] font-medium text-muted mb-1">
                              Full URL
                            </p>
                            <p class="text-xs font-mono text-default break-all">
                              {{ item.entry.url }}
                            </p>
                          </div>
                          <UButton
                            type="button"
                            size="xs"
                            variant="outline"
                            color="neutral"
                            :icon="copiedCurlKey === `tbl-${item.key}` ? 'i-carbon-checkmark' : 'i-carbon-terminal'"
                            class="shrink-0 min-h-9 sm:min-h-7 cursor-pointer"
                            @click.stop="copyAsCurl(`tbl-${item.key}`, item.entry)"
                          >
                            {{ copiedCurlKey === `tbl-${item.key}` ? 'cURL copied' : 'Copy as cURL' }}
                          </UButton>
                        </div>

                        <!-- Timing breakdown -->
                        <div>
                          <p class="text-[10px] font-medium text-muted mb-1">
                            Timing
                          </p>
                          <div class="flex flex-wrap gap-2">
                            <span
                              v-for="(val, phase) in item.entry.timings"
                              :key="phase"
                              class="px-2 py-0.5 rounded text-[10px] font-mono tabular-nums"
                              :class="val > 0 ? 'bg-muted text-default' : 'text-dimmed'"
                            >
                              {{ timingLabels[phase] || phase }}: {{ formatMs(val) }}
                            </span>
                          </div>
                        </div>

                        <!-- Info row -->
                        <div class="flex flex-wrap gap-4 text-[10px] text-muted">
                          <span>Method: <strong class="text-default">{{ item.entry.method }}</strong></span>
                          <span>Protocol: <strong class="text-default">{{ item.entry.protocol }}</strong></span>
                          <span>Domain: <strong class="text-default">{{ item.entry.domain }}</strong></span>
                          <span v-if="item.entry.fromCache" class="text-emerald-700 dark:text-emerald-400">From Cache</span>
                          <span>Uncompressed: <strong class="text-default">{{ formatBytes(item.entry.size) }}</strong></span>
                        </div>

                        <!-- Request & Response Headers -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          <div class="rounded-lg border border-default bg-default p-2.5 space-y-1.5">
                            <div class="text-[11px] font-semibold text-highlighted">
                              Request Headers ({{ headerEntries(item.entry.headers.request).length }})
                            </div>
                            <dl v-if="headerEntries(item.entry.headers.request).length" class="space-y-1 max-h-48 overflow-y-auto font-mono text-[11px]">
                              <div v-for="[name, value] in headerEntries(item.entry.headers.request)" :key="name" class="break-all">
                                <span class="text-muted">{{ name }}:</span> <span class="text-default">{{ value }}</span>
                              </div>
                            </dl>
                            <p v-else class="text-[11px] text-muted">
                              No request headers recorded.
                            </p>
                          </div>

                          <div class="rounded-lg border border-default bg-default p-2.5 space-y-1.5">
                            <div class="text-[11px] font-semibold text-highlighted">
                              Response Headers ({{ headerEntries(item.entry.headers.response).length }})
                            </div>
                            <dl v-if="headerEntries(item.entry.headers.response).length" class="space-y-1 max-h-48 overflow-y-auto font-mono text-[11px]">
                              <div v-for="[name, value] in headerEntries(item.entry.headers.response)" :key="name" class="break-all">
                                <span class="text-muted">{{ name }}:</span> <span class="text-default">{{ value }}</span>
                              </div>
                            </dl>
                            <p v-else class="text-[11px] text-muted">
                              No response headers recorded.
                            </p>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                </template>
                <tr v-if="sortedEntries.length === 0">
                  <td colspan="5" class="p-6 text-center text-muted">
                    No requests match the active filters.
                  </td>
                </tr>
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
                      :style="{ width: `${report.domainBreakdown[0] && report.domainBreakdown[0].size > 0 ? (domain.size / report.domainBreakdown[0].size) * 100 : 0}%` }"
                    />
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-bold text-highlighted tabular-nums">
                  {{ formatBytes(domain.size) }}
                </p>
                <p class="text-[10px] text-muted tabular-nums">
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
              <p class="text-lg font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                {{ proto.count }}
              </p>
              <p class="text-[10px] text-muted tabular-nums">
                {{ report.totalRequests > 0 ? ((proto.count / report.totalRequests) * 100).toFixed(0) : 0 }}% of requests
              </p>
            </div>
          </div>
        </div>

        <ToolCliCommand
          :site="primarySite"
          label="Scan every route with Unlighthouse"
          description="Run Lighthouse across your whole site to catch heavy assets, slow TTFB, and network bottlenecks automatically."
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <!-- Feedback -->
        <ToolFeedback
          tool-id="har-viewer"
          :ready="!!report"
          :has-error="Boolean(error)"
          :context="{ hasReport: !!report }"
        />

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
                HAR exports capture session cookies, authorization headers, and form <code class="font-mono text-xs text-default">postData</code>. This viewer parses the file locally in your browser with zero uploads and can export a sanitized HAR with secrets removed.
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
                Filter for slow requests or <code class="font-mono text-xs text-default">4xx</code>/<code class="font-mono text-xs text-default">5xx</code> errors, then expand any row to inspect response headers or copy a ready-to-run cURL command.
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
