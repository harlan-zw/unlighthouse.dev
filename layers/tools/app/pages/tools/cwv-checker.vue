<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { FieldAssessment } from '~~/shared/field-assessment'
import type { PsiFieldData } from '../../../server/utils/web-vitals'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-check-badge',
    ariaLabel: 'Core Web Vitals Test & Checker',
  },
})

const faqs = [
  {
    question: 'What are Core Web Vitals?',
    answer: 'Core Web Vitals are three user-experience metrics measured by Google: LCP (loading speed), CLS (visual stability), and INP (interactivity). They are distinct from the lab Lighthouse Performance score.',
  },
  {
    question: 'What are the good Core Web Vitals thresholds?',
    answer: 'Good field values are LCP at most 2.5 seconds, CLS at most 0.1, and INP at most 200 milliseconds. The Core Web Vitals assessment uses eligible field p75 measurements. LCP and CLS are required. If INP is unavailable, those two metrics can still establish the assessment.',
  },
  {
    question: 'What is the difference between lab data and field data?',
    answer: 'Lab data comes from a controlled Lighthouse run on one test configuration. Field data comes from eligible real-user experiences in the Chrome UX Report (CrUX). Lab results diagnose issues, while field data determines the Core Web Vitals assessment.',
  },
  {
    question: 'How do I test Core Web Vitals across my entire site?',
    answer: 'Use this checker to test one URL at a time, or the Bulk PageSpeed Test for up to 10 URLs. To scan every route on a site automatically, run Unlighthouse CLI locally or in CI.',
  },
  {
    question: 'Do Core Web Vitals affect SEO?',
    answer: 'Yes. Google uses Core Web Vitals as part of its page experience signals in Search. Good field performance improves user experience alongside relevant content.',
  },
]

useToolSeo({
  title: 'Core Web Vitals Test & Checker: Field CrUX & Lab Audit',
  description: 'Run a free Core Web Vitals test on any URL. Check CrUX field data and Lighthouse lab results for LCP, CLS, and INP, or scan whole sites via Unlighthouse CLI.',
  faqs,
})

const { trackUse } = useToolTracking('cwv-check')

interface MetricResult {
  value: number
  displayValue: string
  rating: 'good' | 'needs-improvement' | 'poor'
  score: number
}

interface Recommendation {
  metric: string
  title: string
  description: string
  learnMoreUrl: string
  toolUrl?: string
}

interface CWVResult {
  url: string
  fetchedUrl: string
  timestamp: number
  strategy: 'mobile' | 'desktop'
  assessment: FieldAssessment
  performanceScore: number
  lab: {
    lcp: MetricResult | null
    cls: MetricResult | null
    fcp: MetricResult | null
    tbt: MetricResult | null
    si: MetricResult | null
    ttfb: MetricResult | null
  }
  field: PsiFieldData | null
  recommendations: Recommendation[]
  filmstrip: Array<{ timing: number, data: string }>
  screenshot: { data: string, width: number, height: number } | null
}

const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<CWVResult>('cwv-checker', {
  title: 'CWV Checker',
  path: '/tools/cwv-checker',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const loadingMessage = 'Checking field Core Web Vitals and Lighthouse lab results...'

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  runBg(
    () => $fetch<CWVResult>('/api/tools/cwv-check', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

// Get the CWV metrics to display prominently
const cwvMetrics = computed(() => {
  if (!result.value)
    return []

  const metrics = []

  // LCP - prefer field, fall back to lab
  const lcpField = result.value.field?.lcp
  const lcpLab = result.value.lab.lcp
  if (lcpField || lcpLab) {
    metrics.push({
      key: 'lcp',
      label: 'LCP',
      fullLabel: 'Largest Contentful Paint',
      description: 'Loading',
      value: lcpField?.displayValue || lcpLab?.displayValue || '',
      rating: lcpField?.rating || lcpLab?.rating || 'poor',
      source: lcpField ? 'field' : 'lab',
      histogram: lcpField?.histogram,
    })
  }

  // CLS - prefer field, fall back to lab
  const clsField = result.value.field?.cls
  const clsLab = result.value.lab.cls
  if (clsField || clsLab) {
    metrics.push({
      key: 'cls',
      label: 'CLS',
      fullLabel: 'Cumulative Layout Shift',
      description: clsField ? 'Raw PSI CLS value' : 'Visual Stability',
      value: clsField?.displayValue || clsLab?.displayValue || '',
      rating: clsField?.rating || clsLab?.rating || 'poor',
      source: clsField ? 'field' : 'lab',
      histogram: clsField?.histogram,
    })
  }

  // INP - field only (lab uses TBT as proxy)
  const inpField = result.value.field?.inp
  const tbtLab = result.value.lab.tbt
  if (inpField || tbtLab) {
    metrics.push({
      key: 'inp',
      label: inpField ? 'INP' : 'TBT',
      fullLabel: inpField ? 'Interaction to Next Paint' : 'Total Blocking Time',
      description: 'Interactivity',
      value: inpField?.displayValue || tbtLab?.displayValue || 'N/A',
      rating: inpField?.rating || tbtLab?.rating || 'poor',
      source: inpField ? 'field' : 'lab',
      histogram: inpField?.histogram,
      isProxy: !inpField,
    })
  }

  return metrics
})
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="emerald" />

    <ToolPageHero
      title="Core Web Vitals Test &"
      accent="Checker"
      description="Check available Chrome UX Report (CrUX) field Core Web Vitals and Lighthouse lab results for any URL. Need site-wide coverage? Scan every route with Unlighthouse CLI."
      color="emerald"
    />

    <ToolCard icon="i-heroicons-check-badge" title="Core Web Vitals Assessment" color="emerald">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="flex flex-col gap-3" @submit.prevent="analyze">
          <UInput
            v-model="urlInput"
            placeholder="Enter URL (e.g., example.com)"
            size="lg"
            class="flex-1"
            icon="i-heroicons-globe-alt"
            :disabled="loading"
          />
          <div class="flex gap-2 justify-between sm:justify-start">
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton
              type="submit"
              size="lg"
              color="primary"
              :disabled="!urlInput.trim() || loading"
              class="flex-1 sm:flex-none justify-center"
            >
              <span class="sm:hidden">Test</span>
              <span class="hidden sm:inline">Run CWV Test</span>
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="emerald" :started-at="startedAt" expected="Usually 10 to 30 seconds." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-8">
        <ToolFieldAssessment :assessment="result.assessment" :source="result.field?.source" />

        <!-- CWV Metric Cards -->
        <div>
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-heroicons-bolt" class="w-5 h-5 text-emerald-500" />
            <h3 class="text-lg font-semibold text-highlighted">
              Performance metrics
            </h3>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              v-for="(metric, idx) in cwvMetrics"
              :key="metric.key"
              v-motion="{}"
              :initial="{ opacity: 0, y: 20 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.3, delay: idx * 0.1 }"
              class="relative p-5 rounded-xl border-2 text-center"
              :class="[ratingColors[metric.rating]?.bg || ratingColors.poor.bg, ratingColors[metric.rating]?.border || ratingColors.poor.border]"
            >
              <!-- Source badge -->
              <span
                class="absolute top-2 right-2 px-1.5 py-0.5 text-[9px] font-medium rounded"
                :class="metric.source === 'field'
                  ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                  : 'bg-muted text-muted'"
              >
                {{ metric.source === 'field' ? 'Field' : 'Lab' }}
              </span>

              <div class="text-xs font-medium text-muted mb-1">
                {{ metric.label }}
                <span v-if="metric.isProxy" class="text-[10px]">(proxy for INP)</span>
              </div>
              <div class="text-3xl font-bold mb-2" :class="ratingColors[metric.rating]?.text || ratingColors.poor.text">
                {{ metric.value }}
              </div>
              <UIcon
                :name="getRatingIcon(metric.rating)"
                class="w-8 h-8 mx-auto mb-1"
                :class="ratingColors[metric.rating]?.text || ratingColors.poor.text"
              />
              <div class="text-xs font-medium uppercase" :class="ratingColors[metric.rating]?.text || ratingColors.poor.text">
                {{ metric.rating.replace('-', ' ') }}
              </div>
              <div class="text-[10px] text-muted mt-2">
                {{ metric.description }}
              </div>

              <!-- Histogram shares for field data -->
              <div v-if="metric.histogram" class="mt-3 h-2 rounded-full overflow-hidden flex">
                <div
                  class="bg-green-400"
                  :style="{ width: `${metric.histogram.good}%` }"
                />
                <div
                  class="bg-orange-400"
                  :style="{ width: `${metric.histogram.needsImprovement}%` }"
                />
                <div
                  class="bg-red-400"
                  :style="{ width: `${metric.histogram.poor}%` }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Filmstrip Timeline -->
        <div v-if="result.filmstrip.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-heroicons-film" class="w-5 h-5 text-blue-500" />
            <h3 class="text-lg font-semibold text-highlighted">
              Page Load Timeline
            </h3>
          </div>
          <div class="overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            <div class="flex gap-1.5 sm:gap-2 min-w-max">
              <div
                v-for="(frame, idx) in result.filmstrip"
                :key="idx"
                class="flex flex-col items-center"
              >
                <div class="w-16 h-28 sm:w-20 sm:h-36 rounded-lg overflow-hidden border border-default bg-muted">
                  <img
                    :src="frame.data"
                    :alt="`Frame at ${frame.timing >= 1000 ? `${(frame.timing / 1000).toFixed(1)}s` : `${frame.timing}ms`}`"
                    width="80"
                    height="144"
                    class="w-full h-full object-cover object-top"
                  >
                </div>
                <span class="text-[9px] sm:text-[10px] font-medium text-muted mt-1 tabular-nums">
                  {{ frame.timing >= 1000 ? `${(frame.timing / 1000).toFixed(1)}s` : `${frame.timing}ms` }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Lab Data Details -->
        <div v-if="result.lab.fcp || result.lab.tbt || result.lab.si">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-heroicons-beaker" class="w-5 h-5 text-primary" />
            <h3 class="text-lg font-semibold text-highlighted">
              Lighthouse lab results
            </h3>
            <span class="text-xs text-muted">(Lighthouse)</span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              v-for="(metric, key) in { fcp: result.lab.fcp, tbt: result.lab.tbt, si: result.lab.si, ttfb: result.lab.ttfb }"
              :key="key"
              class="p-3 rounded-lg border border-default bg-muted/40"
            >
              <div class="text-xs font-medium text-muted mb-1">
                {{ key.toUpperCase() }}
              </div>
              <div
                v-if="metric"
                class="text-lg font-bold"
                :class="ratingColors[metric.rating]?.text || ratingColors.poor.text"
              >
                {{ metric.displayValue }}
              </div>
              <div v-else class="text-lg font-bold text-dimmed">
                N/A
              </div>
              <div class="text-[10px] text-muted mt-1 truncate">
                {{ metricDefinitions[key as keyof typeof metricDefinitions]?.name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Screenshot -->
        <div v-if="result.screenshot">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-heroicons-photo" class="w-5 h-5 text-sky-500" />
            <h3 class="text-lg font-semibold text-highlighted">
              Page Screenshot
            </h3>
          </div>
          <div class="rounded-xl overflow-hidden border border-default bg-muted max-h-[400px] overflow-y-auto">
            <img
              :src="result.screenshot.data"
              alt="Page screenshot"
              :width="result.screenshot.width"
              :height="result.screenshot.height"
              class="w-full h-auto"
            >
          </div>
        </div>

        <!-- Recommendations -->
        <div v-if="result.recommendations.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-heroicons-light-bulb" class="w-5 h-5 text-amber-500" />
            <h3 class="text-lg font-semibold text-highlighted">
              Recommendations
            </h3>
          </div>

          <div class="space-y-3">
            <div
              v-for="rec in result.recommendations"
              :key="rec.metric"
              class="p-4 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-900/10"
            >
              <div class="flex items-start gap-3">
                <span
                  class="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                  :class="ratingColors[result.lab[rec.metric as keyof typeof result.lab]?.rating || 'poor'].badge"
                >
                  {{ rec.metric.toUpperCase() }}
                </span>
                <div class="flex-1 min-w-0">
                  <h4 class="font-medium text-highlighted">
                    {{ rec.title }}
                  </h4>
                  <p class="text-sm text-muted mt-1">
                    {{ rec.description }}
                  </p>
                  <div class="flex gap-2 mt-3">
                    <UButton
                      :to="rec.learnMoreUrl"
                      variant="outline"
                      size="xs"
                      trailing-icon="i-heroicons-arrow-right"
                    >
                      Learn more
                    </UButton>
                    <UButton
                      v-if="rec.toolUrl"
                      :to="rec.toolUrl"
                      variant="ghost"
                      size="xs"
                      trailing-icon="i-heroicons-wrench-screwdriver"
                    >
                      Use tool
                    </UButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Upsell -->
        <div class="p-4 sm:p-6 rounded-xl bg-default border border-default">
          <div class="flex items-start gap-4">
            <div class="shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <UIcon name="i-heroicons-magnifying-glass-circle" class="w-6 h-6 text-primary" />
            </div>
            <div class="flex-1">
              <h3 class="font-semibold text-highlighted">
                This tests ONE page
              </h3>
              <p class="text-sm text-muted mt-1">
                Your site has hundreds of pages. Scan them all with Unlighthouse CLI:
              </p>
              <div class="mt-3 p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-sm text-emerald-400">
                npx unlighthouse@beta --site {{ result.fetchedUrl.replace(/^https?:\/\//, '').split('/')[0] }}
              </div>
              <div class="flex gap-2 mt-4">
                <UButton
                  to="/guide/getting-started/installation"
                  color="primary"
                  size="sm"
                >
                  Scan Entire Site (Free)
                </UButton>
                <UButton
                  to="/integrations/ci"
                  variant="outline"
                  size="sm"
                >
                  Automate Audits in CI
                </UButton>
              </div>
            </div>
          </div>
        </div>

        <!-- Google PSI Link -->
        <div class="p-4 rounded-xl bg-muted/60 border border-default">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm font-medium text-highlighted">
                View on Google PageSpeed Insights
              </p>
              <p class="text-xs text-muted">
                See the full Lighthouse report
              </p>
            </div>
            <UButton
              :to="`https://pagespeed.web.dev/report?url=${encodeURIComponent(result.url)}`"
              target="_blank"
              variant="outline"
              size="sm"
              trailing-icon="i-heroicons-arrow-top-right-on-square"
            >
              Open
            </UButton>
          </div>
        </div>

        <!-- Feedback -->
        <ToolFeedback tool-id="cwv-check" :ready="!!result" :context="{ url: urlInput, strategy }" />
      </div>

      <ToolEmptyState v-if="!result && !loading && !error" icon="i-heroicons-check-badge" message="Enter a URL to check Core Web Vitals" />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Resources -->
        <div class="mt-10 text-center">
          <h2 class="text-sm font-semibold text-highlighted mb-4">
            Optimize Your Core Web Vitals
          </h2>
          <p class="text-xs text-muted mb-4 max-w-xl mx-auto">
            Need to test more than one page? Use the
            <NuxtLink to="/tools/bulk-pagespeed" class="text-primary hover:underline font-medium">Bulk PageSpeed Test</NuxtLink>
            for up to 10 URLs, or scan your full site with
            <NuxtLink to="/guide/getting-started/installation" class="text-primary hover:underline font-medium">Unlighthouse CLI</NuxtLink>.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-heroicons-photo" class="w-4 h-4 mr-1" />
              Fix LCP
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="ghost" size="sm">
              <UIcon name="i-heroicons-arrows-pointing-out" class="w-4 h-4 mr-1" />
              Fix CLS
            </UButton>
            <UButton to="/learn-lighthouse/inp" variant="ghost" size="sm">
              <UIcon name="i-heroicons-cursor-arrow-rays" class="w-4 h-4 mr-1" />
              Fix INP
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="ghost" size="sm">
              <UIcon name="i-heroicons-academic-cap" class="w-4 h-4 mr-1" />
              Full Guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
