<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import type { Device, MetricId } from '../../composables/useToolLighthouseScoring'
import {
  calculateOverallScore,
  formatMetricValue,
  useToolLighthouseCalculator,
} from '../../composables/useToolLighthouseScoring'
import { readToolQueryValue } from '../../utils/tool-url'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-calculator',
    ariaLabel: 'Lighthouse Performance Score Calculator',
  },
})

const faqs = [
  {
    question: 'How does Lighthouse calculate the performance score?',
    answer: 'Lighthouse calculates the Performance score from five metrics: First Contentful Paint (10%), Speed Index (10%), Largest Contentful Paint (25%), Total Blocking Time (30%), and Cumulative Layout Shift (25%). Each metric value maps to a normalized score before weighting.',
  },
  {
    question: 'Why do my Lighthouse scores vary between runs?',
    answer: 'Lighthouse scores can vary 5 to 10 points between runs due to network conditions, server response latency, third-party scripts, background processes, and JavaScript execution variance. Run multiple tests and compare the median.',
  },
  {
    question: 'What is a good Lighthouse performance score?',
    answer: 'A Lighthouse Performance score of 90 to 100 is good (emerald), 50 to 89 needs improvement (amber), and 0 to 49 is poor (rose). Aim for 90+ rather than chasing 100, since normal lab variance makes the last few points noisy.',
  },
  {
    question: 'Which metrics have the biggest impact on Lighthouse score?',
    answer: 'Total Blocking Time (30%) and Largest Contentful Paint (25%) together account for 55% of your score. CLS adds another 25%. To improve your score quickly, focus on reducing JavaScript execution time (TBT) and optimizing your largest above-the-fold element (LCP).',
  },
  {
    question: 'Why is my PageSpeed Insights score different from Chrome DevTools?',
    answer: 'PageSpeed Insights (PSI) runs Lighthouse on Google\'s servers with a simulated mobile device, while Chrome DevTools uses your local machine and network. PSI can also show Chrome UX Report (CrUX) field data from eligible Chrome users, which reflects field experience and can differ from lab results.',
  },
]

useToolSeo({
  title: 'Lighthouse Performance Score Calculator',
  description: 'Enter FCP, Speed Index, LCP, TBT, and CLS values to calculate a Lighthouse Performance score. Pin a baseline, find the highest-leverage next fix, and import live URLs.',
  faqs,
})

const route = useRoute()

const {
  device,
  values,
  metrics,
  overallScore,
  metricScores,
  reset,
  setMetricValue,
  syncToHash,
  syncFromHash,
} = useToolLighthouseCalculator()

const metricGuideLinks: Record<MetricId, string> = {
  FCP: '/glossary/fcp',
  SI: '/glossary/speed-index',
  LCP: '/learn-lighthouse/lcp',
  TBT: '/glossary/tbt',
  CLS: '/learn-lighthouse/cls',
}

const metricTextClasses: Record<MetricId, string> = {
  FCP: 'text-sky-800 dark:text-sky-400',
  SI: 'text-sky-800 dark:text-sky-400',
  LCP: 'text-emerald-800 dark:text-emerald-400',
  TBT: 'text-amber-800 dark:text-amber-400',
  CLS: 'text-rose-700 dark:text-rose-400',
}

const { trackUse } = useToolTracking('lighthouse-score-calculator')

interface BaselineSnapshot {
  label: string
  device: Device
  values: Record<MetricId, number>
  score: number
}

const baseline = ref<BaselineSnapshot | null>(null)

// Reactive share URL
const shareUrl = ref('')
function updateShareUrl() {
  if (import.meta.client)
    shareUrl.value = window.location.href
}

// URL testing
const urlInput = ref('')
const fetchLoading = ref(false)
const fetchError = ref<string | null>(null)
const testedUrl = ref<string | null>(null)
const previewSource = ref<'riplh' | 'psi' | null>(null)
const fetchStartedAt = ref<number>()
const loadingMessage = ref('Importing metrics from PageSpeed Insights...')
let activeRequestId = 0

const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const { showFloatingLoader } = useToolFloatingLoader(fetchLoading, loadingContainerRef)

const PSI_METRIC_MAP: Record<string, MetricId> = {
  fcp: 'FCP',
  si: 'SI',
  lcp: 'LCP',
  tbt: 'TBT',
  cls: 'CLS',
}

function pinBaseline(label?: string) {
  baseline.value = {
    label: label || testedUrl.value || `${device.value === 'desktop'
      ? 'Desktop'
      : 'Mobile'} snapshot`,
    device: device.value,
    values: { ...values.value },
    score: overallScore.value,
  }
}

function restoreBaseline() {
  if (!baseline.value || baseline.value.device !== device.value)
    return
  for (const id of Object.keys(baseline.value.values) as MetricId[])
    setMetricValue(id, baseline.value.values[id])
}

function clearBaseline() {
  baseline.value = null
}

watch(device, (nextDevice) => {
  if (baseline.value && baseline.value.device !== nextDevice)
    baseline.value = null
})

// Sync from URL on mount (supports hash state plus ?url=&device= or ?strategy= auto-import)
onMounted(() => {
  syncFromHash()

  const queryDevice = readToolQueryValue(route.query.device) || readToolQueryValue(route.query.strategy)
  if (queryDevice === 'desktop' || queryDevice === 'mobile')
    device.value = queryDevice

  const queryUrl = readToolQueryValue(route.query.url)
  if (queryUrl) {
    urlInput.value = queryUrl
    void nextTick(() => {
      fetchFromUrl()
    })
  }

  updateShareUrl()
  window.addEventListener('hashchange', syncFromHash)
})

onUnmounted(() => {
  if (import.meta.client)
    window.removeEventListener('hashchange', syncFromHash)
})

// Sync to URL on changes (debounced)
const syncTimeout = ref<ReturnType<typeof setTimeout> | null>(null)
watch([device, values], () => {
  if (syncTimeout.value)
    clearTimeout(syncTimeout.value)
  syncTimeout.value = setTimeout(() => {
    syncToHash()
    updateShareUrl()
  }, 300)

  trackUse()
}, { deep: true })

// Metric contributions for gauge
const metricContributions = computed(() =>
  metrics.value.map(m => ({
    id: m.id,
    color: m.color,
    weight: m.weight,
    score: metricScores.value[m.id] || 0,
  })),
)

const currentScorePts = computed(() => Math.round(overallScore.value * 100))

const baselineDeltaPts = computed<number | null>(() => {
  if (!baseline.value || baseline.value.device !== device.value)
    return null
  return currentScorePts.value - Math.round(baseline.value.score * 100)
})

interface LeverageRecommendation {
  id: MetricId
  name: string
  targetValue: number
  targetLabel: string
  currentLabel: string
  gainPts: number
  newScorePts: number
}

const leverageRankings = computed<LeverageRecommendation[]>(() => {
  const currentPts = currentScorePts.value
  const currentValues = values.value
  const currentDevice = device.value
  const candidates: LeverageRecommendation[] = []

  for (const metric of metrics.value) {
    const currentVal = currentValues[metric.id]
    const targetVal = metric.curve.p10
    if (currentVal <= targetVal)
      continue

    const simulated = calculateOverallScore(
      { ...currentValues, [metric.id]: targetVal },
      currentDevice,
    )
    const newScorePts = Math.round(simulated.score * 100)
    const gainPts = newScorePts - currentPts
    if (gainPts <= 0)
      continue

    candidates.push({
      id: metric.id,
      name: metric.name,
      targetValue: targetVal,
      targetLabel: formatMetricValue(targetVal, metric.unit),
      currentLabel: formatMetricValue(currentVal, metric.unit),
      gainPts,
      newScorePts,
    })
  }

  return candidates.sort((a, b) => b.gainPts - a.gainPts)
})

const topLeverageFix = computed(() => leverageRankings.value[0] ?? null)

function applyLeverageFix(item: LeverageRecommendation) {
  setMetricValue(item.id, item.targetValue)
}

function handleMetricUpdate(id: MetricId, value: number) {
  setMetricValue(id, value)
}

function handleReset() {
  reset()
  clearBaseline()
}

function fetchFromUrl() {
  const url = urlInput.value.trim()
  if (!url || fetchLoading.value)
    return

  const requestId = ++activeRequestId
  const targetDevice = device.value
  fetchError.value = null
  fetchLoading.value = true
  fetchStartedAt.value = Date.now()
  loadingMessage.value = 'Fetching fast preview and PageSpeed Insights lab run...'
  testedUrl.value = null
  previewSource.value = null

  let psiDone = false

  // Fast HTML preview via riplh so sliders respond in ~1 to 2 seconds while PSI runs.
  $fetch<RiplhPreviewResponse>('/api/tools/riplh-preview', {
    query: { url, strategy: targetDevice },
  })
    .then((preview) => {
      if (requestId !== activeRequestId || psiDone || device.value !== targetDevice)
        return
      if (preview.metrics.fcp?.value !== undefined)
        setMetricValue('FCP', preview.metrics.fcp.value)
      if (preview.metrics.lcp?.value !== undefined)
        setMetricValue('LCP', preview.metrics.lcp.value)
      if (preview.needsBrowser.predictedTbtMs > 0)
        setMetricValue('TBT', preview.needsBrowser.predictedTbtMs)
      if (preview.clsFloor !== null)
        setMetricValue('CLS', preview.clsFloor)
      testedUrl.value = preview.fetchedUrl || preview.url
      previewSource.value = 'riplh'
      loadingMessage.value = 'Preview loaded; refining all 5 metrics with PageSpeed Insights...'
    })
    .catch((err) => {
      console.warn('[lighthouse-score-calculator] Fast riplh preview unavailable; waiting for PageSpeed Insights', err)
    })

  // Authoritative Lighthouse lab run via PageSpeed Insights.
  $fetch<Record<string, any>>('/api/tools/pagespeed-insights', {
    query: { url, strategy: targetDevice },
  })
    .then((result) => {
      if (requestId !== activeRequestId)
        return
      psiDone = true
      if (device.value !== targetDevice)
        return
      for (const metric of result.metrics || []) {
        const calcId = PSI_METRIC_MAP[metric.id]
        if (calcId && typeof metric.numericValue === 'number')
          setMetricValue(calcId, metric.numericValue)
      }
      testedUrl.value = result.fetchedUrl || result.url
      previewSource.value = 'psi'
      pinBaseline(testedUrl.value || url)
      trackUse()
    })
    .catch((err: any) => {
      if (requestId !== activeRequestId)
        return
      psiDone = true
      fetchError.value = err?.data?.message || err?.message || 'Failed to fetch PageSpeed Insights data.'
    })
    .finally(() => {
      if (requestId === activeRequestId)
        fetchLoading.value = false
    })
}

const markdownSummary = computed(() => {
  const lines = [
    `### Lighthouse Performance Score Simulation (${device.value === 'desktop'
      ? 'Desktop'
      : 'Mobile'})`,
    '',
    `- **Performance Score**: ${currentScorePts.value}/100${baselineDeltaPts.value !== null
      ? ` (${baselineDeltaPts.value >= 0
        ? '+'
        : ''}${baselineDeltaPts.value} pts vs baseline)`
      : ''}`,
    ...(testedUrl.value
      ? [`- **Imported URL**: ${testedUrl.value}`]
      : []),
    '',
    '| Metric | Value | Weight | Score | Contribution |',
    '| --- | --- | --- | --- | --- |',
  ]
  for (const m of metrics.value) {
    const val = formatMetricValue(values.value[m.id], m.unit)
    const mScore = Math.round((metricScores.value[m.id] || 0) * 100)
    const contrib = Math.round(m.weight * (metricScores.value[m.id] || 0) * 100)
    lines.push(`| ${m.id} (${m.name}) | ${val} | ${Math.round(m.weight * 100)}% | ${mScore} | +${contrib} |`)
  }
  if (topLeverageFix.value) {
    lines.push('', `**Highest-leverage next fix**: Improving ${topLeverageFix.value.id} from ${topLeverageFix.value.currentLabel} to ${topLeverageFix.value.targetLabel} adds +${topLeverageFix.value.gainPts} pts (to ${topLeverageFix.value.newScorePts}/100).`)
  }
  return lines.join('\n')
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
    id: 'ttfb-checker',
    label: 'TTFB Checker',
    to: '/tools/ttfb-checker',
    icon: 'i-carbon-time',
  },
  {
    id: 'lighthouse-report-viewer',
    label: 'Report Viewer',
    to: '/tools/lighthouse-report-viewer',
    icon: 'i-carbon-document-view',
  },
]
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="fetchLoading && showFloatingLoader" :message="loadingMessage" :started-at="fetchStartedAt" color="emerald" />

    <ToolPageHero
      title="Lighthouse Performance Score"
      accent="Calculator"
      description="Model how FCP, Speed Index, LCP, TBT, and CLS affect your Lighthouse Performance score, pin a baseline, and rank your highest-leverage fix."
      color="emerald"
    />

    <ToolCard icon="i-carbon-calculator" title="Lighthouse Performance Score Calculator" subtitle="Lighthouse v13" color="emerald" max-width="max-w-4xl">
      <template #header-extra>
        <div class="ml-auto flex items-center gap-2">
          <ToolDeviceToggle v-model="device" show-labels :disabled="fetchLoading" />
          <UButton type="button" variant="ghost" color="neutral" size="xs" class="min-h-11 sm:min-h-8 cursor-pointer" @click="handleReset">
            Reset
          </UButton>
        </div>
      </template>

      <!-- URL Import -->
      <div class="p-4 sm:p-6 border-b border-default space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
            <UIcon name="i-carbon-globe" class="w-4 h-4 text-primary" aria-hidden="true" />
            Import live metrics from a URL
          </h2>
          <ToolActionBar
            :share-url="shareUrl"
            :markdown="markdownSummary"
            markdown-label="Copy Markdown"
          />
        </div>

        <form class="flex flex-col sm:flex-row gap-3" @submit.prevent="fetchFromUrl">
          <UInput
            v-model="urlInput"
            placeholder="Enter URL to fetch real metrics (e.g., https://example.com)..."
            size="lg"
            class="flex-1"
            icon="i-carbon-link"
            :disabled="fetchLoading"
          />
          <UButton
            type="submit"
            :disabled="!urlInput.trim() || fetchLoading"
            :loading="fetchLoading"
            color="primary"
            size="lg"
            class="sm:w-auto justify-center"
          >
            Fetch Metrics
          </UButton>
        </form>

        <ToolLoadingPill
          v-if="fetchLoading"
          ref="loadingContainerRef"
          :message="loadingMessage"
          color="emerald"
          :started-at="fetchStartedAt"
          expected="Fast preview in ~2s; full PageSpeed Insights in 10 to 30 seconds."
          background
        />

        <!-- Tested URL indicator -->
        <p v-if="testedUrl && previewSource === 'riplh' && fetchLoading" class="flex items-center gap-1.5 text-xs text-sky-700 dark:text-sky-400">
          <UIcon name="i-carbon-flash" class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Fast HTML preview applied for <span class="font-mono font-medium truncate">{{ testedUrl }}</span>; waiting for full PageSpeed Insights metrics.
        </p>
        <p v-else-if="testedUrl && !fetchLoading" class="flex items-center gap-1.5 text-xs text-muted">
          <UIcon name="i-carbon-checkmark-filled" class="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          Loaded {{ previewSource === 'riplh' ? 'fast preview' : 'PageSpeed Insights metrics' }} from <span class="font-medium text-default truncate">{{ testedUrl }}</span>. Adjust sliders to compare against your baseline.
        </p>
      </div>

      <ToolError :error="fetchError" />

      <!-- Gauge & Sliders -->
      <div class="grid lg:grid-cols-2 gap-0 border-b border-default">
        <!-- Score Gauge + Baseline Controls -->
        <div class="p-4 sm:p-6 lg:p-8 flex flex-col items-center justify-center gap-4 border-b lg:border-b-0 lg:border-r border-default bg-default/50">
          <ToolLighthouseGauge
            :score="overallScore"
            :metrics="metricContributions"
          />

          <!-- Baseline Delta & Pin Actions -->
          <div class="w-full max-w-xs space-y-2.5">
            <div
              v-if="baseline && baselineDeltaPts !== null"
              class="rounded-xl border border-default bg-elevated px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div class="min-w-0">
                <div class="text-muted truncate">
                  Baseline: <span class="font-mono font-semibold text-highlighted">{{ Math.round(baseline.score * 100) }}</span>
                </div>
                <div class="text-[11px] text-muted truncate">
                  {{ baseline.label }}
                </div>
              </div>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 font-mono font-bold tabular-nums"
                :class="baselineDeltaPts > 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : baselineDeltaPts < 0
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                    : 'bg-muted text-muted'"
              >
                {{ baselineDeltaPts > 0 ? `+${baselineDeltaPts}` : baselineDeltaPts }} pts
              </span>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-2">
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-carbon-pin"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="pinBaseline()"
              >
                {{ baseline ? 'Update baseline' : 'Pin as baseline' }}
              </UButton>
              <UButton
                v-if="baseline && baselineDeltaPts !== 0"
                type="button"
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-carbon-undo"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="restoreBaseline"
              >
                Restore
              </UButton>
              <UButton
                v-if="baseline"
                type="button"
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-carbon-close"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="clearBaseline"
              >
                Clear
              </UButton>
            </div>
          </div>
        </div>

        <!-- Metric Sliders -->
        <div class="p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
          <ToolLighthouseMetricSlider
            v-for="metric in metrics"
            :key="metric.id"
            :metric="metric"
            :value="values[metric.id]"
            :score="metricScores[metric.id]"
            :guide-url="metricGuideLinks[metric.id]"
            @update:value="(v) => handleMetricUpdate(metric.id, v)"
          />
        </div>
      </div>

      <!-- Highest-Leverage Next Fix Ranker -->
      <div class="p-4 sm:p-6 border-b border-default bg-default/40 space-y-3">
        <div class="flex items-center gap-2">
          <UIcon name="i-carbon-chart-line-data" class="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <h3 class="text-sm font-semibold text-highlighted">
            Highest-Leverage Next Fix
          </h3>
        </div>

        <template v-if="topLeverageFix">
          <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="space-y-0.5">
              <p class="text-sm font-semibold text-highlighted">
                Improving {{ topLeverageFix.id }} to {{ topLeverageFix.targetLabel }} adds
                <span class="font-mono text-emerald-700 dark:text-emerald-400">+{{ topLeverageFix.gainPts }} pts</span>
              </p>
              <p class="text-xs text-muted">
                Current {{ topLeverageFix.name }}: <span class="font-mono text-highlighted">{{ topLeverageFix.currentLabel }}</span>. Reaching the Good threshold lifts your score to <span class="font-mono font-semibold text-highlighted">{{ topLeverageFix.newScorePts }}/100</span>.
              </p>
            </div>
            <UButton
              type="button"
              size="xs"
              color="primary"
              variant="soft"
              class="shrink-0 min-h-11 sm:min-h-8 cursor-pointer"
              @click="applyLeverageFix(topLeverageFix)"
            >
              Preview fix
            </UButton>
          </div>

          <div v-if="leverageRankings.length > 1" class="grid sm:grid-cols-2 gap-2">
            <div
              v-for="item in leverageRankings.slice(1)"
              :key="item.id"
              class="rounded-lg border border-default bg-elevated px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div class="min-w-0">
                <span class="font-mono font-semibold text-highlighted">{{ item.id }}</span>
                <span class="text-muted"> to {{ item.targetLabel }}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">+{{ item.gainPts }} pts</span>
                <button
                  type="button"
                  class="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  @click="applyLeverageFix(item)"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </template>
        <p v-else class="text-xs text-muted">
          All 5 metrics are already at or better than their Good threshold.
        </p>
      </div>

      <!-- Score Breakdown Bar -->
      <div class="px-3 sm:px-6 py-3 bg-default/60 border-b border-default">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
          <!-- Metric contributions -->
          <div class="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-1 sm:pb-0">
            <div
              v-for="metric in metrics"
              :key="metric.id"
              class="flex items-center gap-1 shrink-0"
            >
              <span
                class="size-2 rounded-full"
                :style="{ backgroundColor: metric.color }"
              />
              <span class="text-[10px] sm:text-xs font-medium text-muted">{{ metric.id }}</span>
              <span class="text-[10px] sm:text-xs font-mono font-semibold tabular-nums" :class="metricTextClasses[metric.id]">
                +{{ Math.round(metric.weight * (metricScores[metric.id] || 0) * 100) }}
              </span>
            </div>
          </div>

          <!-- Total score -->
          <div class="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <span class="text-[10px] sm:text-xs text-muted">=</span>
            <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-elevated border border-default">
              <span class="text-sm font-bold font-mono tabular-nums">{{ currentScorePts }}</span>
              <span class="text-[10px] sm:text-xs text-muted">/ 100</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Next Links & CLI -->
      <div class="p-4 sm:p-6 space-y-4">
        <ToolNextLinks
          current-tool-id="lighthouse-score-calculator"
          :url="testedUrl || urlInput"
          :strategy="device"
          :links="nextLinks"
        />

        <ToolCliCommand
          :site="testedUrl || urlInput"
          label="Measure every page on your site with Unlighthouse"
          description="Use Unlighthouse CLI to run Lighthouse across all discovered routes instead of simulating one URL."
        />
      </div>
    </ToolCard>

    <!-- Feedback, FAQ & Related Resources -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback
          tool-id="lighthouse-score-calculator"
          :ready="true"
          :has-error="Boolean(fetchError)"
          :context="{ device, overallScore, score: currentScorePts, hasTestedUrl: Boolean(testedUrl), hasError: Boolean(fetchError) }"
        />

        <!-- FAQ -->
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Performance Tools -->
        <section class="mt-14">
          <h2 class="text-xl font-semibold text-highlighted mb-4">
            Inspect Real Metrics and Network Traces
          </h2>
          <div class="grid sm:grid-cols-2 gap-3">
            <NuxtLink
              to="/tools/cwv-checker"
              class="p-4 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors block"
            >
              <span class="text-sm font-semibold text-highlighted">Core Web Vitals Checker</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Check Chrome UX Report (CrUX) field data alongside Lighthouse lab results for any live URL.
              </p>
            </NuxtLink>
            <NuxtLink
              to="/tools/lighthouse-report-viewer"
              class="p-4 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors block"
            >
              <span class="text-sm font-semibold text-highlighted">Lighthouse Report Viewer</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Upload a saved Lighthouse JSON report to inspect category scores, Insights, and audit details.
              </p>
            </NuxtLink>
            <NuxtLink
              to="/tools/ttfb-checker"
              class="p-4 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors block"
            >
              <span class="text-sm font-semibold text-highlighted">TTFB Checker</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Measure server response time with field p75 data, live HTTP probes, and 25-week trends.
              </p>
            </NuxtLink>
            <NuxtLink
              to="/tools/har-viewer"
              class="p-4 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors block"
            >
              <span class="text-sm font-semibold text-highlighted">HAR File Viewer</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Debug slow requests, network waterfalls, and large payloads locally in your browser.
              </p>
            </NuxtLink>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>
