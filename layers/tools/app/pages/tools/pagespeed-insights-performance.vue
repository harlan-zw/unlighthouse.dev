<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-chart-bar',
    ariaLabel: 'PageSpeed Insights Performance',
  },
})

const faqs = [
  {
    question: 'What is PageSpeed Insights?',
    answer: 'PageSpeed Insights (PSI) is a Google service that combines Lighthouse lab diagnostics with available Chrome UX Report (CrUX) field data. This tool runs the Lighthouse lab portion through the PSI API and breaks down LCP phases, resource weights, third-party scripts, and main-thread work. To inspect CrUX field data, use Core Web Vitals Checker or Core Web Vitals Compare.',
  },
  {
    question: 'What is the difference between PageSpeed Insights and Lighthouse?',
    answer: 'PageSpeed Insights (PSI) runs Lighthouse on Google\'s servers and can display available Chrome UX Report (CrUX) field data alongside lab audits. Lighthouse in Chrome DevTools runs locally on your machine. This report shows Lighthouse lab diagnostics only; compare CrUX field metrics in Core Web Vitals Compare.',
  },
  {
    question: 'Why is my mobile score lower than desktop?',
    answer: 'Mobile Lighthouse runs apply 4x CPU throttling and simulated 4G network limits to model a mid-range phone. Desktop runs use minimal throttling, so pages with heavy JavaScript score lower on mobile.',
  },
  {
    question: 'How do I improve my Lighthouse Performance score?',
    answer: 'Focus on the highest-weight lab metrics: cut Total Blocking Time (30% weight) by reducing long JavaScript tasks, speed up Largest Contentful Paint (25%) by prioritizing the LCP resource, and reduce Cumulative Layout Shift (25%) by reserving layout space for images and embeds.',
  },
]

useToolSeo({
  title: 'PageSpeed Insights Report: Lighthouse Lab Diagnostics',
  description: 'Run a Lighthouse lab performance report through the PageSpeed Insights API. Inspect LCP breakdown, resource weights, third-party costs, and main-thread work.',
  faqs,
})

const { trackUse } = useToolTracking('pagespeed-insights')

const loadingMessage = 'Running a full PageSpeed Insights audit...'

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<PsiResult>('pagespeed-insights', {
  title: 'PageSpeed Insights',
  path: '/tools/pagespeed-insights-performance',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const screenshotRef = ref<HTMLElement | null>(null)
const expandedThirdParties = ref<Set<string>>(new Set())

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)

interface PsiMetric {
  id: string
  title: string
  shortTitle: string
  displayValue: string
  numericValue: number
  score: number
  thresholds: { good: number, poor: number }
}

interface PsiResult {
  url: string
  fetchedUrl: string
  timestamp: number
  strategy: 'mobile' | 'desktop'
  framework: string | null
  performanceScore: number
  metrics: PsiMetric[]
  lcp: {
    value: number
    displayValue: string
    score: number
    phases: Array<{ id: string, label: string, duration: number }>
    element: {
      tagName: string
      snippet: string
      selector: string
      type: string
      boundingRect?: { top: number, left: number, right: number, bottom: number, width: number, height: number }
    } | null
    discovery: {
      eagerlyLoaded: boolean | null
      requestDiscoverable: boolean | null
      priorityHinted: boolean | null
    } | null
  }
  resources: Array<{ type: string, label: string, count: number, size: number }>
  thirdParties: Array<{
    entity: string
    size: number
    mainThreadTime: number
    subItems: Array<{ url: string, transferSize: number, mainThreadTime: number }>
  }>
  mainThread: {
    total: number
    items: Array<{ group: string, label: string, duration: number }>
  }
  opportunities: Array<{
    id: string
    title: string
    description: string
    displayValue: string
    score: number
    savings: { lcp: number, fcp: number, tbt: number, bytes: number } | null
  }>
  diagnostics: {
    totalRequests: number
    totalSize: number
    numScripts: number
    numStylesheets: number
    numFonts: number
    numTasksOver50ms: number
    numTasksOver100ms: number
    mainDocumentSize: number
    maxRtt: number
  } | null
  filmstrip: Array<{ timing: number, data: string }>
  screenshot: { data: string, width: number, height: number } | null
}

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  runBg(
    () => $fetch<PsiResult>('/api/tools/pagespeed-insights', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

const resourceColors: Record<string, string> = {
  'script': 'bg-amber-500',
  'font': 'bg-rose-500',
  'stylesheet': 'bg-sky-500',
  'document': 'bg-emerald-500',
  'image': 'bg-rose-400',
  'other': 'bg-zinc-400',
  'media': 'bg-sky-400',
  'third-party': 'bg-rose-600',
  'total': 'bg-zinc-600',
}

const mainThreadColors: Record<string, string> = {
  scriptEvaluation: 'bg-amber-500',
  styleLayout: 'bg-sky-500',
  scriptParseCompile: 'bg-amber-600',
  paintCompositeRender: 'bg-emerald-500',
  parseHTML: 'bg-rose-500',
  garbageCollection: 'bg-rose-400',
  other: 'bg-zinc-400',
}

function toggleThirdParty(entity: string) {
  if (expandedThirdParties.value.has(entity))
    expandedThirdParties.value.delete(entity)
  else
    expandedThirdParties.value.add(entity)
}

const reducedMotion = usePreferredReducedMotion()

function scrollToLcpElement() {
  const container = screenshotRef.value
  const val = result.value
  if (!container || !val?.lcp.element?.boundingRect || !val.screenshot)
    return
  const containerWidth = container.clientWidth
  const scale = containerWidth / val.screenshot.width
  const scaledTop = val.lcp.element.boundingRect.top * scale
  const containerHeight = container.clientHeight
  const scrollTop = Math.max(0, scaledTop - containerHeight / 3)
  container.scrollTo({
    top: scrollTop,
    behavior: reducedMotion.value === 'reduce'
      ? 'auto'
      : 'smooth',
  })
}

watch(() => result.value?.lcp.element, (el) => {
  if (el?.boundingRect && result.value?.screenshot) {
    nextTick(() => setTimeout(scrollToLcpElement, 100))
  }
})

// Computed for filtered resources (exclude total and third-party for visualization)
const visualResources = computed(() => {
  if (!result.value)
    return []
  return result.value.resources.filter(r => r.type !== 'total' && r.type !== 'third-party' && r.size > 0)
})

const totalResourceSize = computed(() => {
  return result.value?.resources.find(r => r.type === 'total')?.size || 0
})
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="blue" />

    <ToolPageHero
      title="PageSpeed Insights"
      accent="Performance"
      description="Inspect Lighthouse lab metrics, LCP breakdown, resource weights, third-party costs, and main-thread work via the PageSpeed Insights API."
      color="blue"
    />

    <ToolCard icon="i-carbon-chart-bar" title="Performance Analysis" color="blue">
      <!-- Input -->
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="flex flex-col gap-3" @submit.prevent="analyze">
          <UInput
            v-model="urlInput"
            placeholder="Enter URL (e.g., example.com)"
            size="lg"
            class="flex-1"
            icon="i-carbon-globe"
            :disabled="loading"
          />
          <div class="flex gap-2 justify-between sm:justify-start">
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton
              type="submit"
              size="lg"
              :disabled="!urlInput.trim() || loading"
              color="primary"
              class="flex-1 sm:flex-none"
            >
              <span class="sm:hidden">Analyze</span>
              <span class="hidden sm:inline">Run Full Analysis</span>
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="blue" :started-at="startedAt" expected="Usually 10 to 30 seconds." background />

      <!-- Error -->
      <div v-if="error" class="mx-4 sm:mx-6 my-4">
        <ToolError :error="error" />
      </div>

      <!-- Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-8">
        <!-- Performance Score Hero -->
        <div class="text-center">
          <div class="inline-block">
            <div
              class="relative w-32 h-32 mx-auto"
            >
              <!-- Outer ring -->
              <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="8"
                  class="text-gray-200 dark:text-gray-700"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="8"
                  stroke-linecap="round"
                  :stroke-dasharray="`${result.performanceScore * 3.39} 339`"
                  :class="getScoreColor(result.performanceScore)"
                  class="transition-all duration-1000"
                />
              </svg>
              <!-- Score text -->
              <div class="absolute inset-0 flex items-center justify-center">
                <span class="text-4xl font-bold tabular-nums" :class="getScoreColor(result.performanceScore)">
                  {{ result.performanceScore }}
                </span>
              </div>
            </div>
            <div class="mt-3 text-lg font-semibold text-highlighted">
              Performance Score
            </div>
            <div class="text-sm text-muted truncate max-w-xs">
              {{ result.fetchedUrl }}
            </div>
            <div class="mt-2 flex items-center justify-center gap-2">
              <span class="px-2 py-0.5 text-xs font-medium rounded bg-accented text-muted">
                {{ result.strategy === 'mobile' ? 'Mobile' : 'Desktop' }}
              </span>
              <span
                v-if="result.framework"
                class="px-2 py-0.5 text-xs font-medium rounded flex items-center gap-1"
                :class="{
                  'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300': result.framework === 'nuxt',
                  'bg-muted text-default': result.framework === 'next',
                  'bg-amber-500/15 text-amber-700 dark:text-amber-300': result.framework === 'vite',
                }"
              >
                <UIcon v-if="result.framework === 'nuxt'" name="i-logos-nuxt-icon" class="w-3 h-3" />
                <UIcon v-else-if="result.framework === 'next'" name="i-logos-nextjs-icon" class="w-3 h-3" />
                <UIcon v-else-if="result.framework === 'vite'" name="i-logos-vitejs" class="w-3 h-3" />
                {{ result.framework === 'nuxt' ? 'Nuxt' : result.framework === 'next' ? 'Next.js' : 'Vite' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Core Web Vitals Grid -->
        <div>
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-flash" class="w-5 h-5 text-blue-500" />
            <h3 class="text-lg font-semibold">
              Performance metrics
            </h3>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div
              v-for="(metric, idx) in result.metrics"
              :key="metric.id"
              v-motion="{}"
              :initial="{ opacity: 0, y: 10 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.2, delay: idx * 0.05 }"
              class="p-4 rounded-xl border border-default bg-muted/40"
            >
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-medium text-muted">{{ metric.shortTitle }}</span>
                <div
                  class="w-6 h-6 rounded-full flex items-center justify-center font-mono tabular-nums text-xs font-bold text-[#07080A]"
                  :class="getScoreBg(metric.score)"
                >
                  {{ metric.score }}
                </div>
              </div>
              <div class="text-xl font-bold font-mono tabular-nums" :class="getScoreColor(metric.score)">
                {{ metric.displayValue }}
              </div>
              <div class="text-xs text-muted mt-1 truncate">
                {{ metric.title }}
              </div>
              <!-- Threshold bar -->
              <div class="mt-3 h-1.5 rounded-full overflow-hidden flex">
                <div class="flex-[2.5] bg-emerald-500" />
                <div class="flex-[1.5] bg-amber-500" />
                <div class="flex-[2] bg-rose-500" />
              </div>
            </div>
          </div>
        </div>

        <!-- Filmstrip Timeline -->
        <div v-if="result.filmstrip.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-video" class="w-5 h-5 text-blue-500" />
            <h3 class="text-lg font-semibold">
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
                <div class="w-16 h-28 sm:w-24 sm:h-44 rounded-lg overflow-hidden border border-default bg-muted">
                  <img
                    :src="frame.data"
                    :alt="`Frame at ${formatMs(frame.timing)}`"
                    width="96"
                    height="176"
                    class="w-full h-full object-cover object-top"
                  >
                </div>
                <span class="text-[9px] sm:text-[10px] font-medium text-muted mt-1 tabular-nums">{{ formatMs(frame.timing) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- LCP Element + Screenshot -->
        <div v-if="result.lcp.element" class="grid lg:grid-cols-2 gap-6">
          <!-- Screenshot -->
          <div v-if="result.screenshot">
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-carbon-image" class="w-5 h-5 text-primary" />
              <h3 class="text-sm font-semibold">
                LCP Element
              </h3>
            </div>
            <div
              ref="screenshotRef"
              class="rounded-xl overflow-hidden border border-default bg-muted max-h-[300px] overflow-y-auto"
            >
              <div class="relative w-full">
                <img
                  :src="result.screenshot.data"
                  alt="Page screenshot"
                  :width="result.screenshot.width"
                  :height="result.screenshot.height"
                  class="w-full h-auto block"
                >
                <div
                  v-if="result.lcp.element.boundingRect"
                  class="absolute border-2 border-emerald-500 bg-emerald-500/20 rounded-sm pointer-events-none"
                  :style="{
                    top: `${(result.lcp.element.boundingRect.top / result.screenshot.height) * 100}%`,
                    left: `${(result.lcp.element.boundingRect.left / result.screenshot.width) * 100}%`,
                    width: `${(result.lcp.element.boundingRect.width / result.screenshot.width) * 100}%`,
                    height: `${(result.lcp.element.boundingRect.height / result.screenshot.height) * 100}%`,
                  }"
                >
                  <span class="absolute -top-5 left-0 px-1.5 py-0.5 text-[9px] font-medium bg-emerald-600 text-white rounded whitespace-nowrap">
                    LCP
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- LCP Details -->
          <div class="space-y-4">
            <!-- LCP Score & Time -->
            <div class="p-4 rounded-xl bg-muted/60">
              <div class="flex items-center gap-4 mb-4">
                <div
                  class="w-14 h-14 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-xl font-bold ring-4"
                  :class="[getScoreBg(result.lcp.score), getScoreRing(result.lcp.score)]"
                >
                  {{ result.lcp.score }}
                </div>
                <div>
                  <div class="text-2xl font-bold tabular-nums" :class="getScoreColor(result.lcp.score)">
                    {{ result.lcp.displayValue }}
                  </div>
                  <div class="text-xs text-muted">
                    Largest Contentful Paint
                  </div>
                </div>
              </div>

              <!-- Element Info -->
              <div class="flex items-center gap-2 mb-2 flex-wrap">
                <span class="px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 rounded">
                  {{ result.lcp.element.type }}
                </span>
                <code class="text-xs text-muted">&lt;{{ result.lcp.element.tagName }}&gt;</code>
              </div>
              <p class="text-sm text-default line-clamp-2">
                {{ result.lcp.element.snippet }}
              </p>
              <code v-if="result.lcp.element.selector" class="block mt-2 text-[10px] text-primary truncate">
                {{ result.lcp.element.selector }}
              </code>
            </div>

            <!-- LCP Phases -->
            <div v-if="result.lcp.phases.length" class="p-4 rounded-xl border border-default">
              <div class="text-sm font-semibold mb-3">
                Time Breakdown
              </div>
              <div class="flex h-4 rounded-lg overflow-hidden mb-3">
                <div
                  v-for="(phase, idx) in result.lcp.phases"
                  :key="phase.id"
                  :style="{ width: `${(phase.duration / result.lcp.value) * 100}%` }"
                  :class="[idx === 0 ? 'bg-sky-500' : idx === 1 ? 'bg-emerald-500' : 'bg-amber-500']"
                  class="min-w-[4px]"
                />
              </div>
              <div class="space-y-1">
                <div
                  v-for="(phase, idx) in result.lcp.phases"
                  :key="phase.id"
                  class="flex items-center justify-between text-xs"
                >
                  <div class="flex items-center gap-2">
                    <span
                      :class="[idx === 0 ? 'bg-sky-500' : idx === 1 ? 'bg-emerald-500' : 'bg-amber-500']"
                      class="w-2 h-2 rounded-full"
                    />
                    <span class="text-muted">{{ phase.label }}</span>
                  </div>
                  <span class="font-medium tabular-nums">{{ formatMs(phase.duration) }}</span>
                </div>
              </div>
            </div>

            <!-- Discovery Checklist -->
            <div v-if="result.lcp.discovery" class="p-4 rounded-xl border border-default">
              <div class="text-sm font-semibold mb-3">
                Image Optimization
              </div>
              <div class="space-y-2">
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.lcp.discovery.eagerlyLoaded ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.lcp.discovery.eagerlyLoaded ? 'text-green-500' : 'text-red-500'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.eagerlyLoaded ? 'text-muted' : 'text-red-600 dark:text-red-400'">
                    {{ result.lcp.discovery.eagerlyLoaded ? 'Not lazy loaded' : 'Remove loading="lazy"' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.lcp.discovery.requestDiscoverable ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.lcp.discovery.requestDiscoverable ? 'text-green-500' : 'text-red-500'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.requestDiscoverable ? 'text-muted' : 'text-red-600 dark:text-red-400'">
                    {{ result.lcp.discovery.requestDiscoverable ? 'Discoverable in HTML' : 'Add preload' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.lcp.discovery.priorityHinted ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.lcp.discovery.priorityHinted ? 'text-green-500' : 'text-orange-500'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.priorityHinted ? 'text-muted' : 'text-orange-600 dark:text-orange-400'">
                    {{ result.lcp.discovery.priorityHinted ? 'Has fetchpriority="high"' : 'Add fetchpriority="high"' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Resource Breakdown -->
        <div v-if="result.resources.length">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-cube" class="w-5 h-5 text-blue-500" />
              <h3 class="text-lg font-semibold">
                Resource Breakdown
              </h3>
            </div>
            <span class="text-sm text-muted ml-7 sm:ml-0">{{ formatBytes(totalResourceSize) }} total</span>
          </div>

          <!-- Stacked bar -->
          <div class="h-8 rounded-lg overflow-hidden flex mb-4">
            <div
              v-for="resource in visualResources"
              :key="resource.type"
              :style="{ width: `${(resource.size / totalResourceSize) * 100}%` }"
              :class="resourceColors[resource.type] || 'bg-gray-400'"
              class="min-w-[2px] transition-all hover:opacity-80"
              :title="`${resource.label}: ${formatBytes(resource.size)}`"
            />
          </div>

          <!-- Resource table -->
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            <div
              v-for="resource in result.resources.filter(r => r.type !== 'total')"
              :key="resource.type"
              class="p-3 rounded-lg bg-muted/60 border border-default"
            >
              <div class="flex items-center gap-2 mb-1">
                <span
                  :class="resourceColors[resource.type] || 'bg-gray-400'"
                  class="w-2.5 h-2.5 rounded-full"
                />
                <span class="text-xs font-medium text-default">{{ resource.label }}</span>
              </div>
              <div class="text-lg font-bold tabular-nums">
                {{ formatBytes(resource.size) }}
              </div>
              <div class="text-[10px] text-muted">
                {{ resource.count }} requests
              </div>
            </div>
          </div>
        </div>

        <!-- Main Thread Work -->
        <div v-if="result.mainThread.items.length">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-chip" class="w-5 h-5 text-blue-500" />
              <h3 class="text-lg font-semibold">
                Main Thread Work
              </h3>
            </div>
            <span class="text-sm text-muted ml-7 sm:ml-0">{{ formatMs(result.mainThread.total) }} total</span>
          </div>

          <div class="space-y-2">
            <div
              v-for="item in result.mainThread.items"
              :key="item.group"
              class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3"
            >
              <div class="flex items-center justify-between sm:contents">
                <span class="text-xs text-muted sm:w-32 truncate">{{ item.label }}</span>
                <span class="text-xs font-medium tabular-nums sm:hidden">{{ formatMs(item.duration) }}</span>
              </div>
              <div class="flex-1 h-4 sm:h-5 bg-muted rounded overflow-hidden">
                <div
                  :class="mainThreadColors[item.group] || 'bg-gray-400'"
                  :style="{ width: `${(item.duration / result.mainThread.total) * 100}%` }"
                  class="h-full rounded transition-all"
                />
              </div>
              <span class="hidden sm:block text-xs font-medium tabular-nums w-16 text-right">{{ formatMs(item.duration) }}</span>
            </div>
          </div>
        </div>

        <!-- Third Parties -->
        <div v-if="result.thirdParties.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-globe" class="w-5 h-5 text-blue-500" />
            <h3 class="text-lg font-semibold">
              Third-Party Resources
            </h3>
          </div>

          <div class="space-y-2">
            <div
              v-for="tp in result.thirdParties"
              :key="tp.entity"
              class="rounded-lg border border-default overflow-hidden"
            >
              <button
                type="button"
                class="w-full p-3 flex items-center justify-between gap-2 hover:bg-muted/60 transition-colors"
                @click="toggleThirdParty(tp.entity)"
              >
                <span class="font-medium text-sm truncate">{{ tp.entity }}</span>
                <div class="flex items-center gap-2 sm:gap-4 shrink-0">
                  <span class="text-xs text-muted hidden sm:inline">{{ formatBytes(tp.size) }}</span>
                  <span class="text-xs text-muted">{{ formatMs(tp.mainThreadTime) }}</span>
                  <UIcon
                    name="i-carbon-chevron-down"
                    class="w-4 h-4 text-dimmed transition-transform"
                    :class="{ 'rotate-180': expandedThirdParties.has(tp.entity) }"
                  />
                </div>
              </button>
              <div v-if="expandedThirdParties.has(tp.entity) && tp.subItems.length" class="border-t border-default bg-muted/40 p-3">
                <div class="space-y-1.5">
                  <div
                    v-for="(sub, idx) in tp.subItems.slice(0, 5)"
                    :key="idx"
                    class="flex items-center justify-between gap-2 text-xs"
                  >
                    <span class="text-muted truncate min-w-0 flex-1">{{ sub.url }}</span>
                    <span class="text-muted tabular-nums shrink-0">{{ formatBytes(sub.transferSize) }}</span>
                  </div>
                  <div v-if="tp.subItems.length > 5" class="text-xs text-dimmed">
                    +{{ tp.subItems.length - 5 }} more
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Opportunities -->
        <div v-if="result.opportunities.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-idea" class="w-5 h-5 text-orange-500" />
            <h3 class="text-lg font-semibold">
              Opportunities
            </h3>
          </div>

          <div class="space-y-2">
            <div
              v-for="opp in result.opportunities"
              :key="opp.id"
              class="p-3 sm:p-4 rounded-lg border border-orange-200 dark:border-orange-800/50 bg-orange-50/50 dark:bg-orange-900/10"
            >
              <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
                <div class="flex-1 min-w-0">
                  <div class="font-medium text-sm text-highlighted">
                    {{ opp.title }}
                  </div>
                  <div v-if="opp.displayValue" class="text-xs text-orange-600 dark:text-orange-400 mt-1 truncate">
                    {{ opp.displayValue }}
                  </div>
                </div>
                <div v-if="opp.savings" class="flex sm:flex-col gap-2 sm:gap-0 sm:text-right shrink-0">
                  <div v-if="opp.savings.lcp" class="text-xs text-green-600 dark:text-green-400">
                    Save {{ formatMs(opp.savings.lcp) }} LCP
                  </div>
                  <div v-if="opp.savings.bytes" class="text-xs text-muted">
                    {{ formatBytes(opp.savings.bytes) }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Diagnostics -->
        <div v-if="result.diagnostics">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-report" class="w-5 h-5 text-blue-500" />
            <h3 class="text-lg font-semibold">
              Diagnostics
            </h3>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <div class="p-2 sm:p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold tabular-nums">
                {{ result.diagnostics.totalRequests }}
              </div>
              <div class="text-[10px] sm:text-xs text-muted">
                Requests
              </div>
            </div>
            <div class="p-2 sm:p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold tabular-nums">
                {{ formatBytes(result.diagnostics.totalSize) }}
              </div>
              <div class="text-[10px] sm:text-xs text-muted">
                Total Size
              </div>
            </div>
            <div class="p-2 sm:p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold tabular-nums">
                {{ result.diagnostics.numScripts }}
              </div>
              <div class="text-[10px] sm:text-xs text-muted">
                Scripts
              </div>
            </div>
            <div class="p-2 sm:p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold tabular-nums">
                {{ result.diagnostics.numTasksOver50ms }}
              </div>
              <div class="text-[10px] sm:text-xs text-muted">
                Long Tasks
              </div>
            </div>
          </div>
        </div>

        <!-- Link to Google PSI -->
        <div class="p-4 rounded-xl bg-muted/60 border border-default">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm font-medium text-highlighted">
                View on Google PageSpeed Insights
              </p>
              <p class="text-xs text-muted">
                See the official report with full details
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

        <!-- Upsell -->
        <div class="p-4 sm:p-6 rounded-xl bg-default border border-default">
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-search" class="w-5 h-5 text-muted shrink-0 mt-0.5" aria-hidden="true" />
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

        <!-- Feedback -->
        <ToolFeedback tool-id="pagespeed-insights" :ready="!!result" :context="{ url: urlInput, strategy }" />
      </div>

      <ToolEmptyState v-if="!result && !loading && !error" icon="i-carbon-chart-bar" message="Enter a URL to generate a full performance report" />
    </ToolCard>

    <!-- FAQ Section -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <ToolFaq :faqs="faqs" color="blue" />

        <!-- Related Guides -->
        <div class="text-center mt-12">
          <h2 class="text-sm font-semibold text-highlighted mb-2">
            Related Performance Guides
          </h2>
          <p class="text-xs text-muted mb-4 max-w-xl mx-auto">
            This report shows Lighthouse lab diagnostics only. In Lighthouse,
            <NuxtLink to="/glossary/tbt" class="text-primary hover:underline font-medium">Total Blocking Time</NuxtLink>
            accounts for 30% of the Lighthouse Performance score. To compare CrUX field metrics across sites, use
            <NuxtLink to="/tools/cwv-compare" class="text-primary hover:underline font-medium">Core Web Vitals Compare</NuxtLink>.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/tools/cwv-compare" variant="ghost" size="sm">
              <UIcon name="i-carbon-compare" class="w-4 h-4 mr-1" />
              Core Web Vitals Compare
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Core Web Vitals Guide
            </UButton>
            <UButton to="/glossary/tbt" variant="ghost" size="sm">
              <UIcon name="i-carbon-time" class="w-4 h-4 mr-1" />
              Total Blocking Time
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
            <UButton to="/learn-lighthouse/pagespeed-insights-vs-lighthouse" variant="ghost" size="sm">
              <UIcon name="i-carbon-compare" class="w-4 h-4 mr-1" />
              PageSpeed Insights vs Lighthouse
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
