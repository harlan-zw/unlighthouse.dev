<script setup lang="ts">
import type { CWVCompareResponse, SiteComparison } from '../../../server/api/tools/cwv-compare.post'
import type { CruxTrendSeries } from '../../components/ToolCruxTrendChart.vue'
import type { MetricKey } from '../../utils/crux'
import { useUrlSearchParams, watchDebounced } from '@vueuse/core'
import {
  cwvMetrics,
  formatCruxMetricValue,
  getMetricRating,
  metricDefinitions,
  ratingColors,
} from '../../utils/crux'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-compare',
    ariaLabel: 'Core Web Vitals Comparison',
  },
})

const faqs = [
  {
    question: 'What data is being compared?',
    answer: 'This tool compares Origin field data from the Chrome UX Report (CrUX) over a 28-day rolling window for eligible Chrome users. Each metric shows the 75th percentile (p75) value alongside its field histogram.',
  },
  {
    question: 'Why is there no data for a site?',
    answer: 'Origins need sufficient eligible Chrome traffic over the 28-day window to appear in the Chrome UX Report (CrUX). New domains, low-traffic origins, or sites that restrict telemetry show Field data unavailable.',
  },
  {
    question: 'Why does this tool compare origin field data instead of URL field data?',
    answer: 'Origin field data aggregates eligible Chrome visits across every page under one scheme, host, and port. URL field data measures one exact page and often falls back to origin data when a page has low traffic. Comparing origins keeps every site in the table on the same scope.',
  },
  {
    question: 'How is the leader determined?',
    answer: 'For each metric, the origin with the lowest p75 metric value leads. The overall summary prioritizes the count of Good Core Web Vitals metrics (for example, 3 of 3), then combined metric values.',
  },
  {
    question: 'Can I share this comparison?',
    answer: 'Yes. The URL query parameters update as you enter sites and switch devices. Copy the share link or copy the Markdown table for a pull request or report.',
  },
]

useToolSeo({
  title: 'Core Web Vitals Compare: Benchmark Sites with CrUX Data',
  description: 'Compare Chrome UX Report (CrUX) origin field data across 2 to 4 sites. Inspect p75 LCP, CLS, and INP values, field histograms, and 25-week trends.',
  faqs,
})

const { trackUse } = useToolTracking('cwv-compare')

const params = useUrlSearchParams<Record<string, string | undefined>>('history')

const DOMAIN_RE = /^(?:https?:\/\/)?(?:www\.)?([^/]+)/i
const cruxCompareMetrics: MetricKey[] = ['lcp', 'cls', 'inp', 'fcp', 'ttfb']

const urls = ref<string[]>(['', ''])
const formFactor = ref<FormFactor>('PHONE')
const { device: deviceToggle } = useFormFactorBridge(formFactor)
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<CWVCompareResponse>('cwv-compare', {
  title: 'CWV Compare',
  path: '/tools/cwv-compare',
})
const loadingContainerRef = ref<HTMLElement | null>(null)
const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const selectedTrendMetric = ref<MetricKey>('lcp')

onMounted(() => {
  const sitesParam = params.sites
  const deviceParam = params.device

  if (deviceParam === 'desktop')
    formFactor.value = 'DESKTOP'

  if (sitesParam) {
    const parsed = sitesParam.split(',').map(s => s.trim()).filter(Boolean)
    if (parsed.length >= 2) {
      urls.value = parsed.slice(0, 4)
      compare()
    }
    else if (parsed.length === 1) {
      urls.value = [parsed[0]!, '']
    }
  }
})

watchDebounced(
  urls,
  (newUrls) => {
    const validUrls = newUrls.filter(u => u.trim())
    params.sites = validUrls.length >= 2
      ? validUrls.join(',')
      : undefined
  },
  { debounce: 500, deep: true },
)

watch(formFactor, (newFactor) => {
  params.device = newFactor === 'DESKTOP'
    ? 'desktop'
    : undefined
})

function addUrl() {
  if (urls.value.length < 4)
    urls.value.push('')
}

function removeUrl(index: number) {
  if (urls.value.length > 2)
    urls.value.splice(index, 1)
}

function loadSampleComparison() {
  urls.value = ['nuxt.com', 'astro.build', 'nextjs.org']
}

function compare() {
  const validUrls = urls.value.filter(u => u.trim())
  if (validUrls.length < 2 || loading.value)
    return

  runBg(
    () => $fetch<CWVCompareResponse>('/api/tools/cwv-compare', {
      method: 'POST',
      body: {
        urls: validUrls,
        formFactor: formFactor.value,
        includeHistory: true,
      },
    }),
    validUrls.join(', '),
    () => trackUse(),
  )
}

function getMetricValue(comp: SiteComparison, metric: MetricKey): number | undefined {
  return comp.current?.[metric]?.p75
}

function getMetricHistogram(comp: SiteComparison, metric: MetricKey) {
  const data = comp.current?.[metric]
  if (!data)
    return null
  return {
    good: Math.round(data.good * 100),
    needsImprovement: Math.round(data.needsImprovement * 100),
    poor: Math.round(data.poor * 100),
  }
}

function isWinner(comp: SiteComparison, metric: MetricKey): boolean {
  return result.value?.winners[metric] === comp.url
}

function isOverallWinner(comp: SiteComparison): boolean {
  return result.value?.winners.overall === comp.url
}

const siteColors = [
  {
    stroke: '#F59E0B',
    class: 'text-amber-500',
    bg: 'bg-amber-500',
  },
  {
    stroke: '#0EA5E9',
    class: 'text-sky-500',
    bg: 'bg-sky-500',
  },
  {
    stroke: '#F43F5E',
    class: 'text-rose-500',
    bg: 'bg-rose-500',
  },
  {
    stroke: '#10B981',
    class: 'text-emerald-500',
    bg: 'bg-emerald-500',
  },
]

const selectedTrendDef = computed(() => metricDefinitions[selectedTrendMetric.value])

const hasTrendHistory = computed(() =>
  Boolean(result.value?.comparisons.some(site => Boolean(site.history?.length))),
)

const trendSeries = computed<CruxTrendSeries[]>(() => {
  if (!result.value)
    return []

  const metric = selectedTrendMetric.value
  const p75Key = `${metric}75` as const

  const sitesWithHistory = result.value.comparisons
    .map((site, idx) => ({ site, idx }))
    .filter(({ site }) => Boolean(site.history?.length))

  if (!sitesWithHistory.length)
    return []

  const series: CruxTrendSeries[] = sitesWithHistory.map(({ site, idx }) => {
    const points = (site.history ?? []).map((entry) => {
      const raw = (entry as unknown as Record<string, number | undefined>)[p75Key]
      const value = typeof raw === 'number' && Number.isFinite(raw)
        ? (metric === 'cls'
            ? raw
            : (raw > 0
                ? raw
                : null))
        : null
      return {
        date: entry.date,
        value,
      }
    })
    return {
      label: getDomain(site.url),
      color: siteColors[idx % siteColors.length]!.stroke,
      points,
    }
  })

  return series.some(s => s.points.some(p => p.value !== null))
    ? series
    : []
})

const trendExportFilename = computed(() => {
  return `cwv-compare-${selectedTrendMetric.value}-${deviceToggle.value}.csv`
})

const markdownComparisonTable = computed(() => {
  const snapshot = result.value
  if (!snapshot)
    return ''

  const period = snapshot.collectionPeriod
    ? `${formatCollectionDate(snapshot.collectionPeriod.start)} to ${formatCollectionDate(snapshot.collectionPeriod.end)}`
    : 'Last 28 days'

  const lines = [
    `### Core Web Vitals Comparison (${deviceToggle.value === 'desktop'
      ? 'Desktop'
      : 'Mobile'}, Origin CrUX p75)`,
    `Collection period: ${period}`,
    '',
    '| Site | Assessment | Good CWV | LCP | INP | CLS | FCP | TTFB |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ]

  for (const comp of snapshot.comparisons) {
    const domain = getDomain(comp.url)
    const winnerMark = isOverallWinner(comp)
      ? ' (Leader)'
      : ''
    if (!comp.hasData) {
      lines.push(`| ${domain} | Unavailable | 0/0 | - | - | - | - | - |`)
      continue
    }
    const assessment = comp.assessment._tag
    const goodCount = `${comp.cwvScore}/${comp.assessment.measuredMetricCount}`
    const lcp = formatCruxMetricValue('lcp', getMetricValue(comp, 'lcp'))
    const inp = formatCruxMetricValue('inp', getMetricValue(comp, 'inp'))
    const cls = formatCruxMetricValue('cls', getMetricValue(comp, 'cls'))
    const fcp = formatCruxMetricValue('fcp', getMetricValue(comp, 'fcp'))
    const ttfb = formatCruxMetricValue('ttfb', getMetricValue(comp, 'ttfb'))
    lines.push(`| ${domain}${winnerMark} | ${assessment} | ${goodCount} | ${lcp} | ${inp} | ${cls} | ${fcp} | ${ttfb} |`)
  }

  return lines.join('\n')
})

function formatCollectionDate(date: string) {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function getDomain(url: string): string {
  const match = url.match(DOMAIN_RE)
  return (match && match[1])
    ? match[1]
    : url
}

function getBarWidth(comp: SiteComparison, metric: MetricKey): number {
  if (!result.value)
    return 0
  const value = getMetricValue(comp, metric)
  if (value === undefined)
    return 0

  const def = metricDefinitions[metric]
  // Scale: 0 = 0%, poor threshold = 80%, max = 100%
  const maxDisplay = def.poor * 1.5
  return Math.min(100, (value / maxDisplay) * 100)
}

function cwvCheckerRouteFor(siteUrl: string) {
  return {
    path: '/tools/cwv-checker',
    query: {
      url: siteUrl,
      strategy: deviceToggle.value === 'desktop'
        ? 'desktop'
        : 'mobile',
    },
  }
}

const supportingMetrics: MetricKey[] = ['fcp', 'ttfb']
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" message="Comparing real-user Core Web Vitals..." :started-at="startedAt" color="amber" />

    <ToolPageHero
      title="Core Web Vitals"
      accent="Compare"
      description="Compare Chrome UX Report (CrUX) origin field data across up to four sites."
      color="amber"
    />

    <ToolCard icon="i-carbon-compare" title="Core Web Vitals Comparison" color="amber" max-width="max-w-5xl">
      <template #header-extra>
        <UPopover>
          <button
            type="button"
            class="inline-flex items-center justify-center min-w-11 min-h-11 sm:min-w-9 sm:min-h-9 -my-2 rounded-full text-muted hover:text-highlighted hover:bg-muted transition-colors cursor-pointer"
            aria-label="About this comparison"
          >
            <UIcon name="i-carbon-help" class="w-4 h-4" />
          </button>
          <template #content>
            <div class="p-4 max-w-xs space-y-2 text-xs text-muted">
              <p class="font-semibold text-highlighted">
                About this comparison
              </p>
              <p>
                Compares Chrome UX Report (CrUX) field data at the 75th percentile (p75) for each metric.
              </p>
              <p>
                The lowest p75 value wins each metric. The overall winner ranks by good Core Web Vitals metrics and combined metric values.
              </p>
            </div>
          </template>
        </UPopover>
        <span class="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
          CrUX
        </span>
      </template>

      <!-- Input Section -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-4" @submit.prevent="compare">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">Enter 2 to 4 domains to compare</span>
            <UButton
              type="button"
              size="xs"
              variant="ghost"
              color="neutral"
              class="min-h-11 sm:min-h-8 cursor-pointer"
              :disabled="loading"
              @click="loadSampleComparison"
            >
              Load sample comparison
            </UButton>
          </div>

          <!-- URL Inputs -->
          <div class="space-y-3">
            <div
              v-for="(url, index) in urls"
              :key="index"
              class="relative group"
            >
              <div class="flex items-center gap-2">
                <div
                  class="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 text-[#07080A]"
                  :class="siteColors[index % siteColors.length]?.bg"
                >
                  {{ index + 1 }}
                </div>
                <UInput
                  v-model="urls[index]"
                  :placeholder="index === 0 ? 'Your site (e.g., mysite.com)' : `Competitor ${index} (e.g., competitor${index}.com)`"
                  size="lg"
                  class="flex-1"
                  icon="i-carbon-globe"
                  :disabled="loading"
                />
                <button
                  v-if="urls.length > 2"
                  type="button"
                  aria-label="Remove site"
                  class="inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg text-muted hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  :disabled="loading"
                  @click="removeUrl(index)"
                >
                  <UIcon name="i-carbon-close" class="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          <!-- Add URL button -->
          <div v-if="urls.length < 4">
            <button
              type="button"
              class="w-full p-3 rounded-xl border border-dashed border-default text-muted hover:border-amber-500/50 hover:text-highlighted transition-colors flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
              :disabled="loading"
              @click="addUrl"
            >
              <UIcon name="i-carbon-add-alt" class="w-5 h-5" />
              Add Competitor ({{ 4 - urls.length }} remaining)
            </button>
          </div>

          <!-- Controls -->
          <div class="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center sm:justify-between pt-2">
            <!-- Device toggle -->
            <div class="flex items-center gap-3">
              <span class="text-xs text-muted font-medium">Device</span>
              <ToolDeviceToggle v-model="deviceToggle" :disabled="loading" show-labels />
            </div>

            <UButton
              type="submit"
              size="lg"
              color="primary"
              icon="i-carbon-play-filled-alt"
              :disabled="urls.filter(u => u.trim()).length < 2 || loading"
              :loading="loading"
              class="w-full sm:w-auto justify-center"
            >
              Start Comparison
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading State -->
      <div v-if="loading" ref="loadingContainerRef">
        <ToolLoadingPill message="Comparing real-user Core Web Vitals..." color="amber" :started-at="startedAt" expected="Usually under 10 seconds." background :hint="`Fetching CrUX metrics for ${urls.filter(u => u.trim()).length} sites.`" />
      </div>

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Results -->
      <div v-if="result && !loading" class="p-4 sm:p-6 space-y-8">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div v-if="result.collectionPeriod" class="text-xs font-mono text-muted">
            <UIcon name="i-carbon-calendar" class="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
            {{ formatCollectionDate(result.collectionPeriod.start) }} to {{ formatCollectionDate(result.collectionPeriod.end) }}
          </div>
          <ToolActionBar
            :markdown="markdownComparisonTable"
            markdown-label="Copy Markdown table"
            :json-data="result"
            json-filename="cwv-compare.json"
          />
        </div>

        <!-- Overall Winner Banner -->
        <div
          v-if="result.winners.overall"
          class="p-5 sm:p-6 rounded-xl border border-amber-500/40 bg-elevated"
        >
          <div class="flex items-center justify-between gap-4 flex-wrap">
            <div class="flex items-center gap-3.5">
              <UIcon name="i-carbon-trophy-filled" class="w-7 h-7 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <div>
                <div class="text-xs font-mono text-muted">
                  Overall leader
                </div>
                <div class="text-xl sm:text-2xl font-bold text-highlighted">
                  {{ getDomain(result.winners.overall) }}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <template v-for="comp in result.comparisons.filter(c => c.url === result!.winners.overall)" :key="comp.url">
                <div class="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-sm font-mono font-semibold tabular-nums">
                  Good Core Web Vitals metrics: {{ comp.cwvScore }} of {{ comp.assessment.measuredMetricCount }}
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- CWV Metric Comparisons -->
        <div class="space-y-6">
          <div class="flex items-center gap-2">
            <UIcon name="i-carbon-flash" class="w-5 h-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h3 class="text-lg font-bold text-highlighted">
              Core Web Vitals
            </h3>
            <span class="text-xs text-muted font-medium">(p75 values)</span>
          </div>

          <div
            v-for="metric in cwvMetrics"
            :key="metric"
            class="relative"
          >
            <div
              v-motion="{}"
              :initial="{ opacity: 0, x: -20 }"
              :animate="{ opacity: 1, x: 0 }"
              :transition="{ duration: 0.3 }"
              class="p-4 sm:p-5 rounded-xl bg-muted/60 border border-default"
            >
              <!-- Metric Header -->
              <div class="flex items-center justify-between mb-4">
                <div class="flex items-center gap-3">
                  <span class="text-lg font-black text-highlighted">{{ metricDefinitions[metric].abbr }}</span>
                  <span class="text-sm text-muted">{{ metricDefinitions[metric].name }}</span>
                </div>
                <div class="text-xs text-muted font-mono">
                  Good: ≤{{ metric === 'cls' ? metricDefinitions[metric].good.toFixed(2) : metricDefinitions[metric].good }}{{ metric === 'cls' ? '' : 'ms' }}
                </div>
              </div>

              <!-- Comparison Bars -->
              <div class="space-y-3">
                <div
                  v-for="(comp, idx) in result.comparisons"
                  :key="comp.url"
                  class="relative"
                >
                  <div class="flex items-center gap-3">
                    <!-- Site indicator -->
                    <div
                      class="w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs font-bold shrink-0 text-[#07080A]"
                      :class="siteColors[idx % siteColors.length]?.bg"
                    >
                      {{ idx + 1 }}
                    </div>

                    <!-- Domain name -->
                    <div class="w-32 sm:w-40 truncate text-sm font-semibold text-default">
                      {{ getDomain(comp.url) }}
                    </div>

                    <!-- Bar container -->
                    <div class="flex-1 relative">
                      <div class="h-8 rounded-lg bg-accented overflow-hidden relative">
                        <!-- Threshold markers -->
                        <div
                          class="absolute top-0 bottom-0 w-px bg-emerald-500 z-10"
                          :style="{ left: `${(metricDefinitions[metric].good / (metricDefinitions[metric].poor * 1.5)) * 100}%` }"
                        />
                        <div
                          class="absolute top-0 bottom-0 w-px bg-rose-500 z-10"
                          :style="{ left: `${(metricDefinitions[metric].poor / (metricDefinitions[metric].poor * 1.5)) * 100}%` }"
                        />

                        <!-- Value bar -->
                        <div
                          v-if="comp.hasData && getMetricValue(comp, metric) !== undefined"
                          class="absolute inset-y-0 left-0 rounded-lg flex items-center justify-end pr-2 transition-all duration-300 motion-reduce:transition-none"
                          :class="[
                            ratingColors[getMetricRating(metric, getMetricValue(comp, metric)!)].badge,
                            isWinner(comp, metric) ? 'ring-2 ring-amber-500 ring-offset-1' : '',
                          ]"
                          :style="{ width: `${getBarWidth(comp, metric)}%` }"
                        >
                          <span class="text-xs font-mono font-bold text-[#07080A] tabular-nums">
                            {{ formatCruxMetricValue(metric, getMetricValue(comp, metric)) }}
                          </span>
                        </div>

                        <!-- No data -->
                        <div v-else class="absolute inset-0 flex items-center justify-center gap-2 text-xs text-muted">
                          <span>Field data unavailable</span>
                          <NuxtLink
                            :to="cwvCheckerRouteFor(comp.url)"
                            class="font-medium text-primary hover:underline"
                          >
                            Run lab test →
                          </NuxtLink>
                        </div>
                      </div>
                    </div>

                    <!-- Winner badge -->
                    <div class="w-8 flex justify-center">
                      <UIcon
                        v-if="isWinner(comp, metric) && comp.hasData"
                        name="i-carbon-trophy-filled"
                        class="w-5 h-5 text-amber-700 dark:text-amber-400"
                      />
                    </div>
                  </div>

                  <!-- Field histogram under bar -->
                  <div v-if="getMetricHistogram(comp, metric)" class="ml-9 sm:ml-[4.5rem] mt-1 flex items-center gap-2">
                    <div class="flex-1 h-1.5 rounded-full overflow-hidden flex">
                      <div
                        class="bg-emerald-500"
                        :style="{ width: `${getMetricHistogram(comp, metric)!.good}%` }"
                      />
                      <div
                        class="bg-amber-500"
                        :style="{ width: `${getMetricHistogram(comp, metric)!.needsImprovement}%` }"
                      />
                      <div
                        class="bg-rose-500"
                        :style="{ width: `${getMetricHistogram(comp, metric)!.poor}%` }"
                      />
                    </div>
                    <span class="text-[10px] font-mono tabular-nums text-muted w-14 text-right">{{ getMetricHistogram(comp, metric)!.good }}% good</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Supporting Metrics -->
        <div class="space-y-4">
          <div class="flex items-center gap-2">
            <UIcon name="i-carbon-chemistry" class="w-5 h-5 text-muted" aria-hidden="true" />
            <h3 class="text-lg font-bold text-highlighted">
              Supporting Metrics
            </h3>
          </div>

          <div class="grid sm:grid-cols-2 gap-4">
            <div
              v-for="metric in supportingMetrics"
              :key="metric"
              class="p-4 rounded-xl bg-muted/60 border border-default"
            >
              <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-highlighted">{{ metricDefinitions[metric].abbr }}</span>
                  <span class="text-xs text-muted">{{ metricDefinitions[metric].name }}</span>
                </div>
              </div>

              <div class="space-y-2">
                <div
                  v-for="(comp, idx) in result.comparisons"
                  :key="comp.url"
                  class="flex items-center gap-2"
                >
                  <div
                    class="w-5 h-5 rounded flex items-center justify-center font-mono text-[10px] font-bold shrink-0 text-[#07080A]"
                    :class="siteColors[idx % siteColors.length]?.bg"
                  >
                    {{ idx + 1 }}
                  </div>
                  <div class="flex-1 truncate text-xs text-muted">
                    {{ getDomain(comp.url) }}
                  </div>
                  <div
                    class="text-sm font-mono font-bold tabular-nums"
                    :class="comp.hasData && getMetricValue(comp, metric) !== undefined
                      ? ratingColors[getMetricRating(metric, getMetricValue(comp, metric)!)].text
                      : 'text-muted'"
                  >
                    {{ comp.hasData ? formatCruxMetricValue(metric, getMetricValue(comp, metric)) : '-' }}
                  </div>
                  <UIcon
                    v-if="isWinner(comp, metric) && comp.hasData"
                    name="i-carbon-trophy-filled"
                    class="w-4 h-4 text-amber-700 dark:text-amber-400"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Trend Comparison Chart -->
        <div v-if="hasTrendHistory" class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-chart-bar" class="w-5 h-5 text-primary" aria-hidden="true" />
              <h3 class="text-lg font-bold text-highlighted">
                25-Week Trend Comparison
              </h3>
            </div>
            <div class="flex gap-1 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1">
              <button
                v-for="m in cruxCompareMetrics"
                :key="m"
                type="button"
                class="min-h-11 sm:min-h-8 px-3 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer"
                :class="selectedTrendMetric === m
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'text-muted hover:text-highlighted hover:bg-muted'"
                @click="selectedTrendMetric = m"
              >
                {{ metricDefinitions[m].abbr }}
              </button>
            </div>
          </div>

          <ToolCruxTrendChart
            :series="trendSeries"
            :unit="selectedTrendMetric === 'cls' ? 'score' : 'ms'"
            :thresholds="{ good: selectedTrendDef.good, poor: selectedTrendDef.poor }"
            :metric-label="`${selectedTrendDef.abbr} (${selectedTrendDef.name})`"
            :export-filename="trendExportFilename"
          />
        </div>

        <!-- Summary Cards -->
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            v-for="(comp, idx) in result.comparisons"
            :key="comp.url"
            class="relative p-4 rounded-xl border transition-colors"
            :class="[
              isOverallWinner(comp)
                ? 'border-amber-500 bg-amber-500/8'
                : 'border-default bg-elevated/50',
            ]"
          >
            <!-- Winner crown -->
            <div v-if="isOverallWinner(comp)" class="absolute -top-3 -right-2">
              <UIcon name="i-carbon-trophy-filled" class="w-6 h-6 text-amber-700 dark:text-amber-400" />
            </div>

            <div class="flex items-center gap-2 mb-3">
              <div
                class="w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs font-bold text-[#07080A]"
                :class="siteColors[idx % siteColors.length]?.bg"
              >
                {{ idx + 1 }}
              </div>
              <div class="font-semibold text-highlighted truncate flex-1">
                {{ getDomain(comp.url) }}
              </div>
            </div>

            <div v-if="comp.hasData" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs text-muted">Good Core Web Vitals metrics</span>
                <div class="flex gap-1">
                  <div
                    v-for="i in comp.assessment.measuredMetricCount"
                    :key="i"
                    class="w-4 h-4 rounded-full"
                    :class="i <= comp.cwvScore ? 'bg-emerald-500' : 'bg-accented'"
                  />
                </div>
              </div>
              <p class="text-xs text-muted">
                {{ comp.cwvScore }} of {{ comp.assessment.measuredMetricCount }} measured
              </p>
              <p v-if="comp.assessment.missingMetrics.length" class="text-xs text-muted">
                Missing: {{ comp.assessment.missingMetrics.map(metric => metric.toUpperCase()).join(', ') }}
              </p>
              <ToolFieldSource v-if="comp.source" :source="comp.source" />
              <div
                class="text-center py-2 rounded-lg text-sm font-bold"
                :class="comp.assessment._tag === 'Unavailable' ? 'bg-muted text-muted' : comp.assessment._tag === 'Passed'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'"
              >
                {{ comp.assessment._tag === 'Unavailable' ? 'Core Web Vitals assessment unavailable' : comp.assessment._tag === 'Passed' ? 'Core Web Vitals assessment: Passed' : 'Core Web Vitals assessment: Failed' }}
              </div>
            </div>
            <div v-else class="text-center py-4 space-y-2.5">
              <p class="text-sm font-medium text-highlighted">
                Field data unavailable
              </p>
              <p class="text-xs text-muted">
                Insufficient Chrome traffic in CrUX for this origin.
              </p>
              <UButton
                :to="cwvCheckerRouteFor(comp.url)"
                size="xs"
                variant="outline"
                color="neutral"
                trailing-icon="i-carbon-arrow-right"
                class="min-h-11 sm:min-h-8"
              >
                Inspect lab metrics
              </UButton>
            </div>
          </div>
        </div>

        <!-- CLI Command -->
        <ToolCliCommand
          :site="urls.filter(u => u.trim())[0] || undefined"
          label="Go deeper with site-wide Lighthouse scans"
          description="Compare performance across every route on each site with Unlighthouse CLI."
        />
      </div>

      <!-- Empty state -->
      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-compare"
        message="Enter domains to compare"
        hint="Compare 2 to 4 sites using real Chrome user data"
      />
    </ToolCard>

    <!-- Feedback, Guidance & FAQ Section -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback
          tool-id="cwv-compare"
          :ready="!!result"
          :has-error="Boolean(error)"
          :context="{ urls: urls.filter(u => u.trim()), formFactor }"
        />

        <div class="mt-6 rounded-xl border border-default bg-elevated p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-highlighted mb-2">
              How to read CrUX site comparisons
            </h2>
            <p class="text-sm text-muted leading-relaxed">
              This tool queries Origin field data from the Chrome UX Report (CrUX) over a 28-day rolling window for eligible Chrome users. Even if you paste a specific page URL, every site is queried at the origin level so comparisons share the same scope.
            </p>
          </div>

          <div class="grid md:grid-cols-2 gap-4">
            <div class="p-4 rounded-lg bg-muted/50 border border-default space-y-1.5">
              <h3 class="text-sm font-semibold text-highlighted">
                Origin field data vs URL field data
              </h3>
              <p class="text-xs sm:text-sm text-muted leading-relaxed">
                Origin field data aggregates eligible Chrome visits across every page under one scheme, host, and port. URL field data measures one exact page. In page-level tools, a low-traffic URL falls back to Origin field data when CrUX lacks enough URL samples. Querying origins here prevents mismatched URL vs origin comparisons.
              </p>
            </div>
            <div class="p-4 rounded-lg bg-muted/50 border border-default space-y-1.5">
              <h3 class="text-sm font-semibold text-highlighted">
                p75 value vs field histogram
              </h3>
              <p class="text-xs sm:text-sm text-muted leading-relaxed">
                The 75th percentile (p75) is the value 75% of eligible experiences meet or beat. The field histogram underneath shows the exact percentage in good, needs improvement, and poor buckets. Check both when two sites have close p75 values, because poor-bucket tails can still differ widely.
              </p>
            </div>
          </div>

          <div class="grid md:grid-cols-2 gap-4 text-xs sm:text-sm text-muted leading-relaxed">
            <div>
              <h3 class="text-sm font-semibold text-highlighted mb-1">
                When CrUX shows Field data unavailable
              </h3>
              <p>
                CrUX requires enough eligible Chrome traffic during the 28-day collection window. New sites, low-traffic origins, or gated apps show Field data unavailable. When field data is missing, inspect lab metrics in the
                <NuxtLink to="/tools/cwv-checker" class="text-primary hover:underline font-medium">Core Web Vitals Checker</NuxtLink>.
              </p>
            </div>
            <div>
              <h3 class="text-sm font-semibold text-highlighted mb-1">
                Core Web Vitals assessment vs metric count
              </h3>
              <p>
                The Core Web Vitals assessment requires eligible field LCP and CLS measurements. Missing INP does not block the assessment when LCP and CLS are present. The Good Core Web Vitals metrics count (such as 3 of 3) is separate from the assessment. Track single-URL or origin trends in
                <NuxtLink to="/tools/cwv-history" class="text-primary hover:underline font-medium">Core Web Vitals History</NuxtLink>.
              </p>
            </div>
          </div>
        </div>

        <ToolFaq :faqs="faqs" color="amber" />

        <!-- Related Resources -->
        <div class="mt-10 text-center">
          <h2 class="text-sm font-semibold text-highlighted mb-4">
            Improve Your Core Web Vitals
          </h2>
          <div class="flex flex-wrap justify-center gap-2">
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
            <UButton to="/learn-lighthouse/core-web-vitals" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Full Guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
