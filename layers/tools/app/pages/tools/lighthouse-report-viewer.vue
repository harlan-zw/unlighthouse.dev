<script setup lang="ts">
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import type { LighthouseAudit, ParsedLighthouseReport } from '../../types/lighthouse'
import { useToolLighthouseReport } from '../../composables/useToolLighthouseReport'
import { categorySparkRole } from '../../utils/brand-spark'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-document-view',
    ariaLabel: 'Lighthouse Report Viewer',
  },
})

const faqs = [
  {
    question: 'How do I view a Lighthouse JSON report?',
    answer: 'Drop a Lighthouse JSON file onto the upload zone, click to browse, paste JSON directly, or load the sample report. The viewer parses the file locally in your browser and displays category scores, Performance metrics, Insights, and audit groups.',
  },
  {
    question: 'How do I export a Lighthouse report as JSON?',
    answer: 'In Chrome DevTools, run a Lighthouse audit, open the report three-dot menu, and select "Save as JSON." From the CLI, run npx lighthouse <url> --output=json --output-path=report.json. You can also drop a raw PageSpeed Insights API JSON response; the viewer unwraps lighthouseResult automatically.',
  },
  {
    question: 'What information does a Lighthouse JSON report contain?',
    answer: 'Lighthouse JSON reports contain category scores (0 to 100), Lighthouse lab results (FCP, LCP, TBT, CLS, and Speed Index), Insights with estimated savings, and audits for Performance, Accessibility, Best Practices, SEO, and Agentic Browsing (plus legacy PWA categories on older reports).',
  },
  {
    question: 'Can I compare two Lighthouse reports?',
    answer: 'Yes. After loading a report, select Compare with 2nd JSON to drop, browse, or paste a baseline or follow-up report. The viewer calculates category score deltas and metric diffs locally in your browser, and includes the diff in the Markdown PR summary.',
  },
  {
    question: 'Why use a Lighthouse JSON report instead of HTML?',
    answer: 'JSON reports are smaller, easier to store as CI artifacts, and simpler to diff in version control. This viewer renders category scores, Performance metrics, Insights, and audit lists cleanly in your browser without regenerating an HTML file.',
  },
  {
    question: 'Is my report uploaded to a server?',
    answer: 'No. This viewer is free, requires no signup, and parses your report locally in your browser. Your JSON file never leaves your device.',
  },
  {
    question: 'How do I share a Lighthouse JSON report?',
    answer: 'Export the JSON from Chrome DevTools, Lighthouse CLI, or the PageSpeed Insights API, then attach it to a pull request or CI artifact. You can also copy the Markdown PR summary straight from this viewer.',
  },
]

useToolSeo({
  title: 'Lighthouse Report Viewer: Inspect, Diff & Share JSON Reports',
  description: 'Upload or paste Lighthouse JSON reports to inspect category scores, Performance metrics, Before vs After diffs, Insights, and searchable audits in your browser.',
  faqs,
})

const { report, error, loading, loadFromFile, loadFromText, clear } = useToolLighthouseReport()
const {
  report: compareReport,
  error: compareError,
  loading: compareLoading,
  loadFromFile: loadCompareFile,
  loadFromText: loadCompareText,
  clear: clearCompare,
} = useToolLighthouseReport()

const { trackUse } = useToolTracking('lighthouse-report-viewer')

watch(report, (newReport) => {
  if (newReport)
    trackUse()
})

const dropzone = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const compareFileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const isCompareDragging = ref(false)
const showCompareUpload = ref(false)
const pasteText = ref('')
const pasteTarget = ref<'primary' | 'compare'>('primary')
const showPasteModal = ref(false)

const selectedCategory = ref<string>('all')
const auditSearch = ref('')

function isJsonFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.json') || file.type === 'application/json'
}

function hasCategorySpark(id: string): boolean {
  return id in categorySparkRole
}

function openPasteModal(target: 'primary' | 'compare') {
  pasteTarget.value = target
  pasteText.value = ''
  showPasteModal.value = true
}

function loadSample() {
  loading.value = true
  $fetch('/lighthouse-sample.json')
    .then((data) => {
      loadFromText(JSON.stringify(data))
    })
    .catch((err) => {
      console.warn('[lighthouse-report-viewer] Failed to load sample report', err)
      error.value = 'Failed to load sample report'
      loading.value = false
    })
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file && isJsonFile(file)) {
    loadFromFile(file)
  }
  else if (file) {
    error.value = 'Please upload a .json Lighthouse report file.'
  }
}

function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    if (isJsonFile(file))
      loadFromFile(file)
    else
      error.value = 'Please upload a .json Lighthouse report file.'
  }
  target.value = ''
}

function handleCompareDrop(e: DragEvent) {
  isCompareDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file && isJsonFile(file)) {
    loadCompareFile(file).then(() => {
      if (!compareError.value && compareReport.value)
        showCompareUpload.value = false
    })
  }
  else if (file) {
    compareError.value = 'Please upload a .json Lighthouse report file to compare.'
  }
}

function handleCompareFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    if (isJsonFile(file)) {
      loadCompareFile(file).then(() => {
        if (!compareError.value && compareReport.value)
          showCompareUpload.value = false
      })
    }
    else {
      compareError.value = 'Please upload a .json Lighthouse report file to compare.'
    }
  }
  target.value = ''
}

function handlePaste() {
  if (!pasteText.value.trim())
    return
  if (pasteTarget.value === 'compare') {
    loadCompareText(pasteText.value)
    if (!compareError.value && compareReport.value)
      showCompareUpload.value = false
  }
  else {
    loadFromText(pasteText.value)
  }
  showPasteModal.value = false
  pasteText.value = ''
}

function handleClearAll() {
  clear()
  clearCompare()
  showCompareUpload.value = false
  selectedCategory.value = 'all'
  auditSearch.value = ''
}

function swapBeforeAfter() {
  if (!report.value || !compareReport.value)
    return
  const prevPrimary = report.value
  report.value = compareReport.value
  compareReport.value = prevPrimary
}

const categorySpecs = [
  {
    id: 'performance',
    key: 'performance',
    label: 'Performance',
    icon: 'i-carbon-flash',
  },
  {
    id: 'accessibility',
    key: 'accessibility',
    label: 'Accessibility',
    icon: 'i-carbon-view',
  },
  {
    id: 'best-practices',
    key: 'bestPractices',
    label: 'Best Practices',
    icon: 'i-carbon-checkmark-outline',
  },
  {
    id: 'seo',
    key: 'seo',
    label: 'SEO',
    icon: 'i-carbon-search',
  },
  {
    id: 'agentic-browsing',
    key: 'agenticBrowsing',
    label: 'Agentic Browsing',
    icon: 'i-carbon-chip',
  },
  {
    id: 'pwa',
    key: 'pwa',
    label: 'PWA',
    icon: 'i-carbon-mobile',
  },
] as const

// Category data for display
const categoryDisplayData = computed(() => {
  if (!report.value)
    return []

  return categorySpecs
    .map(spec => ({
      id: spec.id,
      label: spec.label,
      icon: spec.icon,
      category: report.value!.categories[spec.key],
    }))
    .filter(c => c.category !== null)
    .map(c => ({
      ...c,
      label: c.category?.title || c.label,
      display: report.value!.categoryScores[c.id]!,
    }))
})

// Before (baseline = compareReport) vs After (current = report) diff computation
const categoryDiffs = computed(() => {
  const after = report.value
  const before = compareReport.value
  if (!after || !before)
    return []

  return categorySpecs
    .map((spec) => {
      const beforeDisplay = before.categoryScores[spec.id]
      const afterDisplay = after.categoryScores[spec.id]
      if (!beforeDisplay && !afterDisplay)
        return null
      const beforePct = beforeDisplay?.score !== null && beforeDisplay?.score !== undefined
        ? Math.round(beforeDisplay.score * 100)
        : null
      const afterPct = afterDisplay?.score !== null && afterDisplay?.score !== undefined
        ? Math.round(afterDisplay.score * 100)
        : null
      const delta = beforePct !== null && afterPct !== null
        ? afterPct - beforePct
        : null
      return {
        id: spec.id,
        label: after.categories[spec.key]?.title || before.categories[spec.key]?.title || spec.label,
        beforePct,
        afterPct,
        delta,
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
})

function formatMetricDelta(unit: 'ms' | 'unitless', diff: number): string {
  const sign = diff > 0
    ? '+'
    : ''
  if (unit === 'unitless')
    return `${sign}${diff.toFixed(3)}`
  const rounded = Math.round(diff)
  if (Math.abs(rounded) >= 1000)
    return `${sign}${(rounded / 1000).toFixed(2)} s`
  return `${sign}${rounded} ms`
}

const metricDiffs = computed(() => {
  const after = report.value
  const before = compareReport.value
  if (!after || !before)
    return []

  const beforeMap = new Map(before.performanceMetrics.map(m => [m.id, m]))
  return after.performanceMetrics
    .map((afterMetric) => {
      const beforeMetric = beforeMap.get(afterMetric.id)
      if (!beforeMetric)
        return null
      const diff = afterMetric.value - beforeMetric.value
      const epsilon = afterMetric.unit === 'unitless'
        ? 0.001
        : 1
      const direction: 'improved' | 'regressed' | 'unchanged' = Math.abs(diff) < epsilon
        ? 'unchanged'
        : diff < 0
          ? 'improved'
          : 'regressed'
      return {
        id: afterMetric.id,
        name: afterMetric.name,
        beforeDisplay: beforeMetric.displayValue,
        afterDisplay: afterMetric.displayValue,
        deltaLabel: direction === 'unchanged'
          ? '0'
          : formatMetricDelta(afterMetric.unit, diff),
        direction,
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
})

const auditMovement = computed(() => {
  const after = report.value
  const before = compareReport.value
  if (!after || !before)
    return null

  const beforePassed = new Set(before.passedAudits.map(a => a.id))
  const afterPassed = new Set(after.passedAudits.map(a => a.id))
  const beforeFailed = new Set([
    ...before.insights,
    ...before.opportunities,
    ...before.diagnostics,
  ].map(a => a.id))
  const afterFailed = new Set([
    ...after.insights,
    ...after.opportunities,
    ...after.diagnostics,
  ].map(a => a.id))

  let fixed = 0
  for (const id of afterPassed) {
    if (beforeFailed.has(id))
      fixed++
  }

  let regressed = 0
  for (const id of afterFailed) {
    if (beforePassed.has(id))
      regressed++
  }

  return { fixed, regressed }
})

// Category tab & audit search filtering
const categoryAuditIdMap = computed<Record<string, Set<string>>>(() => {
  const snapshot = report.value
  if (!snapshot)
    return {}
  const out: Record<string, Set<string>> = {}
  for (const [catId, cat] of Object.entries(snapshot.raw.categories ?? {})) {
    const refs = Array.isArray(cat?.auditRefs)
      ? cat.auditRefs
      : []
    out[catId] = new Set(refs.map(r => r.id))
  }
  return out
})

const activeCategoryAuditIds = computed<Set<string> | null>(() => {
  if (selectedCategory.value === 'all')
    return null
  return categoryAuditIdMap.value[selectedCategory.value] ?? new Set<string>()
})

function filterAudits(audits: LighthouseAudit[]): LighthouseAudit[] {
  const allowed = activeCategoryAuditIds.value
  const query = auditSearch.value.trim().toLowerCase()
  return audits.filter((audit) => {
    if (allowed && !allowed.has(audit.id))
      return false
    if (!query)
      return true
    return (
      audit.title.toLowerCase().includes(query)
      || audit.id.toLowerCase().includes(query)
      || (audit.description?.toLowerCase().includes(query) ?? false)
      || (audit.displayValue?.toLowerCase().includes(query) ?? false)
    )
  })
}

const filteredInsights = computed(() => report.value
  ? filterAudits(report.value.insights)
  : [])
const filteredOpportunities = computed(() => report.value
  ? filterAudits(report.value.opportunities)
  : [])
const filteredDiagnostics = computed(() => report.value
  ? filterAudits(report.value.diagnostics)
  : [])
const filteredPassedAudits = computed(() => report.value
  ? filterAudits(report.value.passedAudits)
  : [])
const filteredNotApplicableAudits = computed(() => report.value
  ? filterAudits(report.value.notApplicableAudits)
  : [])
const filteredManualAudits = computed(() => report.value
  ? filterAudits(report.value.manualAudits)
  : [])
const filteredInformativeAudits = computed(() => report.value
  ? filterAudits(report.value.informativeAudits)
  : [])
const filteredErrorAudits = computed(() => report.value
  ? filterAudits(report.value.errorAudits)
  : [])

const totalVisibleAudits = computed(() =>
  filteredInsights.value.length
  + filteredOpportunities.value.length
  + filteredDiagnostics.value.length
  + filteredPassedAudits.value.length
  + filteredNotApplicableAudits.value.length
  + filteredManualAudits.value.length
  + filteredInformativeAudits.value.length
  + filteredErrorAudits.value.length,
)

const hasActiveFilter = computed(() => selectedCategory.value !== 'all' || auditSearch.value.trim().length > 0)

function resetAuditFilters() {
  selectedCategory.value = 'all'
  auditSearch.value = ''
}

function countCategoryAudits(catId: string): number {
  const snapshot = report.value
  if (!snapshot)
    return 0
  const all = [
    ...snapshot.insights,
    ...snapshot.opportunities,
    ...snapshot.diagnostics,
    ...snapshot.passedAudits,
    ...snapshot.notApplicableAudits,
    ...snapshot.manualAudits,
    ...snapshot.informativeAudits,
    ...snapshot.errorAudits,
  ]
  if (catId === 'all')
    return all.length
  const allowed = categoryAuditIdMap.value[catId]
  if (!allowed)
    return 0
  return all.filter(a => allowed.has(a.id)).length
}

const filterTabs = computed(() => {
  if (!report.value)
    return []
  return [
    {
      id: 'all',
      label: 'All',
      count: countCategoryAudits('all'),
    },
    ...categoryDisplayData.value.map(c => ({
      id: c.id,
      label: c.label,
      count: countCategoryAudits(c.id),
    })),
  ]
})

watch(filterTabs, (tabs) => {
  if (selectedCategory.value !== 'all' && !tabs.some(tab => tab.id === selectedCategory.value))
    selectedCategory.value = 'all'
})

function formatCategoryScoreText(rep: ParsedLighthouseReport, id: string): string {
  const display = rep.categoryScores[id]
  if (!display)
    return '-'
  if (display._tag === 'Fraction')
    return `${display.numPassed}/${display.numPassableAudits}`
  return display.score !== null
    ? `${Math.round(display.score * 100)}`
    : '-'
}

const markdownPrSummary = computed(() => {
  const current = report.value
  if (!current)
    return ''

  const baseline = compareReport.value
  const lines: string[] = []

  if (baseline) {
    lines.push(`### Lighthouse Before vs After Diff: ${current.url || 'Report'}`)
    lines.push(`Device: ${current.device} · Lighthouse v${current.version}`)
    lines.push('')
    lines.push('| Category | Before | After | Delta |')
    lines.push('| --- | --- | --- | --- |')
    for (const row of categoryDiffs.value) {
      const beforeVal = row.beforePct !== null
        ? `${row.beforePct}`
        : '-'
      const afterVal = row.afterPct !== null
        ? `${row.afterPct}`
        : '-'
      const deltaVal = row.delta === null
        ? '-'
        : row.delta > 0
          ? `+${row.delta}`
          : `${row.delta}`
      lines.push(`| ${row.label} | ${beforeVal} | ${afterVal} | ${deltaVal} |`)
    }
    if (metricDiffs.value.length) {
      lines.push('')
      lines.push('| Metric | Before | After | Delta |')
      lines.push('| --- | --- | --- | --- |')
      for (const m of metricDiffs.value)
        lines.push(`| ${m.name} | ${m.beforeDisplay} | ${m.afterDisplay} | ${m.deltaLabel} |`)
    }
    return lines.join('\n')
  }

  lines.push(`### Lighthouse Report Summary: ${current.url || 'Uploaded JSON'}`)
  lines.push(`Device: ${current.device} · Lighthouse v${current.version}`)
  lines.push('')
  lines.push('| Category | Score |')
  lines.push('| --- | --- |')
  for (const cat of categoryDisplayData.value)
    lines.push(`| ${cat.label} | ${formatCategoryScoreText(current, cat.id)} |`)

  if (current.performanceMetrics.length) {
    lines.push('')
    lines.push('| Metric | Value | Score |')
    lines.push('| --- | --- | --- |')
    for (const m of current.performanceMetrics) {
      lines.push(`| ${m.name} | ${m.displayValue} | ${m.score !== null
        ? Math.round(m.score * 100)
        : '-'} |`)
    }
  }

  const topFindings = [
    ...current.insights,
    ...current.opportunities,
    ...current.diagnostics,
  ].slice(0, 5)
  if (topFindings.length) {
    lines.push('')
    lines.push('#### Top Findings')
    for (const item of topFindings) {
      lines.push(`- ${item.title}${item.displayValue
        ? ` (${item.displayValue})`
        : ''}`)
    }
  }

  return lines.join('\n')
})

const nextLinks: ToolNextLinkItem[] = [
  {
    id: 'lcp-finder',
    label: 'LCP Finder',
    to: '/tools/lcp-finder',
    icon: 'i-carbon-image',
  },
  {
    id: 'cls-debugger',
    label: 'CLS Debugger',
    to: '/tools/cls-debugger',
    icon: 'i-carbon-fit-to-screen',
  },
  {
    id: 'inp-analyzer',
    label: 'INP Analyzer',
    to: '/tools/inp-analyzer',
    icon: 'i-carbon-touch-interaction',
  },
  {
    id: 'lighthouse-score-calculator',
    label: 'Performance Score Calculator',
    to: '/tools/lighthouse-score-calculator',
    icon: 'i-carbon-calculator',
  },
  {
    id: 'cwv-checker',
    label: 'Core Web Vitals Checker',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-meter',
  },
]
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Lighthouse Report"
      accent="Viewer"
      description="Upload or paste Lighthouse JSON reports to inspect scores, compare Before vs After diffs, and filter audits locally in your browser."
      color="emerald"
    />

    <ToolCard icon="i-carbon-document-view" title="Report Viewer" color="emerald" max-width="max-w-5xl">
      <template v-if="report" #header-extra>
        <div class="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span class="hidden sm:inline px-2 py-0.5 text-[10px] font-mono font-medium bg-muted text-muted rounded-full">
            v{{ report.version }}
          </span>
          <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full capitalize">
            {{ report.device }}
          </span>
          <UButton
            type="button"
            variant="soft"
            color="primary"
            size="xs"
            icon="i-carbon-compare"
            class="min-h-11 sm:min-h-7 cursor-pointer"
            @click="showCompareUpload = !showCompareUpload"
          >
            {{ compareReport ? 'Replace baseline' : 'Compare with 2nd JSON' }}
          </UButton>
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            size="xs"
            class="min-h-11 sm:min-h-7 cursor-pointer"
            @click="handleClearAll"
          >
            <UIcon name="i-carbon-close" class="w-4 h-4" />
            <span class="hidden sm:inline">Clear</span>
          </UButton>
        </div>
      </template>

      <!-- Upload Zone (when no report) -->
      <div v-if="!report && !loading" class="p-6">
        <!-- Dropzone -->
        <div
          ref="dropzone"
          class="relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-all cursor-pointer"
          :class="isDragging
            ? 'border-emerald-500 bg-emerald-500/10'
            : 'border-default hover:border-primary/50 hover:bg-default/50'"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
          @click="fileInput?.click()"
        >
          <input
            ref="fileInput"
            type="file"
            accept=".json,application/json"
            class="hidden"
            @change="handleFileSelect"
          >

          <div class="flex flex-col items-center">
            <UIcon name="i-carbon-upload" class="w-8 h-8 text-muted mb-3" aria-hidden="true" />
            <p class="text-base font-medium text-highlighted mb-2">
              Drop your Lighthouse JSON here
            </p>
            <p class="text-sm text-muted mb-4">
              or click to browse files
            </p>
            <div class="flex flex-wrap justify-center gap-2">
              <UButton variant="soft" size="sm" color="primary" class="min-h-11 sm:min-h-8 cursor-pointer" @click.stop="openPasteModal('primary')">
                <UIcon name="i-carbon-copy" class="w-4 h-4 mr-1" />
                Paste JSON
              </UButton>
              <UButton variant="soft" size="sm" color="neutral" class="min-h-11 sm:min-h-8 cursor-pointer" @click.stop="loadSample">
                <UIcon name="i-carbon-chemistry" class="w-4 h-4 mr-1" />
                Load Sample
              </UButton>
            </div>
          </div>
        </div>

        <!-- How to get JSON -->
        <div class="mt-6 p-4 rounded-lg bg-muted/60 border border-default">
          <p class="text-xs font-medium text-default mb-2">
            How to export Lighthouse JSON:
          </p>
          <ol class="text-xs text-muted space-y-1 list-decimal list-inside">
            <li>Open Chrome DevTools (F12)</li>
            <li>Go to the Lighthouse tab</li>
            <li>Run an audit</li>
            <li>Click "Export" → "Save as JSON"</li>
          </ol>
        </div>
      </div>

      <ToolLoadingPill v-if="loading || compareLoading" message="Parsing report..." color="emerald" />

      <!-- Errors -->
      <ToolError :error="error" />
      <ToolError :error="compareError" />

      <!-- Results -->
      <div v-if="report" class="p-4 sm:p-6 space-y-6">
        <!-- Optional 2nd Report Upload Strip -->
        <div
          v-if="showCompareUpload"
          class="rounded-xl border-2 border-dashed p-5 transition-colors cursor-pointer"
          :class="isCompareDragging
            ? 'border-sky-500 bg-sky-500/10'
            : 'border-default bg-default/60 hover:border-primary/50'"
          @dragover.prevent="isCompareDragging = true"
          @dragleave.prevent="isCompareDragging = false"
          @drop.prevent="handleCompareDrop"
          @click="compareFileInput?.click()"
        >
          <input
            ref="compareFileInput"
            type="file"
            accept=".json,application/json"
            class="hidden"
            @change="handleCompareFileSelect"
          >
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-center gap-3">
              <UIcon name="i-carbon-compare" class="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <div>
                <p class="text-sm font-semibold text-highlighted">
                  Drop a baseline (Before) Lighthouse JSON to diff
                </p>
                <p class="text-xs text-muted">
                  Compares category scores and Performance metrics against your current report.
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <UButton
                type="button"
                size="xs"
                color="primary"
                variant="soft"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click.stop="openPasteModal('compare')"
              >
                Paste baseline JSON
              </UButton>
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="ghost"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click.stop="showCompareUpload = false"
              >
                Cancel
              </UButton>
            </div>
          </div>
        </div>

        <!-- URL, Time & Action Bar -->
        <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-3 rounded-lg bg-muted/60">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <div class="flex items-center gap-2 min-w-0">
              <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" aria-hidden="true" />
              <a
                v-if="report.url"
                :href="report.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-sm text-primary hover:underline truncate"
              >
                {{ report.url }}
              </a>
              <span v-else class="text-sm text-muted">Uploaded Lighthouse report</span>
            </div>
            <span v-if="report.fetchTime" class="text-xs font-mono text-muted shrink-0">
              {{ report.fetchTime.toLocaleString() }}
            </span>
          </div>

          <ToolActionBar
            :markdown="markdownPrSummary"
            markdown-label="Copy Markdown PR summary"
          />
        </div>

        <!-- Before vs After Diff Panel -->
        <div v-if="compareReport" class="rounded-xl border border-sky-500/35 bg-default p-4 sm:p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <UIcon name="i-carbon-compare" class="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <h2 class="text-sm font-semibold text-highlighted">
                  Before vs After Comparison
                </h2>
              </div>
              <p class="text-xs text-muted font-mono">
                Before: {{ compareReport.fetchTime ? compareReport.fetchTime.toLocaleString() : 'Baseline JSON' }} → After: {{ report.fetchTime ? report.fetchTime.toLocaleString() : 'Current JSON' }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-carbon-arrows-horizontal"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="swapBeforeAfter"
              >
                Swap Before / After
              </UButton>
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-carbon-close"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="clearCompare"
              >
                Clear diff
              </UButton>
            </div>
          </div>

          <!-- Category Score Deltas -->
          <div v-if="categoryDiffs.length" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <div
              v-for="diff in categoryDiffs"
              :key="diff.id"
              class="rounded-lg border border-default bg-elevated p-3 space-y-1.5"
            >
              <div class="flex items-center gap-1.5 text-xs font-medium text-highlighted truncate">
                <CategorySpark v-if="hasCategorySpark(diff.id)" :category="diff.id" :size="12" />
                <span class="truncate">{{ diff.label }}</span>
              </div>
              <div class="flex items-baseline justify-between gap-2">
                <span class="font-mono text-xs text-muted tabular-nums">
                  {{ diff.beforePct ?? '-' }} → <strong class="text-highlighted">{{ diff.afterPct ?? '-' }}</strong>
                </span>
                <span
                  v-if="diff.delta !== null"
                  class="rounded-full px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums"
                  :class="diff.delta > 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : diff.delta < 0
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                      : 'bg-muted text-muted'"
                >
                  {{ diff.delta > 0 ? `+${diff.delta}` : diff.delta }}
                </span>
              </div>
            </div>
          </div>

          <!-- Performance Metric Deltas -->
          <div v-if="metricDiffs.length" class="flex flex-wrap items-center gap-2 pt-2 border-t border-default/60">
            <div
              v-for="m in metricDiffs"
              :key="m.id"
              class="inline-flex items-center gap-1.5 rounded-lg border border-default bg-elevated px-2.5 py-1.5 text-xs font-mono tabular-nums"
            >
              <span class="font-semibold text-highlighted">{{ m.name }}</span>
              <span class="text-muted">{{ m.beforeDisplay }} → {{ m.afterDisplay }}</span>
              <span
                class="rounded px-1.5 py-0.5 text-[11px] font-bold"
                :class="m.direction === 'improved'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : m.direction === 'regressed'
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                    : 'bg-muted text-muted'"
              >
                {{ m.deltaLabel }}
              </span>
            </div>
          </div>

          <!-- Audit movement summary -->
          <div v-if="auditMovement && (auditMovement.fixed > 0 || auditMovement.regressed > 0)" class="flex flex-wrap items-center gap-3 text-xs">
            <span v-if="auditMovement.fixed > 0" class="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <UIcon name="i-carbon-checkmark-filled" class="w-3.5 h-3.5" aria-hidden="true" />
              {{ auditMovement.fixed }} newly passed {{ auditMovement.fixed === 1 ? 'audit' : 'audits' }}
            </span>
            <span v-if="auditMovement.regressed > 0" class="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
              <UIcon name="i-carbon-warning-filled" class="w-3.5 h-3.5" aria-hidden="true" />
              {{ auditMovement.regressed }} newly failing {{ auditMovement.regressed === 1 ? 'audit' : 'audits' }}
            </span>
          </div>
        </div>

        <!-- Category Scores -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-chart-pie" class="w-4 h-4 text-primary" aria-hidden="true" />
            Category Scores
          </h2>
          <ToolCategoryScores :categories="categoryDisplayData" />
        </div>

        <!-- Performance metrics -->
        <div v-if="report.performanceMetrics.length">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-time" class="w-4 h-4 text-primary" aria-hidden="true" />
            Performance metrics
          </h2>
          <ToolMetricsPanel :metrics="report.performanceMetrics" />
        </div>

        <!-- Category Filter Tabs & Audit Search -->
        <div class="rounded-xl border border-default bg-default p-3.5 sm:p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter audits by category">
              <button
                v-for="tab in filterTabs"
                :key="tab.id"
                type="button"
                role="tab"
                :aria-selected="selectedCategory === tab.id"
                class="inline-flex items-center gap-1.5 min-h-11 sm:min-h-8 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                :class="selectedCategory === tab.id
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                  : 'text-muted hover:text-highlighted hover:bg-muted'"
                @click="selectedCategory = tab.id"
              >
                <CategorySpark v-if="tab.id !== 'all' && hasCategorySpark(tab.id)" :category="tab.id" :size="12" />
                <span>{{ tab.label }}</span>
                <span class="font-mono text-[10px] opacity-75 tabular-nums">{{ tab.count }}</span>
              </button>
            </div>

            <div class="w-full sm:w-64 shrink-0">
              <UInput
                v-model="auditSearch"
                placeholder="Search audits..."
                size="sm"
                icon="i-carbon-search"
              />
            </div>
          </div>

          <div v-if="hasActiveFilter" class="flex items-center justify-between text-xs text-muted pt-1 border-t border-default/60">
            <span class="font-mono tabular-nums">
              Showing {{ totalVisibleAudits }} matching {{ totalVisibleAudits === 1 ? 'audit' : 'audits' }}
            </span>
            <button
              type="button"
              class="text-primary hover:underline font-medium cursor-pointer"
              @click="resetAuditFilters"
            >
              Reset filters
            </button>
          </div>
        </div>

        <!-- Empty filter state -->
        <div v-if="hasActiveFilter && totalVisibleAudits === 0" class="rounded-xl border border-default bg-default p-8 text-center space-y-3">
          <UIcon name="i-carbon-search" class="w-7 h-7 text-muted mx-auto" aria-hidden="true" />
          <p class="text-sm font-medium text-highlighted">
            No audits match your filter
          </p>
          <UButton type="button" size="xs" variant="outline" color="neutral" class="cursor-pointer" @click="resetAuditFilters">
            Clear category and search filter
          </UButton>
        </div>

        <ToolAuditList
          v-if="filteredInsights.length"
          :audits="filteredInsights"
          title="Insights"
          icon="i-carbon-idea"
        />

        <!-- Historical Opportunities -->
        <div v-if="filteredOpportunities.length">
          <ToolAuditList
            :audits="filteredOpportunities"
            title="Opportunities"
            icon="i-carbon-idea"
            empty-message="No optimization opportunities found"
          />
        </div>

        <!-- Diagnostics -->
        <div v-if="filteredDiagnostics.length">
          <ToolAuditList
            :audits="filteredDiagnostics"
            title="Diagnostics"
            icon="i-carbon-tools"
            empty-message="No diagnostic issues found"
          />
        </div>

        <!-- Passed Audits -->
        <div v-if="filteredPassedAudits.length">
          <ToolAuditList
            :audits="filteredPassedAudits"
            title="Passed audits"
            icon="i-carbon-checkmark-outline"
            empty-message="No passed audits"
          />
        </div>

        <ToolAuditList v-if="filteredNotApplicableAudits.length" :audits="filteredNotApplicableAudits" title="Not applicable" icon="i-carbon-subtract-alt" />
        <ToolAuditList v-if="filteredManualAudits.length" :audits="filteredManualAudits" title="Additional items to manually check" icon="i-carbon-view" />
        <ToolAuditList v-if="filteredInformativeAudits.length" :audits="filteredInformativeAudits" title="Informative audits" icon="i-carbon-information" />
        <ToolAuditList v-if="filteredErrorAudits.length" :audits="filteredErrorAudits" title="Audit errors" icon="i-carbon-warning-alt" />

        <!-- Screenshot -->
        <div v-if="report.screenshot" class="pt-4 border-t border-default">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-image" class="w-4 h-4 text-primary" aria-hidden="true" />
            Page Screenshot
          </h2>
          <div class="rounded-lg overflow-hidden border border-default max-h-[400px] overflow-y-auto">
            <img
              :src="report.screenshot.data"
              :width="report.screenshot.width"
              :height="report.screenshot.height"
              alt="Page screenshot"
              class="w-full h-auto"
            >
          </div>
        </div>

        <!-- Related Tools preserving ?url= -->
        <ToolNextLinks
          current-tool-id="lighthouse-report-viewer"
          :url="report.url"
          :strategy="report.device"
          :links="nextLinks"
        />

        <!-- CLI Command -->
        <ToolCliCommand
          :site="report.url"
          label="Generate site-wide Lighthouse reports with Unlighthouse"
          description="Scan every page on your site in one command instead of exporting one JSON report at a time."
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto">
        <!-- Feedback -->
        <ToolFeedback
          tool-id="lighthouse-report-viewer"
          :ready="!!report"
          :has-error="Boolean(error || compareError)"
          :context="{ hasReport: !!report, hasCompare: !!compareReport }"
        />

        <!-- Export, read, and share guide -->
        <section class="mt-14">
          <h2 class="text-xl font-semibold text-highlighted mb-4">
            How to export, read, and share a Lighthouse JSON report
          </h2>
          <div class="grid md:grid-cols-3 gap-4">
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                1. Export the JSON
              </h3>
              <ul class="text-sm text-muted leading-relaxed space-y-1.5 list-disc list-inside">
                <li><strong>Chrome DevTools:</strong> Run Lighthouse, open the three-dot report menu, and select <strong>Save as JSON</strong>.</li>
                <li><strong>Lighthouse CLI:</strong> Run <code class="font-mono text-xs text-default">npx lighthouse &lt;url&gt; --output=json --output-path=report.json</code>.</li>
                <li><strong>PageSpeed Insights:</strong> Save the JSON response from <code class="font-mono text-xs text-default">pagespeedonline/v5/runpagespeed</code>; this viewer reads <code class="font-mono text-xs text-default">lighthouseResult</code> automatically.</li>
              </ul>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                2. Read scores and diff runs
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Start with category scores and Lighthouse lab results for FCP, LCP, TBT, CLS, and Speed Index. Load a second JSON to compare Before vs After deltas, filter by category tab, and search across Insights and Diagnostics.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                3. Share across your team
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Copy the Markdown PR summary straight into a pull request, or attach JSON artifacts so teammates can inspect every audit locally with zero server uploads.
              </p>
            </div>
          </div>
        </section>

        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <p class="text-sm text-muted mb-4">
            Explore more Lighthouse tools
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/lighthouse-score-calculator" variant="outline" size="sm" icon="i-carbon-calculator">
              Performance Score Calculator
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              PageSpeed Insights
            </UButton>
            <UButton to="/learn-lighthouse" variant="outline" size="sm" icon="i-carbon-book">
              Learn Lighthouse
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="outline" size="sm" icon="i-carbon-chart-bar">
              Core Web Vitals Guide
            </UButton>
            <UButton to="/learn-lighthouse/pagespeed-insights-vs-lighthouse" variant="outline" size="sm" icon="i-carbon-compare">
              PageSpeed Insights vs Lighthouse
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
            {{ pasteTarget === 'compare' ? 'Paste Baseline Lighthouse JSON' : 'Paste Lighthouse JSON' }}
          </h3>
          <textarea
            v-model="pasteText"
            placeholder="Paste your Lighthouse JSON here..."
            rows="10"
            spellcheck="false"
            class="w-full rounded-lg border border-default bg-default px-3 py-2 font-mono text-xs text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y"
          />
          <div class="flex justify-end gap-2 mt-4">
            <UButton variant="ghost" @click="showPasteModal = false">
              Cancel
            </UButton>
            <UButton @click="handlePaste">
              {{ pasteTarget === 'compare' ? 'Load Baseline' : 'Load Report' }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
