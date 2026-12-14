<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { FieldSource } from '~~/shared/field-assessment'
import type { CWVHistoryResponse } from '../../../server/api/tools/cwv-history.post'
import type { CruxTrendSeries } from '../../components/ToolCruxTrendChart.vue'
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import type { CruxRating, MetricKey } from '../../utils/crux'
import { assessFieldCoreWebVitals } from '~~/shared/field-assessment'
import {
  cwvMetrics,
  formatCruxMetricValue,
  formatCruxRatingLabel,
  getCruxRatingIcon,
  getMetricRating,
  metricDefinitions,
  ratingColors,
} from '../../utils/crux'
import { serializeCsv } from '../../utils/csv'
import { readToolQueryValue } from '../../utils/tool-url'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-chart-bar',
    ariaLabel: 'Core Web Vitals History',
  },
})

const faqs = [
  {
    question: 'What is Core Web Vitals history data?',
    answer: 'The Chrome UX Report (CrUX) stores 25 weeks of eligible real-user field data for sites with sufficient traffic. Historical trends show how LCP, CLS, and INP change across deployments so you can verify fixes or spot regressions.',
  },
  {
    question: 'Where does this historical performance data come from?',
    answer: 'Historical data comes from the Chrome UX Report (CrUX), Google\'s dataset of eligible Chrome user experiences. Each data point reports the 75th percentile (p75) over a 28-day rolling window.',
  },
  {
    question: 'Why don\'t I see historical data for my site?',
    answer: 'CrUX only includes sites with sufficient eligible Chrome traffic. New domains, low-traffic pages, or sites visited primarily outside Chrome show Field data unavailable. Origin field data aggregates all pages and requires less traffic per page than URL field data.',
  },
  {
    question: 'What can I learn from Core Web Vitals trends?',
    answer: 'Trends let you correlate field regressions with deployments, verify optimizations over time, compare mobile and desktop populations, and spot traffic or seasonal shifts.',
  },
  {
    question: 'How often is CrUX historical data updated?',
    answer: 'CrUX history updates weekly with a new 28-day rolling window. Each point shows the 75th percentile for that window, so changes deployed today show up gradually over 1 to 4 weeks.',
  },
]

useToolSeo({
  title: 'Core Web Vitals History: 25-Week CrUX Performance Trends',
  description: 'Track 25 weeks of Chrome UX Report (CrUX) field LCP, CLS, and INP trends for any origin or URL.',
  faqs,
})

const { trackUse } = useToolTracking('cwv-history')

const loadingMessage = 'Fetching 25 weeks of CrUX history...'

type Mode = 'origin' | 'url'
const cruxHistoryMetrics: MetricKey[] = ['lcp', 'cls', 'inp', 'fcp', 'ttfb']

interface HistoryItem {
  date: string
  collectionStart: string
  collectionEnd: string
  cls75?: number
  lcp75?: number
  inp75?: number
  fcp75?: number
  ttfb75?: number
  lcpGood?: number
  lcpNeedsImprovement?: number
  lcpPoor?: number
  clsGood?: number
  clsNeedsImprovement?: number
  clsPoor?: number
  inpGood?: number
  inpNeedsImprovement?: number
  inpPoor?: number
  fcpGood?: number
  fcpNeedsImprovement?: number
  fcpPoor?: number
  ttfbGood?: number
  ttfbNeedsImprovement?: number
  ttfbPoor?: number
  [key: string]: string | number | undefined
}

const route = useRoute()
const urlInput = ref('')
const mode = ref<Mode>('origin')
const formFactor = ref<FormFactor>('PHONE')
const { device: deviceToggle } = useFormFactorBridge(formFactor)
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<CWVHistoryResponse>('cwv-history', {
  title: 'CWV History',
  path: '/tools/cwv-history',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const selectedMetric = ref<MetricKey>('lcp')

onMounted(() => {
  const queryDevice = readToolQueryValue(route.query.device) || readToolQueryValue(route.query.strategy)
  if (queryDevice === 'desktop' || queryDevice === 'mobile')
    deviceToggle.value = queryDevice
})

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: {
    mode: mode as Ref<string>,
  },
  onReady: () => lookup(),
})
syncParam('mode', mode as Ref<string>, 'origin')
syncParam('device', deviceToggle as unknown as Ref<string>, 'mobile')

function lookup() {
  if (!urlInput.value.trim() || loading.value)
    return

  runBg(
    () => $fetch<CWVHistoryResponse>('/api/tools/cwv-history', {
      method: 'POST',
      body: {
        url: urlInput.value,
        mode: mode.value,
        formFactor: formFactor.value,
      },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

function tryOriginScope() {
  mode.value = 'origin'
  lookup()
}

const latestData = computed<HistoryItem | null>(() => {
  if (!result.value?.history?.length)
    return null
  return (result.value.history.at(-1) as unknown as HistoryItem) || null
})

const assessment = computed(() => assessFieldCoreWebVitals({
  lcp: latestData.value?.lcp75,
  cls: latestData.value?.cls75,
  inp: latestData.value?.inp75,
}))

const fieldSource = computed<FieldSource | null>(() => {
  const snapshot = result.value
  const latest = latestData.value
  if (!snapshot || !latest)
    return null
  const scope = snapshot.key?.url
    ? 'url'
    : snapshot.mode
  return {
    provider: 'CrUX',
    scope,
    url: snapshot.key?.url || snapshot.key?.origin || snapshot.url,
    device: snapshot.formFactor === 'PHONE'
      ? 'mobile'
      : snapshot.formFactor === 'TABLET'
        ? 'tablet'
        : snapshot.formFactor === 'ALL_FORM_FACTORS'
          ? 'all'
          : 'desktop',
    collectionPeriod: { _tag: 'Dates', start: latest.collectionStart, end: latest.collectionEnd },
  }
})

const currentMetrics = computed(() => {
  if (!latestData.value)
    return []
  return cwvMetrics.map((key) => {
    const p75Key = `${key}75` as keyof HistoryItem
    const value = latestData.value![p75Key] as number | undefined
    const rating = value !== undefined
      ? getMetricRating(key, value)
      : null
    const def = metricDefinitions[key]
    return {
      key,
      abbr: def.abbr,
      name: def.name,
      value,
      displayValue: formatCruxMetricValue(key, value),
      rating,
      good: def.good,
      poor: def.poor,
      learnMoreUrl: def.learnMoreUrl,
    }
  })
})

const supportingMetrics = computed(() => {
  if (!latestData.value)
    return []
  return (['fcp', 'ttfb'] as MetricKey[]).map((key) => {
    const p75Key = `${key}75` as keyof HistoryItem
    const value = latestData.value![p75Key] as number | undefined
    const rating = value !== undefined
      ? getMetricRating(key, value)
      : null
    const def = metricDefinitions[key]
    return {
      key,
      abbr: def.abbr,
      name: def.name,
      value,
      displayValue: formatCruxMetricValue(key, value),
      rating,
    }
  })
})

function getHistogram(metric: MetricKey): { good: number, needsImprovement: number, poor: number } | null {
  if (!latestData.value)
    return null
  const goodKey = `${metric}Good` as keyof HistoryItem
  const niKey = `${metric}NeedsImprovement` as keyof HistoryItem
  const poorKey = `${metric}Poor` as keyof HistoryItem
  const good = latestData.value[goodKey] as number | undefined
  const needsImprovement = latestData.value[niKey] as number | undefined
  const poor = latestData.value[poorKey] as number | undefined
  if (good === undefined)
    return null
  return {
    good: Math.round((good || 0) * 100),
    needsImprovement: Math.round((needsImprovement || 0) * 100),
    poor: Math.round((poor || 0) * 100),
  }
}

const trendSeries = computed<CruxTrendSeries[]>(() => {
  const snapshot = result.value
  if (!snapshot?.history?.length)
    return []
  const metric = selectedMetric.value
  const p75Key = `${metric}75` as keyof HistoryItem
  const points = (snapshot.history as unknown as HistoryItem[]).map((item) => {
    const raw = item[p75Key]
    const value = typeof raw === 'number' && Number.isFinite(raw)
      ? (metric === 'cls'
          ? raw
          : (raw > 0
              ? raw
              : null))
      : null
    return {
      date: item.date,
      value,
    }
  })
  if (!points.some(p => p.value !== null))
    return []
  return [
    {
      label: snapshot.url.replace(/^https?:\/\//, '').replace(/\/$/, ''),
      color: 'var(--ul-spark-cyan, #0EA5E9)',
      points,
    },
  ]
})

const selectedMetricDef = computed(() => metricDefinitions[selectedMetric.value])

const trendExportFilename = computed(() => {
  const host = (result.value?.url || 'site').replace(/^https?:\/\//, '').split('/')[0] || 'site'
  return `cwv-history-${selectedMetric.value}-${host}-${deviceToggle.value}.csv`
})

const fullHistoryCsv = computed(() => {
  const history = result.value?.history as unknown as HistoryItem[] | undefined
  if (!history?.length)
    return ''
  const headers = [
    'Date',
    'Window Start',
    'Window End',
    'LCP p75 (ms)',
    'CLS p75',
    'INP p75 (ms)',
    'FCP p75 (ms)',
    'TTFB p75 (ms)',
  ]
  const rows = history.map(h => [
    h.date,
    h.collectionStart,
    h.collectionEnd,
    h.lcp75 !== undefined
      ? String(h.lcp75)
      : '',
    h.cls75 !== undefined
      ? String(h.cls75)
      : '',
    h.inp75 !== undefined
      ? String(h.inp75)
      : '',
    h.fcp75 !== undefined
      ? String(h.fcp75)
      : '',
    h.ttfb75 !== undefined
      ? String(h.ttfb75)
      : '',
  ])
  return serializeCsv(headers, rows)
})

const markdownSummary = computed(() => {
  const snapshot = result.value
  const latest = latestData.value
  if (!snapshot || !latest)
    return ''
  const lines = [
    `### CrUX 25-Week History: ${snapshot.url}`,
    '',
    `- **Scope**: ${snapshot.mode === 'url'
      ? 'URL'
      : 'Origin'} (${deviceToggle.value})`,
    `- **Latest window**: ${latest.collectionStart} to ${latest.collectionEnd}`,
    `- **Core Web Vitals assessment**: ${assessment.value._tag} (${assessment.value.goodMetricCount} of ${assessment.value.measuredMetricCount} good)`,
    '',
    '| Metric | Latest p75 | Rating |',
    '| --- | --- | --- |',
  ]
  for (const key of cruxHistoryMetrics) {
    const val = latest[`${key}75` as keyof HistoryItem] as number | undefined
    const rating = val !== undefined
      ? formatCruxRatingLabel(getMetricRating(key, val))
      : 'Unavailable'
    lines.push(`| ${metricDefinitions[key].abbr} | ${formatCruxMetricValue(key, val)} | ${rating} |`)
  }
  return lines.join('\n')
})

const cwvCheckerLink = computed(() => {
  const target = (result.value?.url || urlInput.value).trim()
  if (!target)
    return '/tools/cwv-checker'
  return {
    path: '/tools/cwv-checker',
    query: {
      url: target,
      strategy: deviceToggle.value === 'desktop'
        ? 'desktop'
        : 'mobile',
    },
  }
})

const compareLink = computed(() => {
  const target = (result.value?.url || urlInput.value).trim()
  if (!target)
    return '/tools/cwv-compare'
  return {
    path: '/tools/cwv-compare',
    query: {
      sites: target,
      ...(deviceToggle.value === 'desktop'
        ? { device: 'desktop' }
        : {}),
    },
  }
})

const nextLinks: ToolNextLinkItem[] = [
  {
    id: 'cwv-checker',
    label: 'Core Web Vitals Checker',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-meter',
  },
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
    id: 'ttfb-checker',
    label: 'TTFB Checker',
    to: '/tools/ttfb-checker',
    icon: 'i-carbon-time',
  },
]

const nullRating = {
  bg: 'bg-muted/60',
  border: 'border-default',
  text: 'text-muted',
  badge: 'bg-zinc-500',
} as const

function getRating(rating: CruxRating | null | undefined) {
  return rating
    ? ratingColors[rating]
    : nullRating
}
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="sky" />

    <ToolPageHero
      title="Core Web Vitals"
      accent="History"
      description="Track Core Web Vitals trends over time with 25 weeks of real Chrome user data."
      color="sky"
    />

    <ToolCard icon="i-carbon-chart-bar" title="CrUX Historical Data" color="sky">
      <template #header-extra>
        <UPopover>
          <button
            type="button"
            class="inline-flex items-center justify-center min-w-11 min-h-11 -my-3 rounded-full text-muted hover:text-highlighted hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label="About Chrome UX Report field data"
          >
            <UIcon name="i-carbon-help" class="w-4 h-4" />
          </button>
          <template #content>
            <div class="p-4 max-w-xs space-y-2.5 text-xs text-muted">
              <p class="font-semibold text-highlighted">
                About CrUX field data
              </p>
              <p>
                Chrome UX Report (CrUX) reports field data from eligible Chrome users. It differs from Lighthouse lab data:
              </p>
              <ul class="list-disc list-inside space-y-1">
                <li>Reflects real user devices and networks</li>
                <li>Uses a 28-day rolling window</li>
                <li>Requires minimum Chrome traffic</li>
              </ul>
              <NuxtLink to="/learn-lighthouse/core-web-vitals" class="inline-block text-primary hover:underline font-medium">
                Lab vs field data guide →
              </NuxtLink>
            </div>
          </template>
        </UPopover>
      </template>

      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-4" @submit.prevent="lookup">
          <UInput
            v-model="urlInput"
            placeholder="Enter domain or URL (e.g., example.com)"
            size="lg"
            class="w-full"
            icon="i-carbon-globe"
            :disabled="loading"
          />

          <div class="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center sm:justify-between">
            <!-- Mode toggle -->
            <div class="flex items-center gap-2 w-full sm:w-auto">
              <span class="text-xs text-muted font-medium">Scope:</span>
              <div class="inline-flex rounded-lg border border-default p-0.5 bg-muted">
                <button
                  type="button"
                  class="min-h-11 sm:min-h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer"
                  :class="[mode === 'origin' ? 'bg-elevated text-highlighted shadow-xs' : 'text-muted hover:text-highlighted']"
                  :disabled="loading"
                  @click="mode = 'origin'"
                >
                  Origin
                </button>
                <button
                  type="button"
                  class="min-h-11 sm:min-h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer"
                  :class="[mode === 'url' ? 'bg-elevated text-highlighted shadow-xs' : 'text-muted hover:text-highlighted']"
                  :disabled="loading"
                  @click="mode = 'url'"
                >
                  URL
                </button>
              </div>
            </div>

            <!-- Device toggle -->
            <div class="flex items-center gap-2 w-full sm:w-auto">
              <span class="text-xs text-muted font-medium">Device:</span>
              <ToolDeviceToggle v-model="deviceToggle" :disabled="loading" />
            </div>

            <UButton
              type="submit"
              size="lg"
              :disabled="!urlInput.trim() || loading"
              :loading="loading"
              color="primary"
              class="w-full sm:w-auto"
            >
              Look Up History
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="sky" :started-at="startedAt" expected="Usually under 10 seconds." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- No Data State -->
      <div v-if="result && !result.hasData" class="p-6 sm:p-8 space-y-6">
        <div class="text-center max-w-md mx-auto">
          <UIcon name="i-carbon-warning-alt" class="w-8 h-8 text-amber-700 dark:text-amber-400 mx-auto mb-3" aria-hidden="true" />
          <h2 class="text-lg font-semibold text-highlighted mb-2">
            Field Data Unavailable
          </h2>
          <p class="text-sm text-muted mb-4">
            This {{ mode === 'origin' ? 'origin' : 'URL' }} does not have enough eligible Chrome traffic to appear in the CrUX dataset.
          </p>
          <div class="text-left bg-muted/60 rounded-xl p-4 mb-5">
            <p class="text-xs font-medium text-default mb-2">
              Common reasons:
            </p>
            <ul class="text-xs text-muted space-y-1">
              <li class="flex items-start gap-2">
                <UIcon name="i-carbon-subtract" class="w-3 h-3 mt-0.5 shrink-0" />
                New website (less than 28 days old)
              </li>
              <li class="flex items-start gap-2">
                <UIcon name="i-carbon-subtract" class="w-3 h-3 mt-0.5 shrink-0" />
                Low traffic volume for this specific URL
              </li>
              <li class="flex items-start gap-2">
                <UIcon name="i-carbon-subtract" class="w-3 h-3 mt-0.5 shrink-0" />
                Site restricts Chrome telemetry collection
              </li>
            </ul>
          </div>
          <div class="flex flex-wrap gap-2 justify-center">
            <UButton
              v-if="mode === 'url'"
              type="button"
              color="primary"
              size="sm"
              class="min-h-11 sm:min-h-8 cursor-pointer"
              @click="tryOriginScope"
            >
              Try Origin scope
            </UButton>
            <UButton
              :to="cwvCheckerLink"
              variant="outline"
              size="sm"
              class="min-h-11 sm:min-h-8"
            >
              Inspect lab metrics
            </UButton>
          </div>
        </div>

        <ToolCliCommand
          :site="result.url || urlInput"
          label="Run lab scans on every route"
          description="Use Unlighthouse CLI to audit pages that do not have CrUX field traffic yet."
        />
      </div>

      <!-- Results -->
      <div v-if="result?.hasData && latestData" class="p-4 sm:p-6 space-y-8">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              :to="compareLink"
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-carbon-compare"
              class="min-h-11 sm:min-h-8"
            >
              Compare with competitor
            </UButton>
          </div>
          <ToolActionBar
            :markdown="markdownSummary"
            markdown-label="Copy Markdown"
            :json-data="result"
            json-filename="cwv-history.json"
            :csv-content="fullHistoryCsv"
            :csv-filename="`cwv-history-all-${deviceToggle}.csv`"
          />
        </div>

        <ToolFieldAssessment :assessment="assessment" :source="fieldSource" />

        <!-- CWV Metric Cards -->
        <div>
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-flash" class="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h2 class="text-lg font-semibold text-highlighted">
              Core Web Vitals (p75)
            </h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              v-for="(metric, idx) in currentMetrics"
              :key="metric.key"
              v-motion="{}"
              :initial="{ opacity: 0, y: 20 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.3, delay: idx * 0.1 }"
              class="relative p-5 rounded-xl border-2 text-center cursor-pointer transition-all"
              :class="[
                getRating(metric.rating).bg,
                getRating(metric.rating).border,
                selectedMetric === metric.key ? 'ring-2 ring-sky-500 ring-offset-2 dark:ring-offset-zinc-950' : '',
              ]"
              @click="selectedMetric = metric.key"
            >
              <div class="text-xs font-medium text-muted mb-1">
                {{ metric.abbr }}
              </div>
              <div class="text-3xl font-bold font-mono tabular-nums mb-2" :class="getRating(metric.rating).text">
                {{ metric.displayValue }}
              </div>
              <UIcon
                v-if="metric.rating"
                :name="getCruxRatingIcon(metric.rating)"
                class="w-6 h-6 mx-auto mb-1"
                :class="getRating(metric.rating).text"
              />
              <div class="text-xs font-medium" :class="getRating(metric.rating).text">
                {{ metric.rating ? formatCruxRatingLabel(metric.rating) : 'N/A' }}
              </div>

              <!-- Field histogram -->
              <div v-if="getHistogram(metric.key)" class="mt-3 h-2 rounded-full overflow-hidden flex">
                <div
                  class="bg-emerald-500"
                  :style="{ width: `${getHistogram(metric.key)!.good}%` }"
                />
                <div
                  class="bg-amber-500"
                  :style="{ width: `${getHistogram(metric.key)!.needsImprovement}%` }"
                />
                <div
                  class="bg-rose-500"
                  :style="{ width: `${getHistogram(metric.key)!.poor}%` }"
                />
              </div>
              <div v-if="getHistogram(metric.key)" class="mt-1 flex justify-between text-[10px] font-mono tabular-nums text-muted">
                <span>{{ getHistogram(metric.key)!.good }}% good</span>
                <span>{{ getHistogram(metric.key)!.poor }}% poor</span>
              </div>

              <!-- Threshold info -->
              <div class="text-[10px] text-muted mt-2 font-mono">
                Good: ≤{{ metric.good }}{{ metric.key === 'cls' ? '' : 'ms' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Trend Chart -->
        <div v-if="Boolean(result.history?.length)" class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-chart-bar" class="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h2 class="text-lg font-semibold text-highlighted">
                {{ result.history!.length }}-Week Trend
              </h2>
            </div>
            <div class="flex gap-1 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1">
              <button
                v-for="m in cruxHistoryMetrics"
                :key="m"
                type="button"
                class="min-h-11 sm:min-h-8 px-2.5 rounded text-xs font-mono font-medium transition-colors whitespace-nowrap cursor-pointer"
                :class="selectedMetric === m
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'text-muted hover:text-highlighted hover:bg-muted'"
                @click="selectedMetric = m"
              >
                {{ metricDefinitions[m].abbr }}
              </button>
            </div>
          </div>

          <ToolCruxTrendChart
            :series="trendSeries"
            :unit="selectedMetric === 'cls' ? 'score' : 'ms'"
            :thresholds="{ good: selectedMetricDef.good, poor: selectedMetricDef.poor }"
            :metric-label="`${selectedMetricDef.abbr} (${selectedMetricDef.name})`"
            :export-filename="trendExportFilename"
          />
        </div>

        <!-- Supporting Metrics -->
        <div v-if="supportingMetrics.some(m => m.value !== undefined)">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-chemistry" class="w-5 h-5 text-muted" aria-hidden="true" />
            <h2 class="text-lg font-semibold text-highlighted">
              Supporting Metrics
            </h2>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div
              v-for="metric in supportingMetrics"
              :key="metric.key"
              class="p-4 rounded-xl border cursor-pointer transition-all"
              :class="[
                getRating(metric.rating).bg,
                getRating(metric.rating).border,
                selectedMetric === metric.key ? 'ring-2 ring-sky-500 ring-offset-2 dark:ring-offset-zinc-950' : '',
              ]"
              @click="selectedMetric = metric.key"
            >
              <div class="text-xs font-medium text-muted mb-1">
                {{ metric.abbr }}
              </div>
              <div class="text-xl font-bold font-mono tabular-nums" :class="getRating(metric.rating).text">
                {{ metric.displayValue }}
              </div>
              <div class="text-[10px] text-muted mt-1">
                {{ metric.name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Next Tool Links -->
        <ToolNextLinks
          current-tool-id="cwv-history"
          :url="result.url"
          :strategy="deviceToggle === 'desktop' ? 'desktop' : 'mobile'"
          :links="nextLinks"
        />

        <!-- CLI Command -->
        <ToolCliCommand
          :site="result.url"
          label="Pair field trends with site-wide lab audits"
          description="CrUX shows real Chrome users. Run Unlighthouse CLI to test every route in Lighthouse."
        />
      </div>

      <ToolEmptyState v-if="!result && !loading && !error" icon="i-carbon-chart-bar" message="Enter a domain to view CrUX history" hint="Tracks real Chrome user data over 25 weeks" />
    </ToolCard>

    <!-- Feedback, FAQ & Related Resources -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback
          tool-id="cwv-history"
          :ready="!!result"
          :has-error="Boolean(error)"
          :context="{ url: urlInput, mode, formFactor }"
        />

        <ToolFaq :faqs="faqs" color="sky" />

        <!-- Related Resources -->
        <div class="mt-12 text-center">
          <h2 class="text-sm font-semibold text-highlighted mb-4">
            Optimize Your Core Web Vitals
          </h2>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/learn-lighthouse/core-web-vitals" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Full Guide
            </UButton>
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-carbon-image" class="w-4 h-4 mr-1" />
              Fix LCP
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="ghost" size="sm">
              <UIcon name="i-carbon-fit-to-screen" class="w-4 h-4 mr-1" />
              Fix CLS
            </UButton>
            <UButton to="/learn-lighthouse/inp" variant="ghost" size="sm">
              <UIcon name="i-carbon-touch-interaction" class="w-4 h-4 mr-1" />
              Fix INP
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
