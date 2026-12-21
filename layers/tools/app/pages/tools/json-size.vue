<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { minifyJson } from '../../utils/json-size'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-json',
    ariaLabel: 'JSON Size Calculator',
  },
})

const faqs = [
  {
    question: 'How is JSON size calculated?',
    answer: 'We measure the UTF-8 bytes before and after removing whitespace outside strings. Minification preserves number formats, escapes and duplicate keys.',
  },
  {
    question: 'How accurate are the gzip and brotli numbers?',
    answer: 'Gzip is measured directly in your browser using the native CompressionStream("gzip") API when supported, giving a real UTF-8 gzip byte count. Brotli is an estimate based on minified size divided by 5.1, since browsers do not expose a native Brotli compression stream.',
  },
  {
    question: 'Why should I optimize JSON size?',
    answer: 'Large JSON payloads hurt performance in two ways: network transfer time and mobile CPU parsing. On mobile devices, native JSON.parse is fast, but main-thread execution time for massive payloads can block the UI. REST API over-fetching often results in 30 to 50% of returned data being discarded by the client.',
  },
  {
    question: 'What does "duplicate key bytes" mean?',
    answer: 'When you have an array of objects with the same keys (like API responses), the key names are repeated for every object. Duplicate key bytes shows how much space is wasted on repeated key strings. This overhead shrinks dramatically with compression.',
  },
  {
    question: 'Is my JSON data uploaded anywhere?',
    answer: 'No. This tool runs entirely in your browser. Your JSON is never sent to any server. All parsing, compression, analysis, and minification happen client-side.',
  },
  {
    question: 'Why does my JSON fail to parse?',
    answer: 'Common issues include trailing commas (not valid JSON), single quotes instead of double quotes, unquoted keys, comments, or JavaScript expressions like undefined. The error banner shows the exact JSON.parse message with line and column coordinates.',
  },
  {
    question: 'How can I reduce my JSON payload size?',
    answer: 'Minify by removing whitespace. Strip null and empty fields. Use shorter key names for large arrays of objects. Enable gzip or brotli compression on your server. Consider binary formats like MessagePack or Protocol Buffers for very large payloads.',
  },
]

useToolSeo({
  title: 'JSON Size Calculator: Raw, Minified, Real Gzip, and Key Breakdown',
  description: 'Paste or drop JSON to measure raw, minified, real browser gzip, estimated brotli, nested path weight, and strip-null savings in your browser.',
  keywords: [
    'json size calculator',
    'json size',
    'calculate json size',
    'json size online',
    'json size analyzer',
    'json size tool',
    'json byte calculator',
    'json minifier size',
    'json gzip size',
    'json brotli size',
  ],
  faqs,
})

const { trackUse, resetUseTracking } = useToolTracking('json-size')
const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const inputText = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const showStrippedOutput = ref(false)
const copiedMinified = ref(false)

const charCount = computed(() => inputText.value.length)

interface KeyContribution {
  key: string
  size: number
  percent: number
}

interface PathContribution {
  path: string
  size: number
  percent: number
  occurrences: number
}

interface StripPreview {
  strippedText: string
  strippedSize: number
  savedBytes: number
  savedPercent: number
  removedFields: number
}

interface Analysis {
  rawSize: number
  minifiedSize: number
  minifiedText: string
  savings: number
  savingsPercent: number
  gzipEstimate: number
  brotliEstimate: number
  keyCount: number
  maxDepth: number
  uniqueKeys: number
  duplicateKeyBytes: number
  breakdownTitle: string
  breakdownItems: KeyContribution[]
  nestedPaths: PathContribution[]
  stripPreview: StripPreview
}

const textEncoder = new TextEncoder()

function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).byteLength
}

function offsetToLineCol(text: string, offset: number): { line: number, column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length))
  let line = 1
  let lastNewline = -1
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line++
      lastNewline = i
    }
  }
  return { line, column: clamped - lastNewline }
}

function formatJsonParseError(text: string, err: unknown): string {
  const rawMessage = err instanceof Error
    ? err.message
    : 'Invalid JSON syntax.'

  // Already has line & column (e.g., Firefox or newer V8)
  if (/line\s+\d+/i.test(rawMessage) && /column\s+\d+/i.test(rawMessage))
    return `JSON.parse error: ${rawMessage}`

  const posMatch = /position\s+(\d+)/i.exec(rawMessage)
  if (posMatch) {
    const pos = Number.parseInt(posMatch[1]!, 10)
    if (Number.isFinite(pos)) {
      const { line, column } = offsetToLineCol(text, pos)
      return `JSON.parse error: ${rawMessage} (line ${line}, column ${column})`
    }
  }

  return `JSON.parse error: ${rawMessage}`
}

function stripNullAndEmpty(value: unknown, stats: { removed: number }): unknown {
  if (value === null || value === '') {
    stats.removed++
    return undefined
  }
  if (Array.isArray(value)) {
    const cleaned: unknown[] = []
    for (const item of value) {
      const next = stripNullAndEmpty(item, stats)
      if (next !== undefined)
        cleaned.push(next)
    }
    if (cleaned.length === 0) {
      stats.removed++
      return undefined
    }
    return cleaned
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const next = stripNullAndEmpty(v, stats)
      if (next !== undefined)
        out[k] = next
    }
    if (Object.keys(out).length === 0) {
      stats.removed++
      return undefined
    }
    return out
  }
  return value
}

function computeArraySchemaBreakdown(arr: unknown[], prefix: string): { title: string, items: KeyContribution[] } {
  const fieldSizes = new Map<string, number>()
  let objectCount = 0

  for (const item of arr) {
    if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
      objectCount++
      for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
        const bytes = utf8ByteLength(JSON.stringify(k)) + 1 + utf8ByteLength(JSON.stringify(v))
        fieldSizes.set(k, (fieldSizes.get(k) || 0) + bytes)
      }
    }
  }

  if (objectCount > 0 && fieldSizes.size > 0) {
    const items: KeyContribution[] = Array.from(fieldSizes.entries()).map(([key, size]) => ({
      key: `${prefix}[].${key}`,
      size,
      percent: 0,
    }))
    const total = items.reduce((s, item) => s + item.size, 0)
    for (const item of items) {
      item.percent = total > 0
        ? (item.size / total) * 100
        : 0
    }
    items.sort((a, b) => b.size - a.size)
    return {
      title: `Size by Element Field (${prefix}[], ${arr.length.toLocaleString()} items)`,
      items: items.slice(0, 20),
    }
  }

  // Fallback for arrays of primitives or nested arrays
  const items: KeyContribution[] = arr.slice(0, 20).map((item, idx) => ({
    key: `${prefix}[${idx}]`,
    size: utf8ByteLength(JSON.stringify(item)),
    percent: 0,
  }))
  const total = items.reduce((s, item) => s + item.size, 0)
  for (const item of items) {
    item.percent = total > 0
      ? (item.size / total) * 100
      : 0
  }
  items.sort((a, b) => b.size - a.size)
  return {
    title: `Size by Array Item (${prefix}, ${arr.length.toLocaleString()} items)`,
    items,
  }
}

function computeObjectBreakdown(obj: Record<string, unknown>, prefix = ''): { title: string, items: KeyContribution[] } {
  const entries = Object.entries(obj)

  // Unwrap single-key wrapper objects (e.g. { data: [...] } or { payload: { ... } })
  if (entries.length === 1) {
    const [onlyKey, onlyVal] = entries[0]!
    const nextPrefix = prefix
      ? `${prefix}.${onlyKey}`
      : onlyKey
    if (Array.isArray(onlyVal))
      return computeArraySchemaBreakdown(onlyVal, nextPrefix)
    if (onlyVal !== null && typeof onlyVal === 'object')
      return computeObjectBreakdown(onlyVal as Record<string, unknown>, nextPrefix)
  }

  const items: KeyContribution[] = entries.map(([k, v]) => {
    const keyJson = JSON.stringify({ [k]: v })
    const size = Math.max(0, utf8ByteLength(keyJson) - 2)
    return {
      key: prefix
        ? `${prefix}.${k}`
        : k,
      size,
      percent: 0,
    }
  })
  const total = items.reduce((s, item) => s + item.size, 0)
  for (const item of items) {
    item.percent = total > 0
      ? (item.size / total) * 100
      : 0
  }
  items.sort((a, b) => b.size - a.size)
  return {
    title: prefix
      ? `Size by Key inside "${prefix}"`
      : 'Size by Top-Level Key',
    items: items.slice(0, 20),
  }
}

const parseState = computed<{ parsed: unknown, error: string | null }>(() => {
  const text = inputText.value
  if (!text.trim())
    return { parsed: undefined, error: null }

  try {
    return {
      parsed: JSON.parse(text),
      error: null,
    }
  }
  catch (err) {
    return {
      parsed: undefined,
      error: formatJsonParseError(text, err),
    }
  }
})

const parseError = computed(() => parseState.value.error)

watch(inputText, () => {
  showStrippedOutput.value = false
})

watch(parseState, (state) => {
  if (state.parsed !== undefined && !state.error)
    trackUse()
}, { immediate: true })

const analysis = computed<Analysis | null>(() => {
  const text = inputText.value
  if (!text || parseState.value.error !== null || parseState.value.parsed === undefined)
    return null

  const parsed = parseState.value.parsed
  const rawSize = utf8ByteLength(text)
  const minifiedText = minifyJson(text)
  const minifiedSize = utf8ByteLength(minifiedText)
  const savings = rawSize - minifiedSize
  const savingsPercent = rawSize > 0
    ? (savings / rawSize) * 100
    : 0
  const gzipEstimate = Math.round(minifiedSize / 4.5)
  const brotliEstimate = Math.round(minifiedSize / 5.1)

  // Key count, depth, and nested path weights
  let keyCount = 0
  let maxDepth = 0
  const allKeys = new Map<string, number>()
  const pathWeights = new Map<string, { size: number, occurrences: number }>()

  function recordPath(path: string, value: unknown) {
    if (!path)
      return
    const bytes = utf8ByteLength(JSON.stringify(value))
    const existing = pathWeights.get(path)
    if (existing) {
      existing.size += bytes
      existing.occurrences++
    }
    else {
      pathWeights.set(path, { size: bytes, occurrences: 1 })
    }
  }

  function walk(val: unknown, depth: number, currentPath: string) {
    if (depth > maxDepth)
      maxDepth = depth
    if (Array.isArray(val)) {
      const nextPath = currentPath
        ? `${currentPath}[]`
        : '[]'
      for (const item of val)
        walk(item, depth + 1, nextPath)
    }
    else if (val !== null && typeof val === 'object') {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        keyCount++
        allKeys.set(k, (allKeys.get(k) || 0) + 1)
        const childPath = currentPath
          ? `${currentPath}.${k}`
          : k
        // Record leaf values and nested container weights (cap depth tracking for speed)
        const isLeaf = v === null || typeof v !== 'object'
        if (isLeaf || depth <= 4)
          recordPath(childPath, v)
        if (!isLeaf)
          walk(v, depth + 1, childPath)
      }
    }
  }
  walk(parsed, 0, '')

  const uniqueKeys = allKeys.size

  let duplicateKeyBytes = 0
  for (const [k, count] of allKeys) {
    if (count > 1) {
      const keyBytes = utf8ByteLength(k)
      duplicateKeyBytes += (count - 1) * (keyBytes + 3)
    }
  }

  // Primary breakdown (supports root array, single-key wrapper, or multi-key object)
  let breakdownTitle = 'Size by Key'
  let breakdownItems: KeyContribution[] = []
  if (Array.isArray(parsed)) {
    const res = computeArraySchemaBreakdown(parsed, 'root')
    breakdownTitle = res.title
    breakdownItems = res.items
  }
  else if (parsed !== null && typeof parsed === 'object') {
    const res = computeObjectBreakdown(parsed as Record<string, unknown>)
    breakdownTitle = res.title
    breakdownItems = res.items
  }

  // Nested path breakdown (top 12 heaviest paths)
  const nestedPaths: PathContribution[] = Array.from(pathWeights.entries())
    .map(([path, info]) => ({
      path,
      size: info.size,
      percent: minifiedSize > 0
        ? Math.min(100, (info.size / minifiedSize) * 100)
        : 0,
      occurrences: info.occurrences,
    }))
    .sort((a, b) => b.size - a.size)
    .slice(0, 12)

  // Strip null/empty preview
  const stripStats = { removed: 0 }
  const strippedRoot = stripNullAndEmpty(parsed, stripStats)
  const strippedText = stripStats.removed === 0
    ? minifiedText
    : strippedRoot === undefined
      ? (Array.isArray(parsed)
          ? '[]'
          : '{}')
      : JSON.stringify(strippedRoot)
  const strippedSize = utf8ByteLength(strippedText)
  const savedBytes = Math.max(0, minifiedSize - strippedSize)
  const savedPercent = minifiedSize > 0
    ? (savedBytes / minifiedSize) * 100
    : 0

  return {
    rawSize,
    minifiedSize,
    minifiedText,
    savings,
    savingsPercent,
    gzipEstimate,
    brotliEstimate,
    keyCount,
    maxDepth,
    uniqueKeys,
    duplicateKeyBytes,
    breakdownTitle,
    breakdownItems,
    nestedPaths,
    stripPreview: {
      strippedText,
      strippedSize,
      savedBytes,
      savedPercent,
      removedFields: stripStats.removed,
    },
  }
})

// Real browser gzip measurement via CompressionStream('gzip')
const realGzipBytes = ref<number | null>(null)
const gzipMeasuring = ref(false)
let gzipSeq = 0

async function measureRealGzip(text: string): Promise<number | null> {
  if (!import.meta.client || typeof CompressionStream === 'undefined')
    return null
  try {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
    const buffer = await new Response(stream).arrayBuffer()
    return buffer.byteLength
  }
  catch {
    return null
  }
}

watch(
  () => analysis.value?.minifiedText ?? null,
  async (minified) => {
    const seq = ++gzipSeq
    if (!minified) {
      realGzipBytes.value = null
      gzipMeasuring.value = false
      return
    }
    gzipMeasuring.value = true
    const measured = await measureRealGzip(minified)
    if (seq === gzipSeq) {
      realGzipBytes.value = measured
      gzipMeasuring.value = false
    }
  },
  { immediate: true },
)

const displayGzipBytes = computed(() => {
  if (!analysis.value)
    return 0
  return realGzipBytes.value ?? analysis.value.gzipEstimate
})

const isRealGzip = computed(() => realGzipBytes.value !== null)

const activeOutputText = computed(() => {
  if (!analysis.value)
    return ''
  return showStrippedOutput.value
    ? analysis.value.stripPreview.strippedText
    : analysis.value.minifiedText
})

const summaryMarkdown = computed(() => {
  const a = analysis.value
  if (!a)
    return ''
  const gzipLabel = isRealGzip.value
    ? 'Real gzip'
    : 'Estimated gzip'
  return [
    '## JSON Size Summary',
    `- Raw size: ${formatBytes(a.rawSize)}`,
    `- Minified: ${formatBytes(a.minifiedSize)} (${a.savingsPercent.toFixed(1)}% saved)`,
    `- ${gzipLabel}: ${formatBytes(displayGzipBytes.value)}`,
    `- Estimated brotli: ${formatBytes(a.brotliEstimate)}`,
    `- Strip null/empty savings: ${formatBytes(a.stripPreview.savedBytes)} (${a.stripPreview.savedPercent.toFixed(1)}%)`,
    `- Keys: ${a.keyCount.toLocaleString()} total, ${a.uniqueKeys.toLocaleString()} unique, max depth ${a.maxDepth}`,
  ].join('\n')
})

function clearInput() {
  inputText.value = ''
  showStrippedOutput.value = false
  resetUseTracking()
}

async function copyOutput() {
  if (!activeOutputText.value)
    return
  try {
    await copyToClipboard(activeOutputText.value)
    copiedMinified.value = true
    setTimeout(() => {
      copiedMinified.value = false
    }, 2000)
  }
  catch (err) {
    console.warn('[json-size] Failed to copy output', err)
    toast.add({
      title: 'Could not copy JSON',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

function downloadMinifiedJson() {
  if (!import.meta.client || !analysis.value)
    return
  const content = activeOutputText.value
  const filename = showStrippedOutput.value
    ? 'stripped-minified.json'
    : 'minified.json'
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  link.click()
  URL.revokeObjectURL(objectUrl)
}

async function readJsonFile(file: File) {
  try {
    inputText.value = await file.text()
  }
  catch {
    toast.add({
      title: 'Could not read file',
      description: 'Select a valid UTF-8 .json file and try again.',
      color: 'error',
    })
  }
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file)
    void readJsonFile(file)
}

function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file)
    void readJsonFile(file)
  target.value = ''
}

function loadSample() {
  inputText.value = JSON.stringify({
    users: [
      {
        id: 1,
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'admin',
        bio: '',
        deletedAt: null,
        settings: { theme: 'dark', notifications: true, language: 'en' },
      },
      {
        id: 2,
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'editor',
        bio: null,
        deletedAt: null,
        settings: { theme: 'light', notifications: false, language: 'en' },
      },
      {
        id: 3,
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        role: 'viewer',
        bio: 'Performance engineer',
        deletedAt: null,
        settings: { theme: 'dark', notifications: true, language: 'fr' },
      },
    ],
    metadata: {
      total: 3,
      page: 1,
      perPage: 25,
      hasMore: false,
      nextCursor: null,
    },
    apiVersion: '2.1.0',
  }, null, 2)
}

const keyBarColors = [
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-emerald-600',
  'bg-sky-600',
  'bg-amber-600',
  'bg-rose-600',
]
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero title="JSON Size" accent="Calculator" description="Measure raw and minified UTF-8 JSON bytes, real browser gzip compression, estimated brotli, nested path weight, and strip-null savings." color="emerald" />

    <ToolCard icon="i-carbon-json" title="JSON Size Analysis" color="emerald" max-width="max-w-5xl">
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-default">
        <div class="flex items-center gap-2">
          <input
            ref="fileInput"
            type="file"
            accept=".json,application/json"
            class="hidden"
            @change="handleFileSelect"
          >
          <UButton
            type="button"
            variant="soft"
            color="neutral"
            size="xs"
            icon="i-carbon-upload"
            class="min-h-11 sm:min-h-8 cursor-pointer"
            @click="fileInput?.click()"
          >
            Upload .json
          </UButton>
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            size="xs"
            icon="i-carbon-chemistry"
            class="min-h-11 sm:min-h-8 cursor-pointer"
            @click="loadSample"
          >
            Load sample
          </UButton>
        </div>

        <div class="flex items-center gap-2">
          <span v-if="charCount > 0" class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full font-mono tabular-nums">
            {{ charCount.toLocaleString() }} chars
          </span>
          <UButton v-if="inputText" variant="ghost" color="neutral" size="xs" class="min-h-11 sm:min-h-8" @click="clearInput">
            <UIcon name="i-carbon-close" class="w-4 h-4" />
            <span class="hidden sm:inline">Clear</span>
          </UButton>
        </div>
      </div>

      <!-- Input Area (supports drag-and-drop .json) -->
      <div class="p-4 sm:p-6">
        <div
          class="relative rounded-xl transition-all"
          :class="isDragging ? 'ring-2 ring-emerald-500 bg-emerald-500/5' : ''"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
        >
          <textarea
            v-model="inputText"
            placeholder="Paste JSON here, or drag and drop a .json file..."
            rows="8"
            spellcheck="false"
            class="w-full rounded-lg border border-default bg-default px-3 py-2.5 font-mono text-sm text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y"
          />
          <div v-if="isDragging" class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-emerald-500/10 border-2 border-dashed border-emerald-500">
            <span class="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Drop .json file to inspect</span>
          </div>
        </div>
      </div>

      <ToolError :error="parseError" />

      <!-- Analysis Results -->
      <div v-if="analysis" class="px-4 sm:px-6 pb-6 space-y-6">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-default">
          <span class="text-xs text-muted">Export or copy summary</span>
          <ToolActionBar
            :markdown="summaryMarkdown"
            markdown-label="Copy summary"
          >
            <UButton
              type="button"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-carbon-download"
              class="cursor-pointer min-h-11 sm:min-h-8"
              @click="downloadMinifiedJson"
            >
              {{ showStrippedOutput ? 'Download stripped .json' : 'Download minified .json' }}
            </UButton>
          </ToolActionBar>
        </div>

        <!-- Summary Stats Grid -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-bar" class="w-4 h-4 text-primary" />
            Size Summary
          </h2>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <p class="text-lg font-bold text-highlighted tabular-nums">
                {{ formatBytes(analysis.rawSize) }}
              </p>
              <p class="text-xs text-muted">
                Raw UTF-8
              </p>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <p class="text-lg font-bold text-highlighted tabular-nums">
                {{ formatBytes(analysis.minifiedSize) }}
              </p>
              <p class="text-xs text-muted">
                Minified
              </p>
            </div>
            <div class="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-center">
              <p class="text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {{ gzipMeasuring && realGzipBytes === null ? '...' : formatBytes(displayGzipBytes) }}
              </p>
              <p class="text-xs text-emerald-700 dark:text-emerald-400">
                {{ isRealGzip ? 'Real gzip' : 'Estimated gzip' }}
              </p>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <p class="text-lg font-bold text-highlighted tabular-nums">
                {{ formatBytes(analysis.brotliEstimate) }}
              </p>
              <p class="text-xs text-muted">
                Estimated brotli
              </p>
            </div>
          </div>
        </div>

        <!-- Savings + Structure -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-center">
            <p class="text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {{ analysis.savingsPercent.toFixed(1) }}%
            </p>
            <p class="text-xs text-emerald-700 dark:text-emerald-400">
              Minify Savings
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ analysis.maxDepth }}
            </p>
            <p class="text-xs text-muted">
              Max Depth
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ analysis.keyCount.toLocaleString() }}
            </p>
            <p class="text-xs text-muted">
              Total Keys
            </p>
          </div>
          <div class="p-3 rounded-lg bg-muted/60 text-center">
            <p class="text-lg font-bold text-highlighted tabular-nums">
              {{ analysis.uniqueKeys.toLocaleString() }}
            </p>
            <p class="text-xs text-muted">
              Unique Keys
            </p>
          </div>
        </div>

        <!-- Strip Null / Empty Savings Preview -->
        <div class="rounded-xl border border-default bg-default p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <UIcon name="i-carbon-clean" class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span class="text-sm font-semibold text-highlighted">Strip null &amp; empty values preview</span>
              <UBadge
                :color="analysis.stripPreview.savedBytes > 0 ? 'success' : 'neutral'"
                variant="subtle"
                size="xs"
                class="tabular-nums"
              >
                {{ analysis.stripPreview.savedBytes > 0
                  ? `-${formatBytes(analysis.stripPreview.savedBytes)} (${analysis.stripPreview.savedPercent.toFixed(1)}%)`
                  : 'No empty fields found' }}
              </UBadge>
            </div>
            <p class="text-xs text-muted">
              Removing <code class="font-mono text-default">null</code>, empty strings, and empty arrays or objects drops minified size from
              <strong class="text-default font-mono">{{ formatBytes(analysis.minifiedSize) }}</strong> to
              <strong class="text-default font-mono">{{ formatBytes(analysis.stripPreview.strippedSize) }}</strong>
              ({{ analysis.stripPreview.removedFields }} {{ analysis.stripPreview.removedFields === 1 ? 'field' : 'fields' }} removed).
              <span v-if="analysis.stripPreview.savedBytes > 0">Stripping rebuilds the JSON. It can round numbers and remove duplicate keys.</span>
            </p>
          </div>

          <USwitch
            v-if="analysis.stripPreview.savedBytes > 0"
            v-model="showStrippedOutput"
            label="Use stripped output"
            class="shrink-0"
          />
        </div>

        <!-- Duplicate key bytes -->
        <div v-if="analysis.duplicateKeyBytes > 0" class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <div class="flex items-center gap-2">
            <UIcon name="i-carbon-warning-alt" class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <p class="text-sm text-amber-800 dark:text-amber-300">
              <strong>{{ formatBytes(analysis.duplicateKeyBytes) }}</strong> repeated across duplicate key names in arrays of objects.
            </p>
          </div>
        </div>

        <!-- Key / Root Array / Wrapper Breakdown -->
        <p v-if="analysis.breakdownItems.length || analysis.nestedPaths.length" class="text-xs text-muted">
          Key and path sizes use parsed values. Parsing can shorten numbers, decode escapes and merge duplicate keys.
        </p>
        <div v-if="analysis.breakdownItems.length > 0">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-pie" class="w-4 h-4 text-primary" />
            {{ analysis.breakdownTitle }}
          </h2>

          <!-- Stacked bar -->
          <div class="h-4 rounded-full overflow-hidden flex mb-4 bg-muted">
            <div
              v-for="(item, idx) in analysis.breakdownItems"
              :key="item.key"
              :class="keyBarColors[idx % keyBarColors.length]"
              :style="{ width: `${item.percent}%` }"
              class="h-full"
              :title="`${item.key}: ${formatBytes(item.size)}`"
            />
          </div>

          <!-- Key list -->
          <div class="space-y-2">
            <div
              v-for="(item, idx) in analysis.breakdownItems"
              :key="item.key"
              class="flex items-center gap-3 p-2 rounded-lg bg-muted/60"
            >
              <div class="w-2.5 h-2.5 rounded-full shrink-0" :class="keyBarColors[idx % keyBarColors.length]" />
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium font-mono text-highlighted truncate">
                  {{ item.key }}
                </p>
                <div class="flex items-center gap-2 mt-1">
                  <div class="flex-1 h-1.5 rounded-full bg-accented overflow-hidden">
                    <div
                      class="h-full rounded-full"
                      :class="keyBarColors[idx % keyBarColors.length]"
                      :style="{ width: `${item.percent}%` }"
                    />
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-bold text-highlighted tabular-nums">
                  {{ formatBytes(item.size) }}
                </p>
                <p class="text-[10px] text-muted tabular-nums">
                  {{ item.percent.toFixed(1) }}%
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Nested Path Breakdown -->
        <div v-if="analysis.nestedPaths.length > 0">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-tree-view" class="w-4 h-4 text-primary" />
            Heaviest Nested Paths
          </h2>
          <div class="rounded-lg border border-default overflow-x-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/60 text-muted">
                <tr>
                  <th class="text-left p-2.5 font-medium">
                    JSON Path
                  </th>
                  <th class="text-right p-2.5 font-medium w-24">
                    Count
                  </th>
                  <th class="text-right p-2.5 font-medium w-24">
                    Weight
                  </th>
                  <th class="text-right p-2.5 font-medium w-24">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default/60">
                <tr v-for="node in analysis.nestedPaths" :key="node.path" class="hover:bg-muted/40">
                  <td class="p-2.5 font-mono text-highlighted break-all">
                    {{ node.path }}
                  </td>
                  <td class="p-2.5 text-right font-mono text-muted tabular-nums">
                    {{ node.occurrences.toLocaleString() }}
                  </td>
                  <td class="p-2.5 text-right font-mono text-highlighted tabular-nums">
                    {{ formatBytes(node.size) }}
                  </td>
                  <td class="p-2.5 text-right font-mono text-muted tabular-nums">
                    {{ node.percent.toFixed(1) }}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Minified Output -->
        <div>
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
              <UIcon name="i-carbon-code" class="w-4 h-4 text-primary" />
              {{ showStrippedOutput ? 'Stripped & Minified Output' : 'Minified Output' }}
            </h2>
            <UButton variant="soft" size="xs" color="primary" class="min-h-11 sm:min-h-8 cursor-pointer" @click="copyOutput">
              <UIcon :name="copiedMinified ? 'i-carbon-checkmark' : 'i-carbon-copy'" class="w-3.5 h-3.5 mr-1" />
              {{ copiedMinified ? 'Copied' : 'Copy' }}
            </UButton>
          </div>
          <div class="relative rounded-lg bg-muted/60 border border-default overflow-hidden">
            <pre class="p-4 text-xs font-mono text-default overflow-x-auto max-h-48 whitespace-pre-wrap break-all">{{ activeOutputText }}</pre>
          </div>
        </div>

        <!-- Related Tools CTA -->
        <div class="p-4 rounded-xl bg-default border border-default">
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="text-center sm:text-left">
              <p class="text-sm font-medium text-highlighted">
                Analyze your full page performance
              </p>
              <p class="text-xs text-muted">
                Check how JSON payloads impact your Lighthouse score
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton to="/tools/page-size" variant="outline" size="sm">
                Page Size Checker
              </UButton>
              <UButton to="/tools/har-viewer" variant="outline" size="sm">
                HAR Viewer
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <ToolFeedback
          tool-id="json-size"
          :ready="!!analysis"
          :has-error="Boolean(parseError)"
          :context="{ hasAnalysis: !!analysis, hasError: Boolean(parseError) }"
        />
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <p class="text-sm text-muted mb-4">
            Explore more performance tools
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/har-viewer" variant="outline" size="sm" icon="i-carbon-search">
              HAR Viewer
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              PageSpeed Insights
            </UButton>
            <UButton to="/tools/lighthouse-report-viewer" variant="outline" size="sm" icon="i-carbon-document-view">
              Lighthouse Viewer
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
