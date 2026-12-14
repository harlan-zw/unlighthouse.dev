<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { MetricId } from '../../composables/useToolLighthouseScoring'
import { useToolLighthouseCalculator } from '../../composables/useToolLighthouseScoring'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-calculator',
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
    answer: 'Lighthouse scores can vary 5-10 points between runs due to: network conditions, server response time variations, third-party script loading, background processes on your device, and variability in JavaScript execution. Run multiple tests and use the median score for accuracy.',
  },
  {
    question: 'What is a good Lighthouse performance score?',
    answer: 'A Lighthouse Performance score of 90 to 100 is good (green), 50 to 89 needs improvement (orange), and 0 to 49 is poor (red). Aim for 90 or higher rather than chasing 100, where normal test variance makes small gains hard to hold.',
  },
  {
    question: 'Which metrics have the biggest impact on Lighthouse score?',
    answer: 'Total Blocking Time (30%) and Largest Contentful Paint (25%) together account for 55% of your score. CLS adds another 25%. To improve your score quickly, focus on reducing JavaScript execution time (TBT) and optimizing your largest above-the-fold element (LCP).',
  },
  {
    question: 'Why is my PageSpeed Insights score different from Chrome DevTools?',
    answer: 'PageSpeed Insights tests from Google\'s servers with a simulated mobile device, while Chrome DevTools uses your local machine and network. PSI also shows field data from real Chrome users (CrUX) which reflects actual user experience and may differ significantly from lab results.',
  },
]

useToolSeo({
  title: 'Lighthouse Performance Score Calculator',
  description: 'Enter FCP, Speed Index, LCP, TBT, and CLS values to calculate a Lighthouse Performance score. See each metric weight, threshold, and metric score.',
  faqs,
})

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

const { trackUse } = useToolTracking('lighthouse-score-calculator')

// Sync from URL on mount
onMounted(() => {
  syncFromHash()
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

// Reactive share URL
const shareUrl = ref('')
function updateShareUrl() {
  if (import.meta.client)
    shareUrl.value = window.location.href
}

function handleMetricUpdate(id: MetricId, value: number) {
  setMetricValue(id, value)
}

// URL testing
const urlInput = ref('')
const fetchLoading = ref(false)
const fetchError = ref<string | null>(null)
const testedUrl = ref<string | null>(null)
const fetchStartedAt = ref<number>()
const loadingMessage = 'Importing metrics from PageSpeed Insights...'

const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const { showFloatingLoader } = useToolFloatingLoader(fetchLoading, loadingContainerRef)

const PSI_METRIC_MAP: Record<string, MetricId> = {
  fcp: 'FCP',
  si: 'SI',
  lcp: 'LCP',
  tbt: 'TBT',
  cls: 'CLS',
}

function fetchFromUrl() {
  const url = urlInput.value.trim()
  if (!url || fetchLoading.value)
    return
  fetchError.value = null
  fetchLoading.value = true
  fetchStartedAt.value = Date.now()
  testedUrl.value = null

  $fetch('/api/tools/pagespeed-insights', {
    query: { url, strategy: device.value },
  })
    .then((result: Record<string, any>) => {
      for (const metric of result.metrics) {
        const calcId = PSI_METRIC_MAP[metric.id]
        if (calcId)
          setMetricValue(calcId, metric.numericValue)
      }
      testedUrl.value = result.fetchedUrl || result.url
      trackUse()
    })
    .catch((err: any) => {
      fetchError.value = err?.data?.message || err.message || 'Failed to fetch PageSpeed data'
    })
    .finally(() => {
      fetchLoading.value = false
    })
}
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="fetchLoading && showFloatingLoader" :message="loadingMessage" :started-at="fetchStartedAt" color="emerald" />

    <ToolPageHero title="Lighthouse Performance Score" accent="Calculator" description="See exactly how each metric contributes to your performance score." color="emerald" />

    <!-- Calculator -->
    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-4xl mx-auto">
        <div class="space-y-6 sm:space-y-8">
          <!-- URL test -->
          <div class="p-4 sm:p-6 bg-elevated rounded-xl sm:rounded-2xl border border-default shadow-xs">
            <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
              <UIcon name="i-heroicons-globe-alt" class="w-4 h-4 text-primary" />
              Import from PageSpeed Insights
            </h2>
            <form class="flex flex-col sm:flex-row gap-3" @submit.prevent="fetchFromUrl">
              <UInput
                v-model="urlInput"
                placeholder="Enter URL to fetch real metrics..."
                size="lg"
                class="flex-1"
                icon="i-heroicons-link"
                :disabled="fetchLoading"
              />
              <UButton
                type="submit"
                :loading="fetchLoading"
                color="primary"
                size="lg"
                class="sm:w-auto"
              >
                Fetch Metrics
              </UButton>
            </form>
            <ToolLoadingPill v-if="fetchLoading" ref="loadingContainerRef" :message="loadingMessage" color="emerald" :started-at="fetchStartedAt" expected="Usually 10 to 30 seconds." />

            <p v-if="fetchError" class="mt-2 text-xs text-red-500 pl-1">
              {{ fetchError }}
            </p>

            <!-- Tested URL indicator -->
            <Transition
              enter-active-class="transition-all duration-300"
              enter-from-class="opacity-0 -translate-y-1"
              enter-to-class="opacity-100 translate-y-0"
            >
              <p v-if="testedUrl && !fetchLoading" class="mt-2 flex items-center gap-1.5 text-xs text-muted pl-1">
                <UIcon name="i-heroicons-check-circle-solid" class="w-3.5 h-3.5 text-green-500 shrink-0" />
                Loaded from <span class="font-medium text-default truncate">{{ testedUrl }}</span>.
                <span class="text-dimmed">Adjust sliders to explore what-if scenarios.</span>
              </p>
            </Transition>
          </div>

          <div class="relative bg-elevated rounded-xl sm:rounded-2xl overflow-hidden shadow-lg ring-1 transition-shadow duration-200" :class="fetchLoading ? 'ring-emerald-500/40' : 'ring-default'">
            <!-- Device toggle header -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3 border-b border-default">
              <div class="flex items-center gap-2">
                <UIcon name="i-heroicons-device-phone-mobile" class="w-4 h-4 text-primary" />
                <span class="text-sm font-semibold text-highlighted">Lighthouse v13 Scoring</span>
              </div>
              <div class="flex items-center gap-2">
                <div class="inline-flex rounded-md border border-default overflow-hidden">
                  <UButton
                    :color="device === 'mobile' ? 'primary' : 'neutral'"
                    :variant="device === 'mobile' ? 'solid' : 'ghost'"
                    size="xs"
                    :ui="{ base: 'rounded-none' }"
                    @click="device = 'mobile'"
                  >
                    <UIcon name="i-heroicons-device-phone-mobile" class="w-3.5 h-3.5 mr-1" />
                    Mobile
                  </UButton>
                  <UButton
                    :color="device === 'desktop' ? 'primary' : 'neutral'"
                    :variant="device === 'desktop' ? 'solid' : 'ghost'"
                    size="xs"
                    :ui="{ base: 'rounded-none' }"
                    @click="device = 'desktop'"
                  >
                    <UIcon name="i-heroicons-computer-desktop" class="w-3.5 h-3.5 mr-1" />
                    Desktop
                  </UButton>
                </div>
                <UButton variant="ghost" color="neutral" size="xs" @click="reset()">
                  Reset
                </UButton>
              </div>
            </div>

            <div class="grid lg:grid-cols-2 gap-0">
              <!-- Score Gauge -->
              <div class="p-4 sm:p-6 lg:p-8 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-default bg-default/50">
                <ToolLighthouseGauge
                  :score="overallScore"
                  :metrics="metricContributions"
                />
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

            <!-- Score Breakdown Bar -->
            <div class="px-3 sm:px-4 py-2.5 bg-default/60 border-t border-default">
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
                    <span class="text-[10px] sm:text-xs font-mono font-semibold" :style="{ color: metric.color }">
                      +{{ Math.round(metric.weight * (metricScores[metric.id] || 0) * 100) }}
                    </span>
                  </div>
                </div>

                <!-- Total score -->
                <div class="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <span class="text-[10px] sm:text-xs text-muted">=</span>
                  <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-elevated border border-default">
                    <span class="text-sm font-bold tabular-nums">{{ Math.round(overallScore * 100) }}</span>
                    <span class="text-[10px] sm:text-xs text-muted">/ 100</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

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
              <span class="text-sm font-semibold text-highlighted">Core Web Vitals Test &amp; Checker</span>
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
              <span class="text-sm font-semibold text-highlighted">TTFB Test &amp; Checker</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Measure server response time with field p75 data, lab timings, and 25-week trends.
              </p>
            </NuxtLink>
            <NuxtLink
              to="/tools/har-viewer"
              class="p-4 rounded-xl bg-elevated border border-default hover:border-primary/50 transition-colors block"
            >
              <span class="text-sm font-semibold text-highlighted">HAR File Analyzer &amp; Viewer</span>
              <p class="text-xs text-muted mt-1 leading-relaxed">
                Debug slow requests, network waterfalls, and large payloads locally in your browser.
              </p>
            </NuxtLink>
          </div>
        </section>

        <!-- CTAs -->
        <div class="mt-16 sm:mt-24 p-6 sm:p-10 rounded-2xl bg-elevated border border-default text-center">
          <h2 class="text-2xl sm:text-3xl font-bold text-highlighted mb-4">
            Optimize Your Real-World Scores
          </h2>
          <p class="text-muted max-w-xl mx-auto mb-8">
            Lighthouse is a lab test. For production sites, use our free tools to check your real Chrome User Experience data.
          </p>
          <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
            <UButton to="/v1/guide/getting-started/installation" color="neutral" size="md">
              Try Unlighthouse v1
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="outline" color="neutral" size="md">
              Learn Web Vitals
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
