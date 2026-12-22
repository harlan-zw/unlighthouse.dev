<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { FieldSource } from '~~/shared/field-assessment'
import type { CruxMetricResponse } from '../../../server/api/crux/metric.post'
import type { PsiFieldData } from '../../../server/utils/web-vitals'
import { useClipboard } from '@vueuse/core'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-touch-interaction',
    ariaLabel: 'INP Analyzer',
  },
})

const faqs = [
  {
    question: 'What is Interaction to Next Paint (INP)?',
    answer: 'Interaction to Next Paint (INP) is a Core Web Vital that measures responsiveness. It tracks the delay between user interactions (clicks, taps, key presses) and visual feedback. A good INP is 200 milliseconds or less.',
  },
  {
    question: 'How is INP different from First Input Delay (FID)?',
    answer: 'INP replaced FID as a Core Web Vital in March 2024. While FID only measured the first interaction, INP measures all interactions throughout the page lifecycle and reports the worst one.',
  },
  {
    question: 'What causes poor INP?',
    answer: 'Poor INP is typically caused by long JavaScript tasks blocking the main thread, heavy third-party scripts (analytics, ads, widgets), unoptimized event handlers, layout thrashing from DOM manipulation, and large JavaScript bundles.',
  },
  {
    question: 'How do I improve INP?',
    answer: 'To improve INP: break long tasks into smaller chunks using scheduler.yield(), defer non-critical JavaScript, use code splitting to reduce bundle size, optimize event handlers to avoid forced layouts, move heavy computation to web workers, and audit third-party scripts.',
  },
  {
    question: 'Why does lab data show TBT instead of INP?',
    answer: 'Total Blocking Time (TBT) is used as a lab proxy for INP because true INP requires real user interactions. TBT measures time spent on long tasks (>50ms) during page load, which correlates with interactivity. Field data from real users provides actual INP measurements.',
  },
]

useToolSeo({
  title: 'INP Analyzer: Test Interaction to Next Paint',
  description: 'Free INP testing tool. Check real CrUX INP immediately, find long tasks blocking the main thread, and copy yield fixes to improve responsiveness.',
  faqs,
})

const { trackUse } = useToolTracking('inp')

const loadingMessage = 'Analyzing interaction readiness with Lighthouse...'

interface MainThreadItem {
  group: string
  label: string
  duration: number
}

interface LongTask {
  url: string
  startTime: number
  duration: number
}

interface ThirdParty {
  entity: string
  blockingTime: number
  mainThreadTime: number
  transferSize: number
}

interface ScriptItem {
  url: string
  total: number
  scripting: number
  scriptParseCompile: number
}

interface InpResult {
  url: string
  fetchedUrl: string
  timestamp: number
  framework: 'nuxt' | 'next' | 'vite' | null
  /** Real user data from CrUX. Null when the URL has too little traffic to report. */
  field: PsiFieldData | null
  performanceScore: number
  tbt: {
    value: number
    displayValue: string
    score: number
    thresholds: { good: number, poor: number }
  }
  mainThread: {
    total: number
    items: MainThreadItem[]
  }
  longTasks: LongTask[]
  thirdParties: ThirdParty[]
  scripts: ScriptItem[]
  taskMetrics: {
    numTasksOver50ms: number
    numTasksOver100ms: number
    numTasksOver500ms: number
    maxServerLatency: number
  } | null
  opportunities: Array<{
    id: string
    title: string
    description: string
    displayValue: string
    score: number
    savings: { ms: number } | null
  }>
  screenshot: {
    data: string
    width: number
    height: number
  } | null
  strategy: 'mobile' | 'desktop'
}

interface ResolvedFieldInp {
  displayValue: string
  rating: 'good' | 'needs-improvement' | 'poor' | 'unknown'
  histogram: { good: number, needsImprovement: number, poor: number }
  source: FieldSource
}

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<InpResult>('inp-analyzer', {
  title: 'INP Analyzer',
  path: '/tools/inp-analyzer',
})
const fastCruxInp = ref<CruxMetricResponse | null>(null)
const fastCruxChecked = ref(false)
const submittedUrl = ref('')
const cruxGate = createRunGate()
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const toast = useToast()
const { copy: copySnippet, copied: snippetCopied } = useClipboard({ copiedDuring: 2000 })

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  submittedUrl.value = urlInput.value.trim()
  fastCruxInp.value = null
  fastCruxChecked.value = false

  const run = cruxGate.begin()
  $fetch<CruxMetricResponse>('/api/crux/metric', {
    method: 'POST',
    body: {
      url: urlInput.value.trim(),
      metric: 'inp',
      formFactor: strategy.value === 'mobile'
        ? 'PHONE'
        : 'DESKTOP',
    },
  })
    .then((data) => {
      if (cruxGate.isCurrent(run)) {
        fastCruxInp.value = data
        fastCruxChecked.value = true
      }
    })
    .catch((err) => {
      if (cruxGate.isCurrent(run))
        fastCruxChecked.value = true
      console.warn('[inp-analyzer] Fast CrUX INP lookup unavailable; waiting on Lighthouse', err)
    })

  runBg(
    () => $fetch<InpResult>('/api/tools/inp', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

const activeFieldInp = computed<ResolvedFieldInp | null>(() => {
  if (result.value?.field?.inp) {
    return {
      displayValue: result.value.field.inp.displayValue,
      rating: result.value.field.inp.rating,
      histogram: result.value.field.inp.histogram,
      source: result.value.field.source,
    }
  }
  if (fastCruxInp.value) {
    return {
      displayValue: fastCruxInp.value.displayValue,
      rating: fastCruxInp.value.rating,
      histogram: fastCruxInp.value.histogram,
      source: fastCruxInp.value.source,
    }
  }
  return null
})

const activeUrl = computed(() => result.value?.url || submittedUrl.value || '')

function shortenUrl(url: string) {
  try {
    const u = new URL(url)
    const path = u.pathname.split('/').pop() || u.pathname
    return path.length > 40
      ? `${path.slice(0, 37)}...`
      : path
  }
  catch {
    return url.length > 40
      ? `${url.slice(0, 37)}...`
      : url
  }
}

// Calculate position on threshold bar (0-100%)
const thresholdPosition = computed(() => {
  if (!result.value)
    return 0
  const tbtMs = result.value.tbt.value
  if (tbtMs <= 200)
    return (tbtMs / 200) * 40
  if (tbtMs <= 600)
    return 40 + ((tbtMs - 200) / 400) * 25
  const cappedMs = Math.min(tbtMs, 1500)
  return 65 + ((cappedMs - 600) / 900) * 35
})

// Main thread category colors
const categoryColors: Record<string, string> = {
  scriptEvaluation: 'bg-sky-500',
  other: 'bg-zinc-400',
  styleLayout: 'bg-rose-500',
  paintCompositeRender: 'bg-emerald-500',
  scriptParseCompile: 'bg-amber-500',
  parseHTML: 'bg-sky-400',
  garbageCollection: 'bg-rose-400',
}

function getCategoryColor(group: string) {
  return categoryColors[group] || 'bg-zinc-400'
}

const yieldFixSnippet = `// Break up long main-thread tasks so user interactions paint immediately
async function yieldToMain() {
  if ('scheduler' in globalThis && typeof scheduler.yield === 'function')
    return scheduler.yield()
  return new Promise(resolve => setTimeout(resolve, 0))
}

async function processItems(items: unknown[]) {
  for (const item of items) {
    doWork(item)
    await yieldToMain()
  }
}

<!-- Defer non-critical scripts so they never block initial interactions -->
<script src="/analytics.js" defer><\/script>`

async function handleCopyYieldSnippet() {
  try {
    await copySnippet(yieldFixSnippet)
  }
  catch (err) {
    console.warn('[inp-analyzer] Failed to copy yield snippet', err)
    toast.add({
      title: 'Could not copy snippet',
      description: 'Select and copy the code snippet manually.',
      color: 'error',
    })
  }
}

// Insights
const insights = computed<ToolInsight[]>(() => {
  if (!result.value)
    return []

  const items: ToolInsight[] = []
  const tbtScore = result.value.tbt.score
  const taskMetrics = result.value.taskMetrics
  const thirdParties = result.value.thirdParties
  const framework = result.value.framework

  if (tbtScore >= 90) {
    items.push({
      type: 'positive',
      icon: 'i-carbon-checkmark-outline',
      title: 'Excellent responsiveness',
      description: 'Your page has minimal main thread blocking. Users will experience smooth interactions.',
    })
  }
  else if (tbtScore >= 50) {
    items.push({
      type: 'info',
      icon: 'i-carbon-information',
      title: 'Moderate blocking time',
      description: 'Some interactions may feel slightly delayed. Consider optimizing JavaScript execution.',
    })
  }
  else {
    items.push({
      type: 'warning',
      icon: 'i-carbon-warning-alt',
      title: 'High blocking time detected',
      description: 'Users may experience noticeable delays when interacting with your page. Focus on reducing long tasks.',
    })
  }

  if (taskMetrics) {
    if (taskMetrics.numTasksOver500ms > 0) {
      items.push({
        type: 'warning',
        icon: 'i-carbon-time',
        title: `${taskMetrics.numTasksOver500ms} extremely long task${taskMetrics.numTasksOver500ms > 1
          ? 's'
          : ''} (>500ms)`,
        description: 'Tasks over 500ms cause significant input delay. Break these into smaller chunks using scheduler.yield().',
      })
    }
    else if (taskMetrics.numTasksOver100ms > 3) {
      items.push({
        type: 'warning',
        icon: 'i-carbon-list',
        title: `${taskMetrics.numTasksOver100ms} long tasks (>100ms)`,
        description: 'Multiple long tasks are blocking the main thread. Consider code splitting and lazy loading.',
      })
    }
  }

  const totalThirdPartyBlocking = thirdParties.reduce((sum, tp) => sum + tp.blockingTime, 0)
  if (totalThirdPartyBlocking > 200) {
    items.push({
      type: 'warning',
      icon: 'i-carbon-cube',
      title: `Third-party scripts blocking for ${formatMs(totalThirdPartyBlocking)}`,
      description: 'Consider loading non-critical scripts with async or defer, using Partytown, or replacing heavy widgets.',
    })
  }

  if (framework === 'nuxt' && tbtScore < 90) {
    items.push({
      type: 'info',
      icon: 'i-logos-nuxt-icon',
      title: 'Nuxt optimization tips',
      description: 'Use <LazyComponent> for below-fold content, enable experimental.payloadExtraction, and consider nuxt-delay-hydration for non-critical interactivity.',
    })
  }
  else if (framework === 'next' && tbtScore < 90) {
    items.push({
      type: 'info',
      icon: 'i-logos-nextjs-icon',
      title: 'Next.js optimization tips',
      description: 'Use next/dynamic for code splitting, enable React Server Components, and consider the App Router for streaming SSR.',
    })
  }

  return items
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
    id: 'pagespeed-insights',
    label: 'PageSpeed Report',
    to: '/tools/pagespeed-insights-performance',
    icon: 'i-carbon-chart-bar',
  },
  {
    id: 'cwv-check',
    label: 'Core Web Vitals Checker',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-checkmark-outline',
  },
  {
    id: 'lighthouse-score-calculator',
    label: 'Score Calculator',
    to: '/tools/lighthouse-score-calculator',
    icon: 'i-carbon-calculator',
  },
]

const reportMarkdown = computed(() => {
  const lines = [
    `# INP Analysis: ${result.value?.fetchedUrl || activeUrl.value}`,
    '',
    `- Strategy: ${strategy.value}`,
  ]
  if (activeFieldInp.value)
    lines.push(`- Real INP (CrUX p75): ${activeFieldInp.value.displayValue} (${activeFieldInp.value.rating})`)
  if (result.value) {
    lines.push(`- Total Blocking Time (lab proxy): ${result.value.tbt.displayValue} (score ${Math.round(result.value.tbt.score)}/100)`)
    lines.push(`- Main thread work: ${formatMs(result.value.mainThread.total)}`)
    if (result.value.longTasks.length) {
      lines.push('', '## Top Long Tasks')
      for (const t of result.value.longTasks.slice(0, 5))
        lines.push(`- ${formatMs(t.duration)} at ${formatMs(t.startTime)}: ${t.url}`)
    }
  }
  return lines.join('\n')
})

const exportPayload = computed(() => {
  if (result.value)
    return result.value
  if (fastCruxInp.value)
    return { url: activeUrl.value, strategy: strategy.value, fieldInp: fastCruxInp.value }
  return undefined
})
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="sky" />

    <ToolPageHero
      title="INP"
      accent="Analyzer"
      description="Check real CrUX INP immediately, inspect long tasks blocking the main thread, and copy yield fixes."
      color="sky"
    />

    <ToolCard title="INP Analysis">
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
              :loading="loading"
              :disabled="!urlInput.trim() || loading"
              color="primary"
              class="flex-1 sm:flex-none justify-center"
            >
              <span class="sm:hidden">Analyze</span>
              <span class="hidden sm:inline">Analyze Interactivity</span>
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading State -->
      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="sky" :started-at="startedAt" expected="Real CrUX INP loads in <1s; Lighthouse lab tasks take 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Empty State -->
      <ToolEmptyState v-if="!result && !activeFieldInp && !loading && !error" icon="i-carbon-touch-interaction" message="Enter a URL to analyze INP" />

      <!-- Fast CrUX INP (renders immediately while Lighthouse runs, or stays if PSI fails) -->
      <div v-if="(activeFieldInp || result)" class="p-4 sm:p-6 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs font-mono text-muted truncate max-w-md">
            {{ result?.fetchedUrl || activeUrl }}
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="inp-report.json"
          />
        </div>

        <!-- Real INP from CrUX (fast decoupled lookup or merged PSI field data) -->
        <div
          v-if="activeFieldInp"
          class="p-4 rounded-xl border"
          :class="{
            'border-emerald-500/30 bg-emerald-500/8': activeFieldInp.rating === 'good',
            'border-amber-500/30 bg-amber-500/8': activeFieldInp.rating === 'needs-improvement',
            'border-rose-500/30 bg-rose-500/8': activeFieldInp.rating === 'poor',
            'border-default bg-muted/40': activeFieldInp.rating === 'unknown',
          }"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                class="text-2xl sm:text-3xl font-bold font-mono tabular-nums"
                :class="{
                  'text-emerald-700 dark:text-emerald-400': activeFieldInp.rating === 'good',
                  'text-amber-700 dark:text-amber-400': activeFieldInp.rating === 'needs-improvement',
                  'text-rose-700 dark:text-rose-400': activeFieldInp.rating === 'poor',
                  'text-highlighted': activeFieldInp.rating === 'unknown',
                }"
              >{{ activeFieldInp.displayValue }}</span>
              <span class="text-sm font-medium text-default">Real INP, 75th percentile</span>
              <span class="text-xs text-muted">Chrome UX Report</span>
            </div>
            <NuxtLink
              :to="{ path: '/tools/cwv-history', query: { url: activeUrl } }"
              class="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              25-week history
              <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
            </NuxtLink>
          </div>
          <ToolFieldSource :source="activeFieldInp.source" class="mt-3" />
          <div class="mt-3 flex h-2 overflow-hidden rounded-full bg-accented">
            <div class="bg-emerald-500" :style="{ width: `${activeFieldInp.histogram.good}%` }" />
            <div class="bg-amber-500" :style="{ width: `${activeFieldInp.histogram.needsImprovement}%` }" />
            <div class="bg-rose-500" :style="{ width: `${activeFieldInp.histogram.poor}%` }" />
          </div>
          <div class="mt-2 text-xs text-muted tabular-nums">
            {{ activeFieldInp.histogram.good }}% of visits are good, {{ activeFieldInp.histogram.needsImprovement }}% need improvement, {{ activeFieldInp.histogram.poor }}% are poor.
          </div>
          <p v-if="!result && loading" class="mt-2 text-xs text-sky-700 dark:text-sky-400">
            Lighthouse lab diagnostics (TBT, long tasks, main-thread breakdown) are still loading.
          </p>
        </div>
        <div v-else-if="result || fastCruxChecked" class="p-4 rounded-xl bg-muted/60 text-sm text-muted">
          No field INP is available for this URL or origin. Chrome only reports it once a page gets enough traffic, so everything below is lab data, with Total Blocking Time standing in for INP.
        </div>

        <!-- Lab Details (when Lighthouse finishes) -->
        <template v-if="result">
          <!-- Hero: Score + TBT Info -->
          <div class="flex flex-col sm:flex-row gap-4">
            <!-- TBT Score Card -->
            <div class="sm:w-1/2 p-4 rounded-xl bg-muted/60 space-y-4">
              <div class="flex items-center gap-3 sm:gap-4">
                <div
                  class="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-lg sm:text-xl font-bold shrink-0"
                  :class="{
                    'bg-emerald-500': result.tbt.score >= 90,
                    'bg-amber-500': result.tbt.score >= 50 && result.tbt.score < 90,
                    'bg-rose-500': result.tbt.score < 50,
                  }"
                >
                  {{ Math.round(result.tbt.score) }}
                </div>
                <div class="min-w-0">
                  <div
                    class="text-xl sm:text-2xl font-bold font-mono tabular-nums"
                    :class="{
                      'text-emerald-700 dark:text-emerald-400': result.tbt.score >= 90,
                      'text-amber-700 dark:text-amber-400': result.tbt.score >= 50 && result.tbt.score < 90,
                      'text-rose-700 dark:text-rose-400': result.tbt.score < 50,
                    }"
                  >
                    {{ result.tbt.displayValue }}
                  </div>
                  <div class="text-xs text-muted">
                    Total Blocking Time
                  </div>
                  <div class="text-xs text-muted mt-0.5">
                    Lab proxy for INP
                  </div>
                </div>
              </div>

              <!-- Task metrics badges -->
              <div v-if="result.taskMetrics" class="flex flex-wrap gap-2">
                <span
                  class="px-2 py-1 rounded-full text-xs font-mono font-medium"
                  :class="result.taskMetrics.numTasksOver50ms > 5
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-muted text-muted'"
                >
                  {{ result.taskMetrics.numTasksOver50ms }} tasks &gt;50ms
                </span>
                <span
                  v-if="result.taskMetrics.numTasksOver100ms > 0"
                  class="px-2 py-1 rounded-full text-xs font-mono font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300"
                >
                  {{ result.taskMetrics.numTasksOver100ms }} tasks &gt;100ms
                </span>
                <span
                  v-if="result.taskMetrics.numTasksOver500ms > 0"
                  class="px-2 py-1 rounded-full text-xs font-mono font-medium bg-rose-500/15 text-rose-700 dark:text-rose-300"
                >
                  {{ result.taskMetrics.numTasksOver500ms }} tasks &gt;500ms
                </span>
              </div>

              <!-- Framework badge -->
              <div v-if="result.framework" class="flex items-center gap-2">
                <span
                  class="px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1.5"
                  :class="{
                    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300': result.framework === 'nuxt',
                    'bg-muted text-default': result.framework === 'next',
                    'bg-amber-500/15 text-amber-800 dark:text-amber-300': result.framework === 'vite',
                  }"
                >
                  <UIcon v-if="result.framework === 'nuxt'" name="i-logos-nuxt-icon" class="w-3.5 h-3.5" />
                  <UIcon v-else-if="result.framework === 'next'" name="i-logos-nextjs-icon" class="w-3.5 h-3.5" />
                  <UIcon v-else-if="result.framework === 'vite'" name="i-logos-vitejs" class="w-3.5 h-3.5" />
                  {{ result.framework === 'nuxt' ? 'Nuxt' : result.framework === 'next' ? 'Next.js' : 'Vite' }} detected
                </span>
              </div>
            </div>

            <!-- Threshold Bar -->
            <div class="sm:w-1/2 p-4 rounded-xl bg-muted/60">
              <div class="flex items-center gap-2 mb-3">
                <UIcon name="i-carbon-chart-bar" class="w-4 h-4 text-muted" />
                <span class="text-sm font-semibold">TBT Threshold</span>
              </div>
              <div class="relative">
                <div class="flex h-3 rounded-full overflow-hidden">
                  <div class="flex-[2] bg-emerald-500" />
                  <div class="flex-[4] bg-amber-500" />
                  <div class="flex-[3] bg-rose-500" />
                </div>
                <!-- Position indicator -->
                <div
                  class="absolute top-0 -translate-x-1/2 transition-all duration-500 motion-reduce:transition-none"
                  :style="{ left: `${thresholdPosition}%` }"
                >
                  <div class="flex flex-col items-center">
                    <div
                      class="w-4 h-4 rounded-full border-2 border-[var(--ui-bg)] shadow-xs"
                      :class="{
                        'bg-emerald-500': result.tbt.score >= 90,
                        'bg-amber-500': result.tbt.score >= 50 && result.tbt.score < 90,
                        'bg-rose-500': result.tbt.score < 50,
                      }"
                    />
                    <div class="w-0.5 h-2 bg-accented" />
                    <span class="text-xs font-mono font-bold tabular-nums mt-0.5">{{ result.tbt.displayValue }}</span>
                  </div>
                </div>
              </div>
              <div class="flex justify-between mt-7 text-xs font-mono text-muted">
                <span>0ms</span>
                <span class="text-emerald-700 dark:text-emerald-400 font-medium hidden sm:inline">≤200ms Good</span>
                <span class="text-emerald-700 dark:text-emerald-400 font-medium sm:hidden">Good</span>
                <span class="text-amber-700 dark:text-amber-400">600ms</span>
                <span class="text-rose-700 dark:text-rose-400">Poor</span>
              </div>
            </div>
          </div>

          <ToolInsightList :insights="insights" />

          <!-- Main Thread Breakdown - Oscilloscope Style -->
          <div class="rounded-xl border border-default overflow-hidden">
            <div class="px-4 py-3 bg-default border-b border-default">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <UIcon name="i-carbon-chip" class="w-4 h-4 text-muted" />
                  <span class="text-sm font-semibold">Main Thread Breakdown</span>
                </div>
                <span class="text-xs font-mono text-muted tabular-nums">{{ formatMs(result.mainThread.total) }} total</span>
              </div>
            </div>
            <div class="p-4 bg-[#0D1016] text-[#FAFAFA]">
              <div class="relative">
                <div class="absolute inset-0 flex">
                  <div v-for="i in 10" :key="i" class="flex-1 border-r border-white/10" />
                </div>
                <div class="relative flex h-8 rounded overflow-hidden">
                  <div
                    v-for="item in result.mainThread.items"
                    :key="item.group"
                    :style="{ width: `${result.mainThread.total > 0 ? (item.duration / result.mainThread.total) * 100 : 0}%` }"
                    :class="getCategoryColor(item.group)"
                    class="min-w-[2px] relative group cursor-pointer transition-all duration-300 motion-reduce:transition-none"
                  >
                    <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#181D27] border border-white/15 text-[#FAFAFA] text-xs font-mono rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      {{ item.label }}: {{ formatMs(item.duration) }}
                    </div>
                  </div>
                </div>
              </div>
              <div class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2">
                <div
                  v-for="item in result.mainThread.items.slice(0, 6)"
                  :key="item.group"
                  class="flex items-center gap-1.5 text-xs min-w-0"
                >
                  <span :class="getCategoryColor(item.group)" class="w-2 h-2 rounded-sm shrink-0" />
                  <span class="text-white/70 truncate flex-1">{{ item.label }}</span>
                  <span class="text-[#FAFAFA] font-mono font-medium tabular-nums shrink-0">{{ formatMs(item.duration) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Top Blocking Long Tasks (>50ms) -->
          <div v-if="result.longTasks.length" class="rounded-xl border border-default overflow-hidden">
            <div class="px-4 py-3 bg-default border-b border-default flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <UIcon name="i-carbon-time" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span class="text-sm font-semibold">Top Blocking Long Tasks (&gt;50ms)</span>
              </div>
              <span class="text-xs font-mono text-muted">{{ result.longTasks.length }} tasks</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-xs">
                <thead class="bg-muted/60">
                  <tr>
                    <th class="text-left px-4 py-2 font-medium text-muted">
                      Script URL
                    </th>
                    <th class="text-right px-4 py-2 font-medium text-muted w-24">
                      Start Time
                    </th>
                    <th class="text-right px-4 py-2 font-medium text-muted w-24">
                      Duration
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="(task, idx) in result.longTasks" :key="idx" class="hover:bg-muted/40">
                    <td class="px-4 py-2.5 font-mono text-default truncate max-w-[360px]" :title="task.url">
                      {{ shortenUrl(task.url) }}
                    </td>
                    <td class="px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                      {{ formatMs(task.startTime) }}
                    </td>
                    <td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums" :class="task.duration > 200 ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'">
                      {{ formatMs(task.duration) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Copyable scheduler.yield() / defer fix snippet -->
          <div v-if="result.longTasks.length || result.tbt.value > 200" class="rounded-xl border border-sky-500/30 bg-elevated p-4 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-sm font-semibold text-highlighted">
                <UIcon name="i-carbon-code" class="size-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>Yield long tasks &amp; defer non-critical scripts</span>
              </div>
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="soft"
                class="cursor-pointer"
                :icon="snippetCopied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                @click="handleCopyYieldSnippet"
              >
                {{ snippetCopied ? 'Copied' : 'Copy fix' }}
              </UButton>
            </div>
            <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-sky-300 overflow-x-auto"><code>{{ yieldFixSnippet }}</code></pre>
          </div>

          <div class="grid lg:grid-cols-2 gap-6">
            <!-- Left: Third-Party Impact -->
            <div>
              <div class="flex items-center gap-2 mb-3">
                <UIcon name="i-carbon-cube" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span class="text-sm font-semibold">Third-Party Blocking</span>
              </div>

              <div v-if="result.thirdParties.length === 0" class="text-center py-8 rounded-xl border border-default bg-muted/40">
                <UIcon name="i-carbon-checkmark-outline" class="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p class="text-sm text-muted">
                  No significant third-party blocking
                </p>
              </div>

              <div v-else class="space-y-2">
                <div
                  v-for="(tp, idx) in result.thirdParties.slice(0, 5)"
                  :key="tp.entity"
                  v-motion="{}"
                  :initial="{ opacity: 0, x: -10 }"
                  :animate="{ opacity: 1, x: 0 }"
                  :transition="{ duration: 0.2, delay: idx * 0.05 }"
                  class="p-3 rounded-lg border border-default hover:border-amber-500/40 transition-colors"
                >
                  <div class="flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-sm font-medium text-highlighted truncate">
                        {{ tp.entity }}
                      </p>
                      <div class="flex items-center gap-2 mt-1">
                        <span class="text-[10px] font-mono text-muted">
                          {{ formatBytes(tp.transferSize) }}
                        </span>
                        <span class="text-[10px] text-dimmed">·</span>
                        <span class="text-[10px] font-mono text-muted">
                          {{ formatMs(tp.mainThreadTime) }} main thread
                        </span>
                      </div>
                    </div>
                    <div class="shrink-0 px-2 py-1 rounded-md bg-amber-500/12 border border-amber-500/30">
                      <span class="text-sm font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        {{ formatMs(tp.blockingTime) }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right: Heavy Scripts -->
            <div>
              <div class="flex items-center gap-2 mb-3">
                <UIcon name="i-carbon-code" class="w-4 h-4 text-muted" />
                <span class="text-sm font-semibold">Script Evaluation</span>
              </div>

              <div v-if="result.scripts.length === 0" class="text-center py-8 rounded-xl border border-default bg-muted/40">
                <UIcon name="i-carbon-checkmark-outline" class="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p class="text-sm text-muted">
                  No heavy scripts detected
                </p>
              </div>

              <div v-else class="space-y-2">
                <div
                  v-for="(script, idx) in result.scripts.slice(0, 5)"
                  :key="script.url"
                  v-motion="{}"
                  :initial="{ opacity: 0, x: -10 }"
                  :animate="{ opacity: 1, x: 0 }"
                  :transition="{ duration: 0.2, delay: idx * 0.05 }"
                  class="p-3 rounded-lg border border-default"
                >
                  <div class="flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-xs font-mono text-default truncate" :title="script.url">
                        {{ shortenUrl(script.url) }}
                      </p>
                      <div class="flex items-center gap-2 mt-1">
                        <span class="text-xs font-mono text-sky-700 dark:text-sky-400">
                          {{ formatMs(script.scripting) }} eval
                        </span>
                        <span class="text-[10px] text-dimmed">·</span>
                        <span class="text-[10px] font-mono text-muted">
                          {{ formatMs(script.scriptParseCompile) }} parse
                        </span>
                      </div>
                    </div>
                    <span class="text-sm font-mono font-bold text-highlighted tabular-nums shrink-0">
                      {{ formatMs(script.total) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Opportunities -->
          <div v-if="result.opportunities.length > 0">
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-carbon-rocket" class="w-4 h-4 text-muted" />
              <span class="text-sm font-semibold">Optimization Opportunities</span>
            </div>
            <div class="grid sm:grid-cols-2 gap-2">
              <div
                v-for="(opp, idx) in result.opportunities"
                :key="opp.id"
                v-motion="{}"
                :initial="{ opacity: 0, y: 10 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.2, delay: idx * 0.03 }"
                class="p-3 rounded-lg border border-default hover:border-sky-500/50 transition-colors"
              >
                <div class="flex items-start gap-3">
                  <div
                    v-if="opp.savings?.ms"
                    class="shrink-0 px-2 py-1 rounded-md bg-sky-500/10 border border-sky-500/25"
                  >
                    <span class="text-sm font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                      -{{ formatMs(opp.savings.ms) }}
                    </span>
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-medium text-highlighted leading-snug">
                      {{ opp.title }}
                    </p>
                    <p v-if="opp.displayValue" class="text-xs text-muted mt-1">
                      {{ opp.displayValue }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="inp"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="result?.fetchedUrl || activeUrl"
          description="Monitor main-thread blocking and responsiveness across every route on your site."
        />
      </div>

      <!-- Feedback -->
      <div v-if="result || activeFieldInp || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="inp"
          :ready="Boolean(result || activeFieldInp)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl, strategy }"
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-7xl mx-auto">
        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="sky" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <h3 class="text-sm font-semibold text-highlighted mb-4">
            Related Tools
          </h3>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/tools/lcp-finder" variant="ghost" size="sm">
              <UIcon name="i-carbon-image" class="w-4 h-4 mr-1" />
              LCP Finder
            </UButton>
            <UButton to="/tools/lighthouse-score-calculator" variant="ghost" size="sm">
              <UIcon name="i-carbon-calculator" class="w-4 h-4 mr-1" />
              Performance Score Calculator
            </UButton>
            <UButton to="/learn-lighthouse/inp" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              INP Optimization Guide
            </UButton>
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              LCP Guide
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              CLS Guide
            </UButton>
            <UButton to="/glossary/inp" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              INP Glossary
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
