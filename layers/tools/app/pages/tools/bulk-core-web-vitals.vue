<script setup lang="ts">
import type { BulkCwvMetric, BulkCwvResponse, BulkCwvRow } from '../../../server/api/tools/bulk-cwv.post'
import { serializeCsv } from '../../utils/csv'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-grid',
    ariaLabel: 'Bulk Core Web Vitals Checker',
  },
})

const faqs = [
  {
    question: 'Where does this field data come from?',
    answer: 'Every measurement comes from the Google Chrome UX Report (CrUX) API. CrUX aggregates eligible Chrome user page loads over a rolling 28-day window at the 75th percentile (p75).',
  },
  {
    question: 'Why do some rows show Origin field data instead of URL field data?',
    answer: 'CrUX requires enough eligible Chrome traffic before reporting a single page. When a URL falls below that threshold, this tool queries the origin record and labels the row Origin field data so the scope stays explicit.',
  },
  {
    question: 'How is the Core Web Vitals assessment decided?',
    answer: 'Field LCP and CLS measurements are required. A row passes when every measured Core Web Vital meets Google\'s good threshold: LCP at most 2.5 s, CLS at most 0.1, and INP at most 200 ms when present.',
  },
  {
    question: 'What should I do when a URL shows Field data unavailable?',
    answer: 'New or low-traffic pages often lack a CrUX record for Mobile or Desktop. Select Inspect lab metrics on that row for Lighthouse lab results, or scan every route locally with Unlighthouse.',
  },
]

useToolSeo({
  title: 'Bulk Core Web Vitals Checker: CrUX Field Data for Up to 10 URLs',
  description: 'Check Chrome UX Report (CrUX) LCP, INP, and CLS field data for up to 10 URLs. See URL versus origin scope and export CSV or JSON.',
  keywords: [
    'bulk core web vitals',
    'bulk core web vitals checker',
    'crux bulk lookup',
  ],
  faqs,
})

const { trackUse } = useToolTracking('bulk-core-web-vitals')

const urlInput = ref('')
const device = ref<'mobile' | 'desktop'>('mobile')
const loading = ref(false)
const error = ref<string | null>(null)
const result = ref<BulkCwvResponse | null>(null)
const sortColumn = ref<'url' | 'lcp' | 'inp' | 'cls'>('lcp')
const sortDirection = ref<'asc' | 'desc'>('desc')

const parsedCount = computed(() => {
  const unique = new Set(
    urlInput.value
      .split(/\r?\n/)
      .map(u => u.trim())
      .filter(Boolean),
  )
  return Math.min(unique.size, 10)
})

const sortedRows = computed<BulkCwvRow[]>(() => {
  if (!result.value)
    return []
  return [...result.value.results].sort((a, b) => {
    if (sortColumn.value === 'url') {
      return sortDirection.value === 'asc'
        ? a.url.localeCompare(b.url)
        : b.url.localeCompare(a.url)
    }
    const aVal = a[sortColumn.value]?.p75 ?? Number.POSITIVE_INFINITY
    const bVal = b[sortColumn.value]?.p75 ?? Number.POSITIVE_INFINITY
    return sortDirection.value === 'asc'
      ? aVal - bVal
      : bVal - aVal
  })
})

function toggleSort(col: typeof sortColumn.value) {
  if (sortColumn.value === col) {
    sortDirection.value = sortDirection.value === 'asc'
      ? 'desc'
      : 'asc'
  }
  else {
    sortColumn.value = col
    sortDirection.value = col === 'url'
      ? 'asc'
      : 'desc'
  }
}

function loadSampleUrls() {
  urlInput.value = [
    'https://web.dev/',
    'https://nuxt.com/',
    'https://unlighthouse.dev/',
    'https://developer.chrome.com/docs/crux',
  ].join('\n')
}

async function pasteFromClipboard() {
  if (!import.meta.client)
    return
  const clip = await readClipboardText()
  if (clip._tag === 'Ok')
    urlInput.value = clip.text
  else
    error.value = clip.message
}

async function runCheck() {
  const urls = urlInput.value
    .split(/\r?\n/)
    .map(u => u.trim())
    .filter(Boolean)
    .slice(0, 10)

  if (urls.length === 0) {
    error.value = 'Enter at least one URL.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const formFactor = device.value === 'desktop'
      ? 'DESKTOP'
      : 'PHONE'
    result.value = await $fetch<BulkCwvResponse>('/api/tools/bulk-cwv', {
      method: 'POST',
      body: { urls, formFactor },
    })
    trackUse()
  }
  catch (err: any) {
    error.value = err?.data?.message || err?.message || 'Could not load CrUX field data.'
  }
  finally {
    loading.value = false
  }
}

function ratingBadgeColor(rating: BulkCwvMetric['rating'] | undefined): 'success' | 'warning' | 'error' | 'neutral' {
  if (rating === 'good')
    return 'success'
  if (rating === 'needs-improvement')
    return 'warning'
  if (rating === 'poor')
    return 'error'
  return 'neutral'
}

function ratingLabel(rating: BulkCwvMetric['rating']): string {
  if (rating === 'good')
    return 'Good'
  if (rating === 'needs-improvement')
    return 'Needs improvement'
  return 'Poor'
}

function assessmentColor(tag: BulkCwvRow['assessment']['_tag']): 'success' | 'error' | 'neutral' {
  if (tag === 'Passed')
    return 'success'
  if (tag === 'Failed')
    return 'error'
  return 'neutral'
}

function formatHostPath(raw: string): string {
  return raw.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
  URL.revokeObjectURL(href)
}

function exportCsv() {
  if (!result.value)
    return
  const header = [
    'URL',
    'Scope',
    'Source URL',
    'Device',
    'Assessment',
    'Good Core Web Vitals metrics',
    'Measured Core Web Vitals metrics',
    'LCP p75 (ms)',
    'LCP Rating',
    'INP p75 (ms)',
    'INP Rating',
    'CLS p75',
    'CLS Rating',
  ]
  const rows = result.value.results.map(r => [
    r.url,
    r.scope === 'url'
      ? 'URL field data'
      : r.scope === 'origin'
        ? 'Origin field data'
        : 'Field data unavailable',
    r.source?.url ?? '',
    result.value!.device,
    r.assessment._tag,
    String(r.assessment.goodMetricCount),
    String(r.assessment.measuredMetricCount),
    r.lcp
      ? String(r.lcp.p75)
      : '',
    r.lcp
      ? ratingLabel(r.lcp.rating)
      : '',
    r.inp
      ? String(r.inp.p75)
      : '',
    r.inp
      ? ratingLabel(r.inp.rating)
      : '',
    r.cls
      ? String(r.cls.p75)
      : '',
    r.cls
      ? ratingLabel(r.cls.rating)
      : '',
  ])
  const csv = serializeCsv(header, rows)
  downloadFile(csv, `bulk-core-web-vitals-${result.value.device}.csv`, 'text/csv;charset=utf-8')
}

function exportJson() {
  if (!result.value)
    return
  downloadFile(
    JSON.stringify(result.value, null, 2),
    `bulk-core-web-vitals-${result.value.device}.json`,
    'application/json',
  )
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Bulk Core Web Vitals"
      accent="Checker"
      description="Check Chrome UX Report (CrUX) LCP, INP, and CLS field data for up to 10 URLs at once."
      color="emerald"
    />

    <ToolCard icon="i-carbon-grid" title="Bulk CrUX Field Lookup" subtitle="Up to 10 URLs" color="emerald" max-width="max-w-5xl">
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-4" @submit.prevent="runCheck">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label for="bulk-cwv-urls" class="text-sm font-medium text-highlighted">
              URLs (one per line, max 10)
            </label>
            <div class="flex items-center gap-2">
              <UButton
                type="button"
                size="sm"
                variant="ghost"
                color="neutral"
                icon="i-carbon-paste"
                class="min-h-11"
                :disabled="loading"
                @click="pasteFromClipboard"
              >
                Paste
              </UButton>
              <UButton
                type="button"
                size="sm"
                variant="ghost"
                color="neutral"
                class="min-h-11"
                :disabled="loading"
                @click="loadSampleUrls"
              >
                Load sample
              </UButton>
            </div>
          </div>

          <UTextarea
            id="bulk-cwv-urls"
            v-model="urlInput"
            :rows="5"
            size="md"
            placeholder="https://example.com/&#10;https://example.com/pricing&#10;https://example.com/docs"
            class="w-full"
            :disabled="loading"
          />

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <ToolDeviceToggle v-model="device" show-labels :disabled="loading" />
              <span class="font-mono text-xs text-muted tabular-nums">
                {{ parsedCount }} / 10 URLs
              </span>
            </div>

            <UButton
              type="submit"
              size="lg"
              color="primary"
              :loading="loading"
              :disabled="parsedCount === 0 || loading"
              class="min-h-11 justify-center"
            >
              Check Core Web Vitals
            </UButton>
          </div>
        </form>
      </div>

      <ToolError :error="error" />

      <div v-if="result" class="divide-y divide-default">
        <!-- Source + Summary Strip -->
        <div class="p-4 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span class="font-mono">
              Chrome UX Report (CrUX) · {{ result.device === 'desktop' ? 'Desktop' : 'Mobile' }} · p75 field data
            </span>
            <span v-if="result.collectionPeriod" class="font-mono tabular-nums">
              {{ result.collectionPeriod.start }} to {{ result.collectionPeriod.end }}
            </span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                Checked
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-highlighted tabular-nums">
                {{ result.summary.total }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                Passed assessment
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                {{ result.summary.passedCount }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                Failed assessment
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-rose-700 dark:text-rose-400 tabular-nums">
                {{ result.summary.failedCount }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                URL field data
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-sky-700 dark:text-sky-400 tabular-nums">
                {{ result.summary.urlScopeCount }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                Origin field data
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                {{ result.summary.originScopeCount }}
              </div>
            </div>
          </div>

          <div
            v-if="result.summary.originScopeCount > 0 || result.summary.unavailableCount > 0"
            class="rounded-xl border border-default bg-muted/40 p-3.5 space-y-1 text-xs text-muted"
          >
            <p v-if="result.summary.originScopeCount > 0">
              <strong class="text-highlighted">Origin field data fallback:</strong> Rows marked <em>Origin field data</em> fell below CrUX per-URL traffic thresholds and report origin-wide p75 measurements for the listed origin.
            </p>
            <p v-if="result.summary.unavailableCount > 0">
              <strong class="text-highlighted">Missing CrUX records:</strong> Rows with <em>Field data unavailable</em> lack eligible Chrome traffic for {{ result.device === 'desktop' ? 'Desktop' : 'Mobile' }}. Use <em>Inspect lab metrics</em> for Lighthouse lab results, or scan every route with Unlighthouse.
            </p>
          </div>
        </div>

        <!-- Results Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-default bg-muted/50 text-xs font-semibold text-muted">
                <th class="py-3 px-4">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-highlighted min-h-8"
                    @click="toggleSort('url')"
                  >
                    URL &amp; Scope
                    <UIcon
                      :name="sortColumn === 'url' && sortDirection === 'desc' ? 'i-carbon-caret-down' : 'i-carbon-caret-up'"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </th>
                <th class="py-3 px-4">
                  Core Web Vitals assessment
                </th>
                <th class="py-3 px-4">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-highlighted min-h-8"
                    @click="toggleSort('lcp')"
                  >
                    LCP p75
                    <UIcon
                      :name="sortColumn === 'lcp' && sortDirection === 'asc' ? 'i-carbon-caret-up' : 'i-carbon-caret-down'"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </th>
                <th class="py-3 px-4">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-highlighted min-h-8"
                    @click="toggleSort('inp')"
                  >
                    INP p75
                    <UIcon
                      :name="sortColumn === 'inp' && sortDirection === 'asc' ? 'i-carbon-caret-up' : 'i-carbon-caret-down'"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </th>
                <th class="py-3 px-4">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-highlighted min-h-8"
                    @click="toggleSort('cls')"
                  >
                    CLS p75
                    <UIcon
                      :name="sortColumn === 'cls' && sortDirection === 'asc' ? 'i-carbon-caret-up' : 'i-carbon-caret-down'"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default text-sm">
              <tr v-for="row in sortedRows" :key="row.url" class="hover:bg-muted/30">
                <td class="py-3.5 px-4 align-top max-w-xs">
                  <div class="font-mono text-xs text-highlighted break-all">
                    {{ formatHostPath(row.url) }}
                  </div>
                  <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <UBadge
                      v-if="row.scope === 'url'"
                      size="xs"
                      color="info"
                      variant="subtle"
                    >
                      URL field data
                    </UBadge>
                    <UBadge
                      v-else-if="row.scope === 'origin'"
                      size="xs"
                      color="warning"
                      variant="subtle"
                    >
                      Origin field data
                    </UBadge>
                    <UBadge
                      v-else
                      size="xs"
                      color="neutral"
                      variant="subtle"
                    >
                      Field data unavailable
                    </UBadge>
                    <span v-if="row.scope === 'origin' && row.source" class="text-[11px] font-mono text-muted">
                      {{ row.source.url }}
                    </span>
                  </div>
                  <p v-if="row.error" class="mt-1 text-xs text-rose-700 dark:text-rose-400">
                    {{ row.error }}
                  </p>
                </td>

                <td class="py-3.5 px-4 align-top whitespace-nowrap">
                  <template v-if="row.hasData">
                    <UBadge :color="assessmentColor(row.assessment._tag)" variant="subtle" size="sm">
                      {{ row.assessment._tag === 'Unavailable' ? 'Core Web Vitals assessment unavailable' : row.assessment._tag }}
                    </UBadge>
                    <div class="mt-1 text-xs text-muted tabular-nums">
                      Good Core Web Vitals metrics: {{ row.assessment.goodMetricCount }} of {{ row.assessment.measuredMetricCount }}
                    </div>
                  </template>
                  <template v-else>
                    <div class="space-y-1.5">
                      <span class="text-xs text-muted block">
                        Core Web Vitals assessment unavailable
                      </span>
                      <NuxtLink
                        v-if="!row.error"
                        :to="{ path: '/tools/cwv-checker', query: { url: row.url, strategy: result.device } }"
                        class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Inspect lab metrics
                        <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
                      </NuxtLink>
                    </div>
                  </template>
                </td>

                <td class="py-3.5 px-4 align-top whitespace-nowrap">
                  <div v-if="row.lcp" class="space-y-1">
                    <div class="font-mono font-semibold text-highlighted tabular-nums">
                      {{ row.lcp.displayValue }}
                    </div>
                    <UBadge :color="ratingBadgeColor(row.lcp.rating)" variant="subtle" size="xs">
                      {{ ratingLabel(row.lcp.rating) }}
                    </UBadge>
                  </div>
                  <span v-else class="font-mono text-xs text-dimmed">Unavailable</span>
                </td>

                <td class="py-3.5 px-4 align-top whitespace-nowrap">
                  <div v-if="row.inp" class="space-y-1">
                    <div class="font-mono font-semibold text-highlighted tabular-nums">
                      {{ row.inp.displayValue }}
                    </div>
                    <UBadge :color="ratingBadgeColor(row.inp.rating)" variant="subtle" size="xs">
                      {{ ratingLabel(row.inp.rating) }}
                    </UBadge>
                  </div>
                  <span v-else class="font-mono text-xs text-dimmed">Unavailable</span>
                </td>

                <td class="py-3.5 px-4 align-top whitespace-nowrap">
                  <div v-if="row.cls" class="space-y-1">
                    <div class="font-mono font-semibold text-highlighted tabular-nums">
                      {{ row.cls.displayValue }}
                    </div>
                    <UBadge :color="ratingBadgeColor(row.cls.rating)" variant="subtle" size="xs">
                      {{ ratingLabel(row.cls.rating) }}
                    </UBadge>
                  </div>
                  <span v-else class="font-mono text-xs text-dimmed">Unavailable</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Export actions -->
        <div class="px-4 sm:px-6 py-3 bg-muted/40 flex flex-wrap items-center gap-2">
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-carbon-download"
            class="min-h-11"
            @click="exportCsv"
          >
            Export CSV
          </UButton>
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-carbon-code"
            class="min-h-11"
            @click="exportJson"
          >
            Export JSON
          </UButton>
        </div>
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-grid"
        message="Paste up to 10 URLs to check field Core Web Vitals"
        hint="Checks URL field data first and falls back to Origin field data when needed."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback tool-id="bulk-core-web-vitals" :ready="!!result" :has-error="!!error" :context="{ device, urlCount: result?.summary.total ?? 0, hasError: !!error }" />
        <ToolFaq :faqs="faqs" color="emerald" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted mb-2">
            Run site-wide Lighthouse lab audits without a 10-URL cap
          </h2>
          <p class="text-sm sm:text-base text-muted mb-5 max-w-2xl">
            Unlighthouse discovers routes from your sitemap and crawls every page locally or in CI.
          </p>
          <div class="rounded-lg bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] border border-default p-4 mb-5 font-mono text-sm overflow-x-auto">
            <span class="text-emerald-400 font-bold">$</span>
            <span class="text-[var(--ul-chalk)]"> npx unlighthouse@beta</span>
            <span class="text-amber-400"> --site</span>
            <span class="text-sky-400"> example.com</span>
          </div>
          <div class="flex flex-wrap gap-3">
            <UButton to="/v1/guide/getting-started/installation" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
              Get started with Unlighthouse
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="outline" color="neutral" size="lg" class="min-h-11">
              Core Web Vitals guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
