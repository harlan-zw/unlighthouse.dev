<script setup lang="ts">
import type { PsiFieldData } from '../../../server/utils/web-vitals'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-cursor-arrow-rays',
    ariaLabel: 'INP Analyzer',
  },
})

const faqs = [
  {
    question: 'What is Interaction to Next Paint (INP)?',
    answer: 'Interaction to Next Paint (INP) is a Core Web Vital that measures responsiveness. It tracks the delay between user interactions (clicks, taps, key presses) and the visual feedback. A good INP score is 200 milliseconds or less, indicating a responsive experience.',
  },
  {
    question: 'How is INP different from First Input Delay (FID)?',
    answer: 'INP replaced FID as a Core Web Vital in March 2024. While FID only measured the first interaction, INP measures ALL interactions throughout the page lifecycle and reports the worst one. This makes INP a more comprehensive measure of real-world interactivity.',
  },
  {
    question: 'What causes poor INP scores?',
    answer: 'Poor INP is typically caused by: long JavaScript tasks blocking the main thread, heavy third-party scripts (analytics, ads, widgets), unoptimized event handlers, layout thrashing from DOM manipulation, and large JavaScript bundles that take time to parse and execute.',
  },
  {
    question: 'How do I improve my INP score?',
    answer: 'To improve INP: break long tasks into smaller chunks using yield patterns, defer non-critical JavaScript, use code splitting to reduce bundle size, optimize event handlers to avoid forced layouts, move heavy computation to web workers, and audit third-party scripts for performance impact.',
  },
  {
    question: 'Why does lab data show TBT instead of INP?',
    answer: 'Total Blocking Time (TBT) is used as a lab proxy for INP because true INP requires real user interactions. TBT measures time spent on long tasks (>50ms) during page load, which correlates with interactivity. Field data from real users provides actual INP measurements.',
  },
]

useToolSeo({
  title: 'INP Analyzer - Test Interaction to Next Paint',
  description: 'Free INP testing tool. Analyze your Interaction to Next Paint score, find long tasks blocking the main thread, and improve responsiveness.',
  faqs,
})

const { trackUse } = useToolTracking('inp')

const loadingMessage = 'Analyzing interaction readiness with Lighthouse...'

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<InpResult>('inp-analyzer', {
  title: 'INP Analyzer',
  path: '/tools/inp-analyzer',
})
const loadingContainerRef = ref<HTMLElement | null>(null)

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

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

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  runBg(
    () => $fetch<InpResult>('/api/tools/inp', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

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
  scriptEvaluation: 'bg-cyan-500',
  other: 'bg-slate-400',
  styleLayout: 'bg-purple-500',
  paintCompositeRender: 'bg-green-500',
  scriptParseCompile: 'bg-orange-500',
  parseHTML: 'bg-blue-500',
  garbageCollection: 'bg-red-400',
}

function getCategoryColor(group: string) {
  return categoryColors[group] || 'bg-gray-400'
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

  // TBT score insights
  if (tbtScore >= 90) {
    items.push({
      type: 'positive',
      icon: 'i-heroicons-check-circle',
      title: 'Excellent responsiveness',
      description: 'Your page has minimal main thread blocking. Users will experience smooth interactions.',
    })
  }
  else if (tbtScore >= 50) {
    items.push({
      type: 'info',
      icon: 'i-heroicons-information-circle',
      title: 'Moderate blocking time',
      description: 'Some interactions may feel slightly delayed. Consider optimizing JavaScript execution.',
    })
  }
  else {
    items.push({
      type: 'warning',
      icon: 'i-heroicons-exclamation-triangle',
      title: 'High blocking time detected',
      description: 'Users may experience noticeable delays when interacting with your page. Focus on reducing long tasks.',
    })
  }

  // Long tasks insights
  if (taskMetrics) {
    if (taskMetrics.numTasksOver500ms > 0) {
      items.push({
        type: 'warning',
        icon: 'i-heroicons-clock',
        title: `${taskMetrics.numTasksOver500ms} extremely long task${taskMetrics.numTasksOver500ms > 1
          ? 's'
          : ''} (>500ms)`,
        description: 'Tasks over 500ms cause significant input delay. Break these into smaller chunks using requestIdleCallback or setTimeout.',
      })
    }
    else if (taskMetrics.numTasksOver100ms > 3) {
      items.push({
        type: 'warning',
        icon: 'i-heroicons-queue-list',
        title: `${taskMetrics.numTasksOver100ms} long tasks (>100ms)`,
        description: 'Multiple long tasks are blocking the main thread. Consider code splitting and lazy loading.',
      })
    }
  }

  // Third-party blocking
  const totalThirdPartyBlocking = thirdParties.reduce((sum, tp) => sum + tp.blockingTime, 0)
  if (totalThirdPartyBlocking > 200) {
    items.push({
      type: 'warning',
      icon: 'i-heroicons-cube-transparent',
      title: `Third-party scripts blocking for ${formatMs(totalThirdPartyBlocking)}`,
      description: 'Consider loading non-critical scripts with async/defer, using Partytown, or replacing heavy widgets.',
    })
  }

  // Framework-specific tips
  if (framework === 'nuxt' && tbtScore < 90) {
    items.push({
      type: 'info',
      icon: 'i-logos-nuxt-icon',
      title: 'Nuxt optimization tips',
      description: 'Use <LazyComponent> for below-fold content, enable experimental.payloadExtraction, and consider using nuxt-delay-hydration for non-critical interactivity.',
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
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="cyan" />

    <ToolPageHero
      title="INP"
      accent="Analyzer"
      description="Find what's blocking your main thread and slowing down interactions."
      color="cyan"
    />

    <ToolCard icon="i-heroicons-cursor-arrow-rays" title="INP Analysis" color="cyan" max-width="max-w-5xl">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-gray-200 dark:border-gray-800">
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
              :disabled="!urlInput.trim() || loading"
              class="bg-cyan-600 hover:bg-cyan-500 text-white font-medium flex-1 sm:flex-none"
            >
              <span class="sm:hidden">Analyze</span>
              <span class="hidden sm:inline">Analyze Interactivity</span>
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading State -->
      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="cyan" :started-at="startedAt" expected="Usually 10 to 30 seconds." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Empty State -->
      <ToolEmptyState v-if="!result && !loading && !error" icon="i-heroicons-cursor-arrow-rays" message="Enter a URL to analyze INP" />

      <!-- Results -->
      <div v-if="result" class="p-4 sm:p-6">
        <!-- Real INP, when CrUX has enough traffic on this URL to report it -->
        <div
          v-if="result.field?.inp"
          class="mb-6 p-4 rounded-xl border"
          :class="{
            'border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/30': result.field.inp.rating === 'good',
            'border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/30': result.field.inp.rating === 'needs-improvement',
            'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30': result.field.inp.rating === 'poor',
          }"
        >
          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span
              class="text-2xl sm:text-3xl font-bold tabular-nums"
              :class="{
                'text-green-700 dark:text-green-400': result.field.inp.rating === 'good',
                'text-orange-700 dark:text-orange-400': result.field.inp.rating === 'needs-improvement',
                'text-red-700 dark:text-red-400': result.field.inp.rating === 'poor',
              }"
            >{{ result.field.inp.displayValue }}</span>
            <span class="text-sm font-medium text-gray-700 dark:text-gray-300">Real INP, 75th percentile</span>
            <span class="text-xs text-gray-500">Chrome UX Report</span>
          </div>
          <ToolFieldSource :source="result.field.source" class="mt-3" />
          <div class="mt-3 flex h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
            <div class="bg-green-500" :style="{ width: `${result.field.inp.histogram.good}%` }" />
            <div class="bg-orange-400" :style="{ width: `${result.field.inp.histogram.needsImprovement}%` }" />
            <div class="bg-red-500" :style="{ width: `${result.field.inp.histogram.poor}%` }" />
          </div>
          <div class="mt-2 text-xs text-gray-600 dark:text-gray-400">
            {{ result.field.inp.histogram.good }}% of visits are good, {{ result.field.inp.histogram.needsImprovement }}% need improvement, {{ result.field.inp.histogram.poor }}% are poor.
          </div>
        </div>
        <div v-else class="mb-6 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-600 dark:text-gray-400">
          No field INP is available for this URL or origin. Chrome only reports it once a page gets enough traffic, so everything below is lab data, with Total Blocking Time standing in for INP.
        </div>

        <!-- Hero: Score + TBT Info -->
        <div class="flex flex-col sm:flex-row gap-4 mb-6">
          <!-- TBT Score Card -->
          <div class="sm:w-1/2 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 space-y-4">
            <div class="flex items-center gap-3 sm:gap-4">
              <div
                class="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-white text-lg sm:text-xl font-bold shadow-lg shrink-0 relative"
                :class="{
                  'bg-green-500': result.tbt.score >= 90,
                  'bg-orange-500': result.tbt.score >= 50 && result.tbt.score < 90,
                  'bg-red-500': result.tbt.score < 50,
                }"
              >
                <!-- Pulse ring for emphasis -->
                <div
                  class="absolute inset-0 rounded-full animate-ping opacity-20"
                  :class="{
                    'bg-green-500': result.tbt.score >= 90,
                    'bg-orange-500': result.tbt.score >= 50 && result.tbt.score < 90,
                    'bg-red-500': result.tbt.score < 50,
                  }"
                  style="animation-duration: 2s;"
                />
                {{ Math.round(result.tbt.score) }}
              </div>
              <div class="min-w-0">
                <div
                  class="text-xl sm:text-2xl font-bold tabular-nums"
                  :class="{
                    'text-green-600 dark:text-green-400': result.tbt.score >= 90,
                    'text-orange-600 dark:text-orange-400': result.tbt.score >= 50 && result.tbt.score < 90,
                    'text-red-600 dark:text-red-400': result.tbt.score < 50,
                  }"
                >
                  {{ result.tbt.displayValue }}
                </div>
                <div class="text-xs text-gray-500">
                  Total Blocking Time
                </div>
                <div class="text-[10px] text-gray-400 mt-0.5">
                  Lab proxy for INP
                </div>
              </div>
            </div>

            <!-- Task metrics badges -->
            <div v-if="result.taskMetrics" class="flex flex-wrap gap-2">
              <span
                class="px-2 py-1 rounded-md text-xs font-medium"
                :class="result.taskMetrics.numTasksOver50ms > 5
                  ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'"
              >
                {{ result.taskMetrics.numTasksOver50ms }} tasks &gt;50ms
              </span>
              <span
                v-if="result.taskMetrics.numTasksOver100ms > 0"
                class="px-2 py-1 rounded-md text-xs font-medium bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300"
              >
                {{ result.taskMetrics.numTasksOver100ms }} tasks &gt;100ms
              </span>
              <span
                v-if="result.taskMetrics.numTasksOver500ms > 0"
                class="px-2 py-1 rounded-md text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300"
              >
                {{ result.taskMetrics.numTasksOver500ms }} tasks &gt;500ms
              </span>
            </div>

            <!-- Framework badge -->
            <div v-if="result.framework" class="flex items-center gap-2">
              <span
                class="px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1.5"
                :class="{
                  'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300': result.framework === 'nuxt',
                  'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300': result.framework === 'next',
                  'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300': result.framework === 'vite',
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
          <div class="sm:w-1/2 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50">
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-heroicons-chart-bar" class="w-4 h-4 text-cyan-500" />
              <span class="text-sm font-semibold">TBT Threshold</span>
            </div>
            <div class="relative">
              <div class="flex h-3 rounded-full overflow-hidden shadow-inner">
                <div class="flex-[2] bg-gradient-to-r from-green-400 to-green-500" />
                <div class="flex-[4] bg-gradient-to-r from-orange-400 to-orange-500" />
                <div class="flex-[3] bg-gradient-to-r from-red-400 to-red-500" />
              </div>
              <!-- Position indicator -->
              <div
                class="absolute top-0 -translate-x-1/2 transition-all duration-500"
                :style="{ left: `${thresholdPosition}%` }"
              >
                <div class="flex flex-col items-center">
                  <div
                    class="w-4 h-4 rounded-full border-2 border-white dark:border-gray-800 shadow-md"
                    :class="{
                      'bg-green-500': result.tbt.score >= 90,
                      'bg-orange-500': result.tbt.score >= 50 && result.tbt.score < 90,
                      'bg-red-500': result.tbt.score < 50,
                    }"
                  />
                  <div class="w-0.5 h-2 bg-gray-400 dark:bg-gray-600" />
                  <span class="text-[10px] font-bold tabular-nums mt-0.5">{{ result.tbt.displayValue }}</span>
                </div>
              </div>
            </div>
            <div class="flex justify-between mt-6 text-[10px] text-gray-500">
              <span>0ms</span>
              <span class="text-green-600 font-medium hidden sm:inline">≤200ms Good</span>
              <span class="text-green-600 font-medium sm:hidden">Good</span>
              <span class="text-orange-500">600ms</span>
              <span class="text-red-500">Poor</span>
            </div>
          </div>
        </div>

        <ToolInsightList :insights="insights" />

        <!-- Main Thread Breakdown - Oscilloscope Style -->
        <div class="mb-6 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div class="px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon name="i-heroicons-cpu-chip" class="w-4 h-4 text-cyan-500" />
                <span class="text-sm font-semibold">Main Thread Breakdown</span>
              </div>
              <span class="text-xs text-gray-500 tabular-nums">{{ formatMs(result.mainThread.total) }} total</span>
            </div>
          </div>
          <div class="p-4 bg-gray-900">
            <!-- Oscilloscope-style stacked bar -->
            <div class="relative">
              <!-- Grid lines -->
              <div class="absolute inset-0 flex">
                <div v-for="i in 10" :key="i" class="flex-1 border-r border-gray-800/50" />
              </div>
              <!-- Stacked bar -->
              <div class="relative flex h-8 rounded overflow-hidden">
                <div
                  v-for="(item, idx) in result.mainThread.items"
                  :key="item.group"
                  v-motion="{}"
                  :initial="{ width: 0 }"
                  :animate="{ width: `${(item.duration / result.mainThread.total) * 100}%` }"
                  :transition="{ duration: 0.5, delay: idx * 0.05 }"
                  :class="getCategoryColor(item.group)"
                  class="min-w-[2px] relative group cursor-pointer"
                >
                  <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    {{ item.label }}: {{ formatMs(item.duration) }}
                  </div>
                </div>
              </div>
            </div>
            <!-- Legend -->
            <div class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2">
              <div
                v-for="item in result.mainThread.items.slice(0, 6)"
                :key="item.group"
                class="flex items-center gap-1.5 text-xs min-w-0"
              >
                <span :class="getCategoryColor(item.group)" class="w-2 h-2 rounded-sm shrink-0" />
                <span class="text-gray-400 truncate flex-1 text-[10px] sm:text-xs">{{ item.label }}</span>
                <span class="text-gray-300 font-medium tabular-nums shrink-0 text-[10px] sm:text-xs">{{ formatMs(item.duration) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- CrUX Field Data (INP from real users) -->
        <div class="mb-6">
          <ToolCruxFieldDataCard
            metric="inp"
            :url="urlInput"
            :form-factor="strategy === 'mobile' ? 'PHONE' : 'DESKTOP'"
          />
        </div>

        <div class="grid lg:grid-cols-2 gap-6">
          <!-- Left: Third-Party Impact -->
          <div>
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-heroicons-cube-transparent" class="w-4 h-4 text-orange-500" />
              <span class="text-sm font-semibold">Third-Party Blocking</span>
            </div>

            <div v-if="result.thirdParties.length === 0" class="text-center py-8 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30">
              <UIcon name="i-heroicons-check-circle" class="w-8 h-8 text-green-500 mx-auto mb-2" />
              <p class="text-sm text-gray-600 dark:text-gray-400">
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
                class="p-3 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-orange-300 dark:hover:border-orange-800 transition-colors"
              >
                <div class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {{ tp.entity }}
                    </p>
                    <div class="flex items-center gap-2 mt-1">
                      <span class="text-[10px] text-gray-500">
                        {{ formatBytes(tp.transferSize) }}
                      </span>
                      <span class="text-[10px] text-gray-400">•</span>
                      <span class="text-[10px] text-gray-500">
                        {{ formatMs(tp.mainThreadTime) }} main thread
                      </span>
                    </div>
                  </div>
                  <div class="shrink-0 px-2 py-1 rounded-md bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800/50">
                    <span class="text-sm font-bold text-orange-700 dark:text-orange-300 tabular-nums">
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
              <UIcon name="i-heroicons-code-bracket" class="w-4 h-4 text-cyan-500" />
              <span class="text-sm font-semibold">Script Evaluation</span>
            </div>

            <div v-if="result.scripts.length === 0" class="text-center py-8 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30">
              <UIcon name="i-heroicons-check-circle" class="w-8 h-8 text-green-500 mx-auto mb-2" />
              <p class="text-sm text-gray-600 dark:text-gray-400">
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
                class="p-3 rounded-lg border border-gray-200 dark:border-gray-800"
              >
                <div class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-xs font-mono text-gray-700 dark:text-gray-300 truncate" :title="script.url">
                      {{ shortenUrl(script.url) }}
                    </p>
                    <div class="flex items-center gap-2 mt-1">
                      <span class="text-[10px] text-cyan-600 dark:text-cyan-400">
                        {{ formatMs(script.scripting) }} eval
                      </span>
                      <span class="text-[10px] text-gray-400">•</span>
                      <span class="text-[10px] text-gray-500">
                        {{ formatMs(script.scriptParseCompile) }} parse
                      </span>
                    </div>
                  </div>
                  <span class="text-sm font-bold text-gray-900 dark:text-white tabular-nums shrink-0">
                    {{ formatMs(script.total) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Opportunities -->
        <div v-if="result.opportunities.length > 0" class="mt-6">
          <div class="flex items-center gap-2 mb-3">
            <UIcon name="i-heroicons-rocket-launch" class="w-4 h-4 text-cyan-500" />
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
              class="p-3 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-cyan-300 dark:hover:border-cyan-800 transition-colors"
            >
              <div class="flex items-start gap-3">
                <div
                  v-if="opp.savings?.ms"
                  class="shrink-0 px-2 py-1 rounded-md bg-cyan-100 dark:bg-cyan-900/30 border border-cyan-200 dark:border-cyan-800/50"
                >
                  <span class="text-sm font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
                    -{{ formatMs(opp.savings.ms) }}
                  </span>
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-medium text-gray-900 dark:text-white leading-snug">
                    {{ opp.title }}
                  </p>
                  <p v-if="opp.displayValue" class="text-xs text-gray-500 mt-1">
                    {{ opp.displayValue }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- CTA Banner -->
        <div class="mt-6 p-3 sm:p-4 rounded-xl bg-gradient-to-r from-cyan-50 to-teal-50 dark:from-cyan-950/30 dark:to-teal-950/30 border border-cyan-200 dark:border-cyan-800">
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="text-center sm:text-left">
              <p class="text-sm font-medium text-gray-900 dark:text-white">
                Want the full performance report?
              </p>
              <p class="text-xs text-gray-500">
                See all Core Web Vitals and optimization opportunities
              </p>
            </div>
            <UButton :to="`/tools/pagespeed-insights-performance?url=${encodeURIComponent(urlInput)}`" size="sm" class="w-full sm:w-auto">
              View Full Report
            </UButton>
          </div>
        </div>

        <!-- Feedback -->
        <ToolFeedback tool-id="inp" :ready="!!result" :context="{ url: urlInput, strategy }" />
      </div>
    </ToolCard>

    <!-- Educational Content -->
    <section v-if="!result" class="px-3 sm:px-6 lg:px-8">
      <div class="max-w-6xl mx-auto">
        <!-- What is INP -->
        <div class="mb-10 grid md:grid-cols-[1fr_280px] lg:grid-cols-[1fr_320px] gap-4 sm:gap-6 lg:gap-8 items-start">
          <!-- Left: Text Content -->
          <div>
            <h2 class="text-lg sm:text-xl lg:text-2xl font-bold mb-3 text-gray-900 dark:text-white">
              What is Interaction to Next Paint?
            </h2>
            <p class="text-sm text-gray-600 dark:text-gray-400 mb-4 leading-relaxed">
              INP measures how quickly your page responds to user interactions like clicks, taps, and keyboard input.
              It captures the <strong class="text-gray-900 dark:text-white">worst interaction latency</strong> during a page visit,
              reporting when the browser finally paints a response. Google replaced FID with INP as a
              <a href="https://web.dev/vitals/" target="_blank" class="text-cyan-600 dark:text-cyan-400 hover:underline">Core Web Vital</a>
              in March 2024.
            </p>
            <p class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              Since INP requires real user interactions, lab tools like Lighthouse use
              <NuxtLink to="/glossary/tbt" class="font-semibold text-gray-900 dark:text-white hover:text-cyan-600 dark:hover:text-cyan-400 hover:underline">
                Total Blocking Time (TBT)
              </NuxtLink>
              as a proxy. TBT measures how long the main thread was blocked by long tasks during page load—a strong predictor of poor INP.
            </p>
          </div>

          <!-- Right: INP Timeline Visualization -->
          <div class="relative bg-gray-900 rounded-xl p-4 overflow-hidden">
            <div class="absolute top-0 left-1/4 w-24 h-24 bg-cyan-500/20 rounded-full blur-2xl" />
            <div class="absolute bottom-0 right-1/4 w-24 h-24 bg-cyan-600/15 rounded-full blur-2xl" />

            <div class="relative">
              <h3 class="text-xs font-semibold text-white mb-3 flex items-center gap-1.5">
                <UIcon name="i-heroicons-cursor-arrow-rays" class="w-3.5 h-3.5 text-cyan-400" />
                INP Timeline
              </h3>

              <div class="space-y-3">
                <div class="flex items-center gap-2">
                  <div class="w-14 text-[10px] text-gray-400 text-right shrink-0">
                    Click
                  </div>
                  <div class="flex-1 flex items-center gap-1">
                    <div class="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                    <div class="h-0.5 bg-gray-700 flex-1" />
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <div class="w-14 text-[10px] text-orange-400 text-right shrink-0">
                    Processing
                  </div>
                  <div class="flex-1">
                    <div class="h-2 bg-gradient-to-r from-orange-600 to-orange-400 rounded-full w-3/5" />
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <div class="w-14 text-[10px] text-green-400 text-right font-bold shrink-0">
                    Paint
                  </div>
                  <div class="flex-1">
                    <div class="h-2 bg-gradient-to-r from-green-500 to-green-400 rounded-full w-4/5" />
                  </div>
                </div>
              </div>

              <div class="mt-4 pt-3 border-t border-gray-800">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="text-gray-400">Good INP</span>
                  <span class="text-green-400 font-bold">≤200ms</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Causes -->
        <div class="mb-12 relative overflow-hidden rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
          <div class="p-5 sm:p-6">
            <div class="flex items-center gap-2 mb-6">
              <span class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-600">
                <UIcon name="i-heroicons-exclamation-triangle" class="w-4 h-4 text-white" />
              </span>
              <h2 class="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                Common Causes of Poor INP
              </h2>
            </div>

            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-code-bracket" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    <NuxtLink to="/learn-lighthouse/inp/long-running-javascript" class="underline hover:text-cyan-600 dark:hover:text-cyan-400">
                      Long Tasks
                    </NuxtLink>
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  JavaScript executing for &gt;50ms blocks the main thread. Break up work with <code class="text-cyan-600 dark:text-cyan-400">requestIdleCallback</code> or <code class="text-cyan-600 dark:text-cyan-400">scheduler.yield()</code>.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-cube-transparent" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    <NuxtLink to="/learn-lighthouse/inp/third-party-scripts" class="underline hover:text-cyan-600 dark:hover:text-cyan-400">
                      Third-Party Scripts
                    </NuxtLink>
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  Analytics, chat widgets, and ads often block the main thread. Load them async or use Partytown to run in a web worker.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-arrow-path" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    <NuxtLink to="/learn-lighthouse/inp/hydration-issues" class="underline hover:text-cyan-600 dark:hover:text-cyan-400">
                      Hydration
                    </NuxtLink>
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  Framework hydration can block interactions. Use progressive hydration, islands architecture, or server components.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-squares-2x2" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    <NuxtLink to="/learn-lighthouse/inp/dom-size" class="underline hover:text-cyan-600 dark:hover:text-cyan-400">
                      Large DOM
                    </NuxtLink>
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  Too many DOM nodes slow down style calculations and layout. Keep nodes under 1,500 and virtualize long lists.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-paint-brush" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    <NuxtLink to="/learn-lighthouse/inp/heavy-dom-operations" class="underline hover:text-cyan-600 dark:hover:text-cyan-400">
                      Layout Thrashing
                    </NuxtLink>
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  Reading and writing layout properties in a loop forces synchronous reflows. Batch DOM reads and writes.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
                <div class="flex items-center gap-2 mb-2">
                  <UIcon name="i-heroicons-archive-box" class="w-5 h-5 text-cyan-500" />
                  <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                    Bundle Size
                  </h3>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400">
                  Large JavaScript bundles take longer to parse and execute. Use code splitting, tree shaking, and lazy loading.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="cyan" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white mb-4">
            Related Tools
          </h3>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/tools/lcp-finder" variant="ghost" size="sm">
              <UIcon name="i-heroicons-photo" class="w-4 h-4 mr-1" />
              LCP Finder
            </UButton>
            <UButton to="/tools/lighthouse-score-calculator" variant="ghost" size="sm">
              <UIcon name="i-heroicons-calculator" class="w-4 h-4 mr-1" />
              Performance Score Calculator
            </UButton>
            <UButton to="/learn-lighthouse/inp" variant="ghost" size="sm">
              <UIcon name="i-heroicons-academic-cap" class="w-4 h-4 mr-1" />
              INP Optimization Guide
            </UButton>
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-heroicons-academic-cap" class="w-4 h-4 mr-1" />
              LCP Guide
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="ghost" size="sm">
              <UIcon name="i-heroicons-academic-cap" class="w-4 h-4 mr-1" />
              CLS Guide
            </UButton>
            <UButton to="/glossary/inp" variant="ghost" size="sm">
              <UIcon name="i-heroicons-book-open" class="w-4 h-4 mr-1" />
              INP Glossary
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
