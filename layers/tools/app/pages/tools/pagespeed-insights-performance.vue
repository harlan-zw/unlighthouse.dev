<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import type { PsiFieldData } from '../../../server/utils/web-vitals'
import { usePreferredReducedMotion } from '@vueuse/core'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-chart-bar',
    ariaLabel: 'PageSpeed Insights Performance',
  },
})

const faqs = [
  {
    question: 'What is PageSpeed Insights?',
    answer: 'PageSpeed Insights (PSI) is a Google service that combines Lighthouse lab diagnostics with available Chrome UX Report (CrUX) field data. This tool starts with an instant riplh SSR preview and upgrades to the full PSI report with CrUX field metrics, LCP phases, resource weights, third-party scripts, and main-thread work.',
  },
  {
    question: 'What is the difference between PageSpeed Insights and Lighthouse?',
    answer: 'PageSpeed Insights (PSI) runs Lighthouse on Google\'s servers and includes Chrome UX Report (CrUX) field data whenever a site has enough real-user traffic. Lighthouse in Chrome DevTools runs locally on your machine with lab data only. You can also compare field metrics across sites in Core Web Vitals Compare.',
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
  title: 'PageSpeed Insights Report: CrUX Field & Lighthouse Lab',
  description: 'Run a PageSpeed Insights report with instant riplh preview, CrUX field metrics, LCP breakdown, resource weights, third-party costs, and main-thread work.',
  faqs,
})

const { trackUse } = useToolTracking('pagespeed-insights')

const loadingMessage = 'Running a full PageSpeed Insights audit...'
const SAMPLE_URL = 'https://nuxt.com'

interface PsiMetric {
  id: string
  title: string
  shortTitle: string
  displayValue: string
  numericValue: number
  score: number
  thresholds: { good: number, poor: number }
}

interface PsiOpportunityItem {
  url?: string
  totalBytes?: number
  wastedBytes?: number
  wastedMs?: number
  snippet?: string
}

interface PsiResult {
  url: string
  fetchedUrl: string
  timestamp: number
  strategy: 'mobile' | 'desktop'
  framework: string | null
  field: PsiFieldData | null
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
    items?: PsiOpportunityItem[]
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

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<PsiResult>('pagespeed-insights', {
  title: 'PageSpeed Insights',
  path: '/tools/pagespeed-insights-performance',
})
const preview = ref<RiplhPreviewResponse | null>(null)
const previewGate = createRunGate()
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const screenshotRef = ref<HTMLElement | null>(null)
const expandedThirdParties = ref<Set<string>>(new Set())
const expandedOpportunities = ref<Set<string>>(new Set())

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  preview.value = null
  expandedThirdParties.value = new Set()
  expandedOpportunities.value = new Set()

  const run = previewGate.begin()
  $fetch<RiplhPreviewResponse>('/api/tools/riplh-preview', {
    query: { url: urlInput.value, strategy: strategy.value },
  })
    .then((data) => {
      if (!result.value && previewGate.isCurrent(run))
        preview.value = data
    })
    .catch((err) => {
      console.warn('[pagespeed-insights] Fast riplh preview failed; waiting on Lighthouse', err)
    })

  runBg(
    () => $fetch<PsiResult>('/api/tools/pagespeed-insights', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

function trySample() {
  if (loading.value)
    return
  urlInput.value = SAMPLE_URL
  analyze()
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
  const next = new Set(expandedThirdParties.value)
  if (next.has(entity))
    next.delete(entity)
  else
    next.add(entity)
  expandedThirdParties.value = next
}

function toggleOpportunity(id: string) {
  const next = new Set(expandedOpportunities.value)
  if (next.has(id))
    next.delete(id)
  else
    next.add(id)
  expandedOpportunities.value = next
}

function formatFrameworkLabel(fw: string) {
  if (fw === 'nuxt')
    return 'Nuxt'
  if (fw === 'next')
    return 'Next.js'
  if (fw === 'astro')
    return 'Astro'
  if (fw === 'vite')
    return 'Vite'
  return fw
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

const previewVisualResources = computed(() => {
  if (!preview.value)
    return []
  return preview.value.resources.filter(r => r.type !== 'total' && r.type !== 'third-party' && r.size > 0)
})

const previewMetricsList = computed(() => {
  if (!preview.value)
    return []
  const items = [
    {
      id: 'fcp',
      shortTitle: 'FCP',
      title: 'First Contentful Paint (estimated)',
      metric: preview.value.metrics.fcp,
    },
    {
      id: 'lcp',
      shortTitle: 'LCP',
      title: 'Largest Contentful Paint (estimated)',
      metric: preview.value.metrics.lcp,
    },
    {
      id: 'ttfb',
      shortTitle: 'TTFB',
      title: 'Time to First Byte',
      metric: preview.value.metrics.ttfb,
    },
  ]
  return items.filter((item): item is typeof item & { metric: NonNullable<typeof item.metric> } => item.metric !== null)
})

const fieldMetricsList = computed(() => {
  const field = result.value?.field
  if (!field)
    return []
  const entries = [
    {
      id: 'lcp',
      label: 'LCP',
      title: 'Largest Contentful Paint',
      metric: field.lcp,
    },
    {
      id: 'inp',
      label: 'INP',
      title: 'Interaction to Next Paint',
      metric: field.inp,
    },
    {
      id: 'cls',
      label: 'CLS',
      title: 'Cumulative Layout Shift',
      metric: field.cls,
    },
    {
      id: 'fcp',
      label: 'FCP',
      title: 'First Contentful Paint',
      metric: field.fcp,
    },
    {
      id: 'ttfb',
      label: 'TTFB',
      title: 'Time to First Byte',
      metric: field.ttfb,
    },
  ]
  return entries.filter((entry): entry is typeof entry & { metric: NonNullable<typeof entry.metric> } => entry.metric !== null)
})

const activeUrl = computed(() => result.value?.url || preview.value?.url || urlInput.value.trim())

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
    id: 'page-size',
    label: 'Page Size Checker',
    to: '/tools/page-size',
    icon: 'i-carbon-meter',
  },
  {
    id: 'lighthouse-score-calculator',
    label: 'Score Calculator',
    to: '/tools/lighthouse-score-calculator',
    icon: 'i-carbon-calculator',
  },
]

const reportMarkdown = computed(() => {
  if (result.value) {
    const lines = [
      `# PageSpeed Insights Report: ${result.value.fetchedUrl}`,
      '',
      `- Strategy: ${result.value.strategy}`,
      `- Performance score: ${result.value.performanceScore}/100`,
      ...result.value.metrics.map(m => `- ${m.shortTitle}: ${m.displayValue} (score ${m.score})`),
    ]
    if (fieldMetricsList.value.length) {
      lines.push('', '## CrUX Field Data (p75)')
      for (const f of fieldMetricsList.value)
        lines.push(`- ${f.label}: ${f.metric.displayValue} (${f.metric.rating})`)
    }
    if (result.value.opportunities.length) {
      lines.push('', '## Opportunities')
      for (const opp of result.value.opportunities) {
        lines.push(`- ${opp.title}${opp.displayValue
          ? `: ${opp.displayValue}`
          : ''}`)
      }
    }
    return lines.join('\n')
  }
  if (preview.value) {
    const lines = [
      `# Fast SSR Preview (riplh): ${preview.value.fetchedUrl}`,
      '',
      `- Strategy: ${preview.value.strategy}`,
      ...(preview.value.performanceScore !== null
        ? [`- Estimated performance score: ${preview.value.performanceScore}/100`]
        : []),
      ...previewMetricsList.value.map(m => `- ${m.shortTitle}: ${m.metric.displayValue}`),
      `- Total size: ${formatBytes(preview.value.totalSize)} (${preview.value.totalRequests} requests)`,
    ]
    return lines.join('\n')
  }
  return ''
})

const exportPayload = computed(() => result.value ?? preview.value ?? undefined)
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="sky" />

    <ToolPageHero
      title="PageSpeed Insights"
      accent="Performance"
      description="Inspect CrUX field metrics, Lighthouse lab diagnostics, LCP breakdown, resource weights, third-party costs, and main-thread work."
      color="sky"
    />

    <ToolCard title="Performance Analysis">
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
          <div class="flex flex-wrap gap-2 items-center justify-between sm:justify-start">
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
              <span class="hidden sm:inline">Run Full Analysis</span>
            </UButton>
            <UButton
              type="button"
              size="sm"
              variant="ghost"
              color="neutral"
              :disabled="loading"
              class="cursor-pointer"
              @click="trySample"
            >
              Try sample
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="sky" :started-at="startedAt" expected="Fast preview in ~1s; full PSI audit in 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Stage 1 Fast riplh Preview (shown while PSI runs, or as fallback if PSI fails) -->
      <div v-if="preview && !result" class="p-4 sm:p-6 space-y-6">
        <div class="rounded-xl border border-sky-500/30 bg-sky-500/8 p-4 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-medium text-sky-800 dark:text-sky-300">
              <UIcon name="i-carbon-flash" class="size-4 shrink-0" aria-hidden="true" />
              <span v-if="error">Showing fast SSR preview (riplh). Full PageSpeed Insights audit failed.</span>
              <span v-else>Fast SSR preview (riplh). Full PageSpeed Insights audit is still running.</span>
            </div>
            <span class="px-2 py-0.5 text-[11px] font-mono rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
              Stage 1 preview
            </span>
          </div>
          <p v-if="preview.needsBrowser.emptySpaShell" class="text-xs text-amber-700 dark:text-amber-400">
            Empty SPA shell detected in initial HTML. Wait for the full Chrome audit for client-rendered metrics.
          </p>
          <p v-else-if="preview.needsBrowser.heavyJsTbtRisk" class="text-xs text-amber-700 dark:text-amber-400">
            Heavy JavaScript detected (predicted TBT risk ~{{ formatMs(preview.needsBrowser.predictedTbtMs) }}). Full Chrome audit will measure real blocking time.
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-4">
            <div
              v-if="preview.performanceScore !== null"
              class="w-16 h-16 rounded-full flex items-center justify-center font-mono tabular-nums text-2xl font-bold text-[#07080A] shrink-0"
              :class="getScoreBg(preview.performanceScore)"
            >
              {{ preview.performanceScore }}
            </div>
            <div class="min-w-0">
              <div class="text-base font-semibold text-highlighted">
                Estimated Performance Score
              </div>
              <div class="text-xs font-mono text-muted truncate max-w-md">
                {{ preview.fetchedUrl }}
              </div>
              <div class="mt-1 flex items-center gap-2 flex-wrap">
                <span class="px-2 py-0.5 text-xs font-medium rounded bg-accented text-muted">
                  {{ preview.strategy === 'mobile' ? 'Mobile' : 'Desktop' }}
                </span>
                <span v-if="preview.framework" class="px-2 py-0.5 text-xs font-medium rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  {{ formatFrameworkLabel(preview.framework) }}
                </span>
              </div>
            </div>
          </div>

          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="pagespeed-preview.json"
          />
        </div>

        <!-- Preview metrics -->
        <div v-if="previewMetricsList.length" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            v-for="item in previewMetricsList"
            :key="item.id"
            class="p-4 rounded-xl border border-default bg-muted/40"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-medium text-muted">{{ item.shortTitle }}</span>
              <span
                class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold text-[#07080A]"
                :class="getScoreBg(item.metric.score)"
              >
                {{ item.metric.score }}
              </span>
            </div>
            <div class="text-xl font-bold font-mono tabular-nums" :class="getScoreColor(item.metric.score)">
              {{ item.metric.displayValue }}
            </div>
            <div class="text-xs text-muted mt-1">
              {{ item.title }}
            </div>
          </div>
        </div>

        <!-- Preview resources -->
        <div v-if="previewVisualResources.length">
          <div class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-cube" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h3 class="text-base font-semibold text-highlighted">
                Resource Breakdown (estimated)
              </h3>
            </div>
            <span class="text-xs font-mono text-muted">{{ formatBytes(preview.totalSize) }} · {{ preview.totalRequests }} requests</span>
          </div>
          <div class="h-5 rounded-lg overflow-hidden flex mb-3">
            <div
              v-for="resource in previewVisualResources"
              :key="resource.type"
              :style="{ width: `${preview.totalSize > 0 ? (resource.size / preview.totalSize) * 100 : 0}%` }"
              :class="resourceColors[resource.type] || 'bg-zinc-400'"
              class="min-w-[2px]"
              :title="`${resource.label}: ${formatBytes(resource.size)}`"
            />
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            <div
              v-for="resource in previewVisualResources"
              :key="resource.type"
              class="p-3 rounded-lg bg-muted/60 border border-default"
            >
              <div class="flex items-center gap-2 mb-1">
                <span :class="resourceColors[resource.type] || 'bg-zinc-400'" class="w-2.5 h-2.5 rounded-full" />
                <span class="text-xs font-medium text-default">{{ resource.label }}</span>
              </div>
              <div class="text-base font-bold font-mono tabular-nums">
                {{ formatBytes(resource.size) }}
              </div>
              <div class="text-[10px] text-muted">
                {{ resource.count }} requests
              </div>
            </div>
          </div>
        </div>

        <!-- Preview third parties -->
        <div v-if="preview.thirdParties.length">
          <div class="flex items-center gap-2 mb-3">
            <UIcon name="i-carbon-globe" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h3 class="text-base font-semibold text-highlighted">
              Third-Party Weight
            </h3>
          </div>
          <div class="grid sm:grid-cols-2 gap-2">
            <div
              v-for="tp in preview.thirdParties.slice(0, 8)"
              :key="tp.entity"
              class="p-3 rounded-lg border border-default bg-muted/40 flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <div class="text-sm font-medium text-highlighted truncate">
                  {{ tp.entity }}
                </div>
                <div class="text-xs text-muted">
                  {{ tp.requests }} {{ tp.requests === 1 ? 'request' : 'requests' }}<template v-if="tp.category">
                    · {{ tp.category }}
                  </template>
                </div>
              </div>
              <span class="text-xs font-mono font-semibold text-highlighted shrink-0 tabular-nums">
                {{ formatBytes(tp.size) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Preview opportunities -->
        <div v-if="preview.opportunities.length">
          <div class="flex items-center gap-2 mb-3">
            <UIcon name="i-carbon-idea" class="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h3 class="text-base font-semibold text-highlighted">
              Early Opportunities
            </h3>
          </div>
          <div class="space-y-2">
            <div
              v-for="opp in preview.opportunities"
              :key="opp.id"
              class="rounded-lg border border-amber-500/30 bg-amber-500/8 overflow-hidden"
            >
              <button
                type="button"
                class="w-full p-3 text-left flex items-start justify-between gap-3"
                :class="opp.items?.length ? 'cursor-pointer hover:bg-amber-500/12 transition-colors' : 'cursor-default'"
                @click="opp.items?.length ? toggleOpportunity(`preview:${opp.id}`) : undefined"
              >
                <div class="min-w-0 flex-1">
                  <div class="font-medium text-sm text-highlighted">
                    {{ opp.title }}
                  </div>
                  <div v-if="opp.displayValue" class="text-xs text-amber-700 dark:text-amber-400 mt-1">
                    {{ opp.displayValue }}
                  </div>
                </div>
                <UIcon
                  v-if="opp.items?.length"
                  name="i-carbon-chevron-down"
                  class="size-4 text-muted shrink-0 mt-0.5 transition-transform"
                  :class="{ 'rotate-180': expandedOpportunities.has(`preview:${opp.id}`) }"
                />
              </button>
              <div
                v-if="opp.items?.length && expandedOpportunities.has(`preview:${opp.id}`)"
                class="border-t border-amber-500/20 bg-default/70 p-3 space-y-1.5"
              >
                <div
                  v-for="(item, idx) in opp.items"
                  :key="idx"
                  class="flex items-center justify-between gap-3 text-xs"
                >
                  <code class="text-muted truncate min-w-0 flex-1">{{ item.url || item.snippet }}</code>
                  <span v-if="item.wastedBytes" class="font-mono text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
                    Save {{ formatBytes(item.wastedBytes) }}
                  </span>
                  <span v-else-if="item.totalBytes" class="font-mono text-muted shrink-0 tabular-nums">
                    {{ formatBytes(item.totalBytes) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="pagespeed-insights"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="preview.fetchedUrl"
          description="Audit every route on your site in one command."
        />
      </div>

      <!-- Full PSI Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-8">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs font-mono text-muted truncate max-w-md">
            {{ result.fetchedUrl }}
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="pagespeed-insights-report.json"
          />
        </div>

        <!-- Performance Score Hero -->
        <div class="text-center">
          <div class="inline-block">
            <div class="relative w-32 h-32 mx-auto">
              <!-- Outer ring -->
              <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="8"
                  class="text-zinc-200 dark:text-zinc-700"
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
                <span class="text-4xl font-bold font-mono tabular-nums" :class="getScoreColor(result.performanceScore)">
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
                  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300': result.framework === 'nuxt',
                  'bg-muted text-default': result.framework === 'next',
                  'bg-amber-500/15 text-amber-800 dark:text-amber-300': result.framework === 'vite' || result.framework === 'astro',
                }"
              >
                <UIcon v-if="result.framework === 'nuxt'" name="i-logos-nuxt-icon" class="w-3 h-3" />
                <UIcon v-else-if="result.framework === 'next'" name="i-logos-nextjs-icon" class="w-3 h-3" />
                <UIcon v-else-if="result.framework === 'vite'" name="i-logos-vitejs" class="w-3 h-3" />
                {{ formatFrameworkLabel(result.framework) }}
              </span>
            </div>
          </div>
        </div>

        <!-- CrUX Field Data Strip -->
        <div v-if="result.field && fieldMetricsList.length" class="rounded-xl border border-default bg-elevated p-4 sm:p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <UIcon name="i-carbon-user-activity" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 class="text-base font-semibold text-highlighted">
                  Real-User Field Data (CrUX p75)
                </h3>
              </div>
              <ToolFieldSource :source="result.field.source" class="mt-1.5" />
            </div>
            <NuxtLink
              :to="{ path: '/tools/cwv-history', query: { url: result.url } }"
              class="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0"
            >
              25-week history
              <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
            </NuxtLink>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div
              v-for="item in fieldMetricsList"
              :key="item.id"
              class="p-3 rounded-lg border border-default bg-default space-y-2"
            >
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-mono font-semibold text-muted">{{ item.label }}</span>
                <span
                  class="text-[11px] font-medium"
                  :class="item.metric.rating === 'good'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : item.metric.rating === 'needs-improvement'
                      ? 'text-amber-700 dark:text-amber-400'
                      : item.metric.rating === 'poor'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-muted'"
                >
                  {{ formatCruxRatingLabel(item.metric.rating) }}
                </span>
              </div>
              <div
                class="text-lg font-bold font-mono tabular-nums"
                :class="item.metric.rating === 'good'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : item.metric.rating === 'needs-improvement'
                    ? 'text-amber-700 dark:text-amber-400'
                    : item.metric.rating === 'poor'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-muted'"
              >
                {{ item.metric.displayValue }}
              </div>
              <div class="h-1.5 rounded-full overflow-hidden flex bg-muted">
                <div class="bg-emerald-500" :style="{ width: `${item.metric.histogram.good}%` }" />
                <div class="bg-amber-500" :style="{ width: `${item.metric.histogram.needsImprovement}%` }" />
                <div class="bg-rose-500" :style="{ width: `${item.metric.histogram.poor}%` }" />
              </div>
              <div class="text-[10px] font-mono text-muted tabular-nums">
                {{ item.metric.histogram.good }}% good
              </div>
            </div>
          </div>
        </div>

        <!-- Core Web Vitals Lab Grid -->
        <div>
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-flash" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
            <UIcon name="i-carbon-video" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
                  <div class="text-2xl font-bold font-mono tabular-nums" :class="getScoreColor(result.lcp.score)">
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
                  :style="{ width: `${result.lcp.value > 0 ? (phase.duration / result.lcp.value) * 100 : 0}%` }"
                  :class="[idx === 0 ? 'bg-sky-500' : idx === 1 ? 'bg-emerald-500' : idx === 2 ? 'bg-amber-500' : 'bg-rose-500']"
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
                      :class="[idx === 0 ? 'bg-sky-500' : idx === 1 ? 'bg-emerald-500' : idx === 2 ? 'bg-amber-500' : 'bg-rose-500']"
                      class="w-2 h-2 rounded-full"
                    />
                    <span class="text-muted">{{ phase.label }}</span>
                  </div>
                  <span class="font-medium font-mono tabular-nums">{{ formatMs(phase.duration) }}</span>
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
                    :class="result.lcp.discovery.eagerlyLoaded ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.eagerlyLoaded ? 'text-muted' : 'text-rose-700 dark:text-rose-400'">
                    {{ result.lcp.discovery.eagerlyLoaded ? 'Not lazy loaded' : 'Remove loading="lazy"' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.lcp.discovery.requestDiscoverable ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.lcp.discovery.requestDiscoverable ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.requestDiscoverable ? 'text-muted' : 'text-rose-700 dark:text-rose-400'">
                    {{ result.lcp.discovery.requestDiscoverable ? 'Discoverable in HTML' : 'Add preload' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.lcp.discovery.priorityHinted ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.lcp.discovery.priorityHinted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.lcp.discovery.priorityHinted ? 'text-muted' : 'text-amber-700 dark:text-amber-400'">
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
              <UIcon name="i-carbon-cube" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
              :style="{ width: `${totalResourceSize > 0 ? (resource.size / totalResourceSize) * 100 : 0}%` }"
              :class="resourceColors[resource.type] || 'bg-zinc-400'"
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
                  :class="resourceColors[resource.type] || 'bg-zinc-400'"
                  class="w-2.5 h-2.5 rounded-full"
                />
                <span class="text-xs font-medium text-default">{{ resource.label }}</span>
              </div>
              <div class="text-lg font-bold font-mono tabular-nums">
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
              <UIcon name="i-carbon-chip" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
                <span class="text-xs font-medium font-mono tabular-nums sm:hidden">{{ formatMs(item.duration) }}</span>
              </div>
              <div class="flex-1 h-4 sm:h-5 bg-muted rounded overflow-hidden">
                <div
                  :class="mainThreadColors[item.group] || 'bg-zinc-400'"
                  :style="{ width: `${result.mainThread.total > 0 ? (item.duration / result.mainThread.total) * 100 : 0}%` }"
                  class="h-full rounded transition-all"
                />
              </div>
              <span class="hidden sm:block text-xs font-medium font-mono tabular-nums w-16 text-right">{{ formatMs(item.duration) }}</span>
            </div>
          </div>
        </div>

        <!-- Third Parties -->
        <div v-if="result.thirdParties.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-globe" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
                class="w-full p-3 flex items-center justify-between gap-2 hover:bg-muted/60 transition-colors cursor-pointer"
                @click="toggleThirdParty(tp.entity)"
              >
                <span class="font-medium text-sm truncate">{{ tp.entity }}</span>
                <div class="flex items-center gap-2 sm:gap-4 shrink-0">
                  <span class="text-xs font-mono text-muted hidden sm:inline">{{ formatBytes(tp.size) }}</span>
                  <span class="text-xs font-mono text-muted">{{ formatMs(tp.mainThreadTime) }}</span>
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
                    <span class="text-muted font-mono truncate min-w-0 flex-1">{{ sub.url }}</span>
                    <span class="text-muted font-mono tabular-nums shrink-0">{{ formatBytes(sub.transferSize) }}</span>
                  </div>
                  <div v-if="tp.subItems.length > 5" class="text-xs text-dimmed">
                    +{{ tp.subItems.length - 5 }} more
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Expandable Opportunities -->
        <div v-if="result.opportunities.length">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-idea" class="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h3 class="text-lg font-semibold">
              Opportunities
            </h3>
          </div>

          <div class="space-y-2">
            <div
              v-for="opp in result.opportunities"
              :key="opp.id"
              class="rounded-lg border border-amber-500/30 bg-amber-500/8 overflow-hidden"
            >
              <button
                type="button"
                class="w-full p-3 sm:p-4 text-left flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4"
                :class="opp.items?.length ? 'cursor-pointer hover:bg-amber-500/12 transition-colors' : 'cursor-default'"
                @click="opp.items?.length ? toggleOpportunity(opp.id) : undefined"
              >
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="font-medium text-sm text-highlighted">
                      {{ opp.title }}
                    </span>
                    <span v-if="opp.items?.length" class="text-[11px] font-mono text-muted">
                      ({{ opp.items.length }} {{ opp.items.length === 1 ? 'item' : 'items' }})
                    </span>
                  </div>
                  <div v-if="opp.displayValue" class="text-xs text-amber-700 dark:text-amber-400 mt-1 truncate">
                    {{ opp.displayValue }}
                  </div>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                  <div v-if="opp.savings" class="flex sm:flex-col gap-2 sm:gap-0 sm:text-right">
                    <div v-if="opp.savings.lcp" class="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                      Save {{ formatMs(opp.savings.lcp) }} LCP
                    </div>
                    <div v-if="opp.savings.fcp" class="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                      Save {{ formatMs(opp.savings.fcp) }} FCP
                    </div>
                    <div v-if="opp.savings.tbt" class="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                      Save {{ formatMs(opp.savings.tbt) }} TBT
                    </div>
                    <div v-if="opp.savings.bytes" class="text-xs font-mono text-muted">
                      {{ formatBytes(opp.savings.bytes) }}
                    </div>
                  </div>
                  <UIcon
                    v-if="opp.items?.length"
                    name="i-carbon-chevron-down"
                    class="w-4 h-4 text-muted transition-transform"
                    :class="{ 'rotate-180': expandedOpportunities.has(opp.id) }"
                  />
                </div>
              </button>

              <div
                v-if="opp.items?.length && expandedOpportunities.has(opp.id)"
                class="border-t border-amber-500/20 bg-default/70 p-3 sm:px-4 space-y-2"
              >
                <div
                  v-for="(item, idx) in opp.items"
                  :key="idx"
                  class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 text-xs"
                >
                  <code class="text-default truncate min-w-0 flex-1" :title="item.url || item.snippet">
                    {{ item.url || item.snippet }}
                  </code>
                  <div class="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                    <span v-if="item.wastedMs" class="text-amber-700 dark:text-amber-400">
                      -{{ formatMs(item.wastedMs) }}
                    </span>
                    <span v-if="item.wastedBytes" class="text-amber-700 dark:text-amber-400">
                      Save {{ formatBytes(item.wastedBytes) }}
                    </span>
                    <span v-if="item.totalBytes" class="text-muted">
                      {{ formatBytes(item.totalBytes) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Diagnostics (all 9 metrics) -->
        <div v-if="result.diagnostics">
          <div class="flex items-center gap-2 mb-4">
            <UIcon name="i-carbon-report" class="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h3 class="text-lg font-semibold">
              Diagnostics
            </h3>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.totalRequests }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Requests
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ formatBytes(result.diagnostics.totalSize) }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Total Size
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ formatBytes(result.diagnostics.mainDocumentSize) }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Main Document
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.numScripts }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Scripts
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.numStylesheets }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Stylesheets
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.numFonts }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Fonts
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.numTasksOver50ms }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Tasks &gt;50ms
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ result.diagnostics.numTasksOver100ms }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Tasks &gt;100ms
              </div>
            </div>
            <div class="p-3 rounded-lg bg-muted/60 text-center">
              <div class="text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {{ formatMs(result.diagnostics.maxRtt) }}
              </div>
              <div class="text-[11px] sm:text-xs text-muted">
                Max RTT
              </div>
            </div>
          </div>
        </div>

        <!-- Next Tools -->
        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="pagespeed-insights"
          :links="nextToolLinks"
        />

        <!-- Link to Google PSI -->
        <div class="p-4 rounded-xl bg-muted/60 border border-default">
          <div class="flex items-center justify-between gap-3">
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

        <!-- Unlighthouse CLI Command -->
        <ToolCliCommand
          :site="result.fetchedUrl"
          description="This report tests one URL. Scan every route on your site locally or in CI with Unlighthouse."
        />
      </div>

      <!-- Feedback (visible on result, preview, or error) -->
      <div v-if="result || preview || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="pagespeed-insights"
          :ready="Boolean(result || preview)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl, strategy }"
        />
      </div>

      <ToolEmptyState v-if="!result && !preview && !loading && !error" icon="i-carbon-chart-bar" message="Enter a URL to generate a full performance report" />
    </ToolCard>

    <!-- FAQ Section -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-7xl mx-auto">
        <ToolFaq :faqs="faqs" color="sky" />

        <!-- Related Guides -->
        <div class="text-center mt-12">
          <h2 class="text-sm font-semibold text-highlighted mb-2">
            Related Performance Guides
          </h2>
          <p class="text-xs text-muted mb-4 max-w-xl mx-auto">
            In Lighthouse,
            <NuxtLink to="/glossary/tbt" class="text-primary hover:underline font-medium">Total Blocking Time</NuxtLink>
            accounts for 30% of the Performance score. To compare CrUX field metrics across sites, use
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
