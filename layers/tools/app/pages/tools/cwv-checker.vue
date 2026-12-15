<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { FieldAssessment } from '~~/shared/field-assessment'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import type { PsiFieldData } from '../../../server/utils/web-vitals'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-checkmark-outline',
    ariaLabel: 'Core Web Vitals Checker',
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
    answer: 'Google uses Core Web Vitals as part of its page experience signals in Search. Good results alone do not guarantee top rankings.',
  },
]

useToolSeo({
  title: 'Core Web Vitals Checker: CrUX Field & Lighthouse Lab',
  description: 'Check Chrome UX Report (CrUX) field LCP, CLS, and INP side by side with Lighthouse lab diagnostics for any URL. Scan full sites with Unlighthouse CLI.',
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
const preview = ref<RiplhPreviewResponse | null>(null)
const previewGate = createRunGate()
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

  preview.value = null
  const run = previewGate.begin()
  $fetch<RiplhPreviewResponse>('/api/tools/riplh-preview', {
    query: { url: urlInput.value, strategy: strategy.value },
  })
    .then((data) => {
      if (!result.value && previewGate.isCurrent(run))
        preview.value = data
    })
    .catch((err) => {
      console.warn('[cwv-checker] Fast riplh preview failed; waiting on Lighthouse', err)
    })

  runBg(
    () => $fetch<CWVResult>('/api/tools/cwv-check', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

const activeUrl = computed(() => result.value?.url || preview.value?.url || '')

const previewMetrics = computed(() => {
  if (!preview.value)
    return []
  const items = [
    {
      key: 'lcp',
      label: 'LCP',
      fullLabel: 'Largest Contentful Paint',
      metric: preview.value.metrics.lcp,
    },
    {
      key: 'fcp',
      label: 'FCP',
      fullLabel: 'First Contentful Paint',
      metric: preview.value.metrics.fcp,
    },
    {
      key: 'ttfb',
      label: 'TTFB',
      fullLabel: 'Time to First Byte',
      metric: preview.value.metrics.ttfb,
    },
  ]
  return items.filter((item): item is typeof item & { metric: NonNullable<typeof item.metric> } => item.metric !== null)
})

interface CwvCardItem {
  key: string
  label: string
  fullLabel: string
  description: string
  primaryValue: string
  primaryRating: 'good' | 'needs-improvement' | 'poor' | 'unknown'
  primarySource: 'field' | 'lab'
  fieldValue?: string
  fieldRating?: 'good' | 'needs-improvement' | 'poor' | 'unknown'
  labLabel: string
  labValue?: string
  labRating?: 'good' | 'needs-improvement' | 'poor'
  histogram?: { good: number, needsImprovement: number, poor: number }
  isProxy?: boolean
}

function normalizeRating(rating: string | undefined): 'good' | 'needs-improvement' | 'poor' | 'unknown' {
  if (rating === 'good' || rating === 'needs-improvement' || rating === 'poor')
    return rating
  return 'unknown'
}

// Get CWV cards showing Field and Lab side by side whenever both exist
const cwvMetrics = computed<CwvCardItem[]>(() => {
  if (!result.value)
    return []

  const metrics: CwvCardItem[] = []

  const lcpField = result.value.field?.lcp
  const lcpLab = result.value.lab.lcp
  if (lcpField || lcpLab) {
    metrics.push({
      key: 'lcp',
      label: 'LCP',
      fullLabel: 'Largest Contentful Paint',
      description: 'Loading',
      primaryValue: lcpField?.displayValue || lcpLab?.displayValue || '',
      primaryRating: normalizeRating(lcpField?.rating || lcpLab?.rating),
      primarySource: lcpField ? 'field' : 'lab',
      fieldValue: lcpField?.displayValue,
      fieldRating: lcpField?.rating,
      labLabel: 'Lab LCP',
      labValue: lcpLab?.displayValue,
      labRating: lcpLab?.rating,
      histogram: lcpField?.histogram,
    })
  }

  const clsField = result.value.field?.cls
  const clsLab = result.value.lab.cls
  if (clsField || clsLab) {
    metrics.push({
      key: 'cls',
      label: 'CLS',
      fullLabel: 'Cumulative Layout Shift',
      description: 'Visual stability',
      primaryValue: clsField?.displayValue || clsLab?.displayValue || '',
      primaryRating: normalizeRating(clsField?.rating || clsLab?.rating),
      primarySource: clsField ? 'field' : 'lab',
      fieldValue: clsField?.displayValue,
      fieldRating: clsField?.rating,
      labLabel: 'Lab CLS',
      labValue: clsLab?.displayValue,
      labRating: clsLab?.rating,
      histogram: clsField?.histogram,
    })
  }

  const inpField = result.value.field?.inp
  const tbtLab = result.value.lab.tbt
  if (inpField || tbtLab) {
    metrics.push({
      key: 'inp',
      label: inpField ? 'INP' : 'TBT',
      fullLabel: inpField ? 'Interaction to Next Paint' : 'Total Blocking Time',
      description: 'Interactivity',
      primaryValue: inpField?.displayValue || tbtLab?.displayValue || 'N/A',
      primaryRating: normalizeRating(inpField?.rating || tbtLab?.rating),
      primarySource: inpField ? 'field' : 'lab',
      fieldValue: inpField?.displayValue,
      fieldRating: inpField?.rating,
      labLabel: 'Lab TBT',
      labValue: tbtLab?.displayValue,
      labRating: tbtLab?.rating,
      histogram: inpField?.histogram,
      isProxy: !inpField,
    })
  }

  return metrics
})

const nextToolLinks = [
  {
    id: 'lcp',
    label: 'LCP Element Finder',
    to: '/tools/lcp-finder',
    icon: 'i-carbon-image',
  },
  {
    id: 'cls',
    label: 'CLS Debugger',
    to: '/tools/cls-debugger',
    icon: 'i-carbon-fit-to-screen',
  },
  {
    id: 'inp',
    label: 'INP Analyzer',
    to: '/tools/inp-analyzer',
    icon: 'i-carbon-touch-interaction',
  },
  {
    id: 'pagespeed-insights',
    label: 'PageSpeed Report',
    to: '/tools/pagespeed-insights-performance',
    icon: 'i-carbon-chart-bar',
  },
  {
    id: 'cwv-history',
    label: 'CWV History',
    to: '/tools/cwv-history',
    icon: 'i-carbon-chart-line',
  },
]

const reportMarkdown = computed(() => {
  if (result.value) {
    const lines = [
      `# Core Web Vitals Report: ${result.value.fetchedUrl}`,
      '',
      `- Strategy: ${result.value.strategy}`,
      `- Performance score: ${result.value.performanceScore}/100`,
      ...cwvMetrics.value.map((m) => {
        const parts: string[] = []
        if (m.fieldValue)
          parts.push(`Field ${m.fieldValue}`)
        if (m.labValue)
          parts.push(`${m.labLabel} ${m.labValue}`)
        return `- ${m.label}: ${parts.join(' | ')}`
      }),
    ]
    return lines.join('\n')
  }
  if (preview.value) {
    return [
      `# Core Web Vitals Fast Preview (riplh): ${preview.value.fetchedUrl}`,
      '',
      `- Strategy: ${preview.value.strategy}`,
      ...previewMetrics.value.map(m => `- ${m.label}: ${m.metric.displayValue}`),
    ].join('\n')
  }
  return ''
})

const exportPayload = computed(() => result.value ?? preview.value ?? undefined)
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="emerald" />

    <ToolPageHero
      title="Core Web Vitals"
      accent="Checker"
      description="Check available Chrome UX Report (CrUX) field Core Web Vitals alongside Lighthouse lab results for any URL. For full-site coverage, run Unlighthouse CLI."
      color="emerald"
    />

    <ToolCard title="Core Web Vitals assessment">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="flex flex-col md:flex-row gap-3" @submit.prevent="analyze">
          <UInput
            v-model="urlInput"
            aria-label="Page URL"
            placeholder="Enter URL (e.g., example.com)"
            size="lg"
            class="flex-1"
            :ui="{ base: 'h-full min-h-11' }"
            icon="i-carbon-globe"
            :disabled="loading"
          />
          <div class="flex gap-2 justify-between sm:justify-start">
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton
              type="submit"
              size="lg"
              color="primary"
              :loading="loading"
              :disabled="!urlInput.trim() || loading"
              class="flex-1 sm:flex-none justify-center"
            >
              <span class="sm:hidden">Test</span>
              <span class="hidden sm:inline">Check Core Web Vitals</span>
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="emerald" :started-at="startedAt" expected="Fast preview in ~1s; full CrUX and Lighthouse results in 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Stage 1 Fast riplh Preview -->
      <div v-if="preview && !result" class="p-4 sm:p-6 space-y-6">
        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
              <UIcon name="i-carbon-flash" class="size-4 shrink-0" aria-hidden="true" />
              <span v-if="error">Showing fast SSR preview (riplh). Full PageSpeed Insights audit failed, so CrUX assessment and filmstrip are unavailable.</span>
              <span v-else>Fast SSR preview (riplh). Waiting for CrUX field assessment and full Lighthouse lab results.</span>
            </div>
            <span class="px-2 py-0.5 text-[11px] font-mono rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Stage 1 preview
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs font-mono text-muted truncate max-w-md">
            {{ preview.fetchedUrl }}
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="cwv-preview.json"
          />
        </div>

        <div v-if="previewMetrics.length" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            v-for="item in previewMetrics"
            :key="item.key"
            class="p-4 rounded-xl border text-center"
            :class="[ratingColors[item.metric.rating]?.bg || ratingColors.unknown.bg, ratingColors[item.metric.rating]?.border || ratingColors.unknown.border]"
          >
            <div class="text-xs font-medium text-muted mb-1">
              {{ item.label }} (estimated)
            </div>
            <div class="text-2xl font-bold font-mono tabular-nums" :class="ratingColors[item.metric.rating]?.text || ratingColors.unknown.text">
              {{ item.metric.displayValue }}
            </div>
            <div class="text-xs text-muted mt-1">
              {{ item.fullLabel }}
            </div>
          </div>
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="cwv-check"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="preview.fetchedUrl"
          description="Check Core Web Vitals across every route on your site."
        />
      </div>

      <!-- Full Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-8">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs font-mono text-muted truncate max-w-md">
            {{ result.fetchedUrl }}
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="cwv-report.json"
          />
        </div>

        <ToolFieldAssessment :assessment="result.assessment" :source="result.field?.source" />

        <!-- CWV Metric Cards (Field & Lab side by side) -->
        <div>
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-flash" class="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 class="text-lg font-semibold text-highlighted">
              Core Web Vitals (Field vs Lab)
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
              class="relative p-5 rounded-xl border-2 text-center flex flex-col justify-between"
              :class="[ratingColors[metric.primaryRating]?.bg || ratingColors.unknown.bg, ratingColors[metric.primaryRating]?.border || ratingColors.unknown.border]"
            >
              <!-- Source badge -->
              <span
                class="absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-mono font-medium rounded"
                :class="metric.primarySource === 'field'
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
                  : 'bg-muted text-muted'"
              >
                {{ metric.primarySource === 'field' ? 'Field + Lab' : 'Lab only' }}
              </span>

              <div>
                <div class="text-xs font-medium text-muted mb-1">
                  {{ metric.label }}
                  <span v-if="metric.isProxy" class="text-[10px]">(proxy for INP)</span>
                </div>
                <div class="text-3xl font-bold font-mono tabular-nums mb-2" :class="ratingColors[metric.primaryRating]?.text || ratingColors.unknown.text">
                  {{ metric.primaryValue }}
                </div>
                <UIcon
                  :name="getRatingIcon(metric.primaryRating)"
                  class="w-7 h-7 mx-auto mb-1"
                  :class="ratingColors[metric.primaryRating]?.text || ratingColors.unknown.text"
                />
                <div class="text-xs font-medium" :class="ratingColors[metric.primaryRating]?.text || ratingColors.unknown.text">
                  {{ formatCruxRatingLabel(metric.primaryRating) }}
                </div>
                <div class="text-[11px] text-muted mt-1">
                  {{ metric.description }}
                </div>
              </div>

              <!-- Side-by-side Field vs Lab comparison -->
              <div v-if="metric.fieldValue && metric.labValue" class="mt-4 pt-3 border-t border-default grid grid-cols-2 gap-2 text-left">
                <div class="p-2 rounded-lg bg-default/70">
                  <div class="text-[10px] font-mono uppercase text-muted">
                    Field (p75)
                  </div>
                  <div
                    class="text-sm font-bold font-mono tabular-nums mt-0.5"
                    :class="ratingColors[normalizeRating(metric.fieldRating)]?.text || 'text-highlighted'"
                  >
                    {{ metric.fieldValue }}
                  </div>
                </div>
                <div class="p-2 rounded-lg bg-default/70">
                  <div class="text-[10px] font-mono uppercase text-muted">
                    {{ metric.labLabel }}
                  </div>
                  <div
                    class="text-sm font-bold font-mono tabular-nums mt-0.5"
                    :class="ratingColors[normalizeRating(metric.labRating)]?.text || 'text-highlighted'"
                  >
                    {{ metric.labValue }}
                  </div>
                </div>
              </div>

              <!-- Histogram shares for field data -->
              <div v-if="metric.histogram" class="mt-3 h-2 rounded-full overflow-hidden flex">
                <div
                  class="bg-emerald-500"
                  :style="{ width: `${metric.histogram.good}%` }"
                />
                <div
                  class="bg-amber-500"
                  :style="{ width: `${metric.histogram.needsImprovement}%` }"
                />
                <div
                  class="bg-rose-500"
                  :style="{ width: `${metric.histogram.poor}%` }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Filmstrip Timeline -->
        <div v-if="result.filmstrip.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-video" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
                <span class="text-[9px] sm:text-[10px] font-mono font-medium text-muted mt-1 tabular-nums">
                  {{ frame.timing >= 1000 ? `${(frame.timing / 1000).toFixed(1)}s` : `${frame.timing}ms` }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Lab Data Details -->
        <div v-if="result.lab.fcp || result.lab.tbt || result.lab.si || result.lab.ttfb">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-chemistry" class="w-5 h-5 text-primary" />
            <h3 class="text-lg font-semibold text-highlighted">
              Additional Lighthouse lab metrics
            </h3>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              v-for="(metric, key) in { fcp: result.lab.fcp, tbt: result.lab.tbt, si: result.lab.si, ttfb: result.lab.ttfb }"
              :key="key"
              class="p-3 rounded-lg border border-default bg-muted/40"
            >
              <div class="text-xs font-mono font-medium text-muted mb-1">
                {{ key.toUpperCase() }}
              </div>
              <div
                v-if="metric"
                class="text-lg font-bold font-mono tabular-nums"
                :class="ratingColors[metric.rating]?.text || ratingColors.unknown.text"
              >
                {{ metric.displayValue }}
              </div>
              <div v-else class="text-lg font-bold text-muted">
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
            <UIcon name="i-carbon-image" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
            <UIcon name="i-carbon-idea" class="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h3 class="text-lg font-semibold text-highlighted">
              Recommendations
            </h3>
          </div>

          <div class="space-y-3">
            <div
              v-for="rec in result.recommendations"
              :key="rec.metric"
              class="p-4 rounded-xl border border-amber-500/30 bg-amber-500/8"
            >
              <div class="flex items-start gap-3">
                <span
                  class="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-[#07080A]"
                  :class="ratingColors[result.lab[rec.metric as keyof typeof result.lab]?.rating || 'unknown'].badge"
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
                  <div class="flex flex-wrap gap-2 mt-3">
                    <UButton
                      :to="rec.learnMoreUrl"
                      variant="outline"
                      size="xs"
                      trailing-icon="i-carbon-arrow-right"
                    >
                      Learn more
                    </UButton>
                    <UButton
                      v-if="rec.toolUrl"
                      :to="{ path: rec.toolUrl, query: { url: result.url, strategy: result.strategy } }"
                      variant="ghost"
                      size="xs"
                      trailing-icon="i-carbon-tools"
                    >
                      Use tool
                    </UButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="cwv-check"
          :links="nextToolLinks"
        />

        <!-- Google PSI Link -->
        <div class="p-4 rounded-xl bg-muted/60 border border-default">
          <div class="flex items-center justify-between gap-3">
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
              trailing-icon="i-carbon-launch"
            >
              Open
            </UButton>
          </div>
        </div>

        <ToolCliCommand
          :site="result.fetchedUrl"
          description="This report tests one URL. Scan every route on your site locally or in CI with Unlighthouse."
        />
      </div>

      <!-- Feedback -->
      <div v-if="result || preview || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="cwv-check"
          :ready="Boolean(result || preview)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl, strategy }"
        />
      </div>

      <ToolEmptyState v-if="!result && !preview && !loading && !error" icon="i-carbon-checkmark-outline" message="Enter a URL to check Core Web Vitals" />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-7xl mx-auto">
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
