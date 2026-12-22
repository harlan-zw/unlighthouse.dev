<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { FieldSource } from '~~/shared/field-assessment'
import type { TTFBCheckResponse } from '../../../server/api/tools/ttfb-check.post'
import type { CruxTrendSeries } from '../../components/ToolCruxTrendChart.vue'
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import { metricDefinitions, ratingColors } from '../../utils/crux'
import { readToolQueryValue } from '../../utils/tool-url'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-time',
    ariaLabel: 'TTFB Checker',
  },
})

const faqs = [
  {
    question: 'What is Time to First Byte (TTFB)?',
    answer: 'Time to First Byte (TTFB) measures navigation start to the first response byte. It includes redirects, applicable service worker startup, connection setup, and server work. Field guidance uses 800ms or less as good at the 75th percentile. Live HTTP probes measure response headers from our test edge, which can differ from a visitor\'s location.',
  },
  {
    question: 'Why is TTFB important for performance?',
    answer: 'A slow document response can delay FCP and LCP. TTFB is a diagnostic metric, not a Core Web Vital or a direct component of the Lighthouse Performance score. Early Hints and streamed HTML can deliver response bytes before the full document. Measure the LCP breakdown after a change; TTFB and LCP improvements can differ.',
  },
  {
    question: 'What causes slow TTFB?',
    answer: 'Slow TTFB is typically caused by: slow server-side processing, database query delays, no server-side caching, distance between user and server (no CDN), unoptimized backend code, shared hosting resource limits, and cold starts on serverless functions.',
  },
  {
    question: 'How do I improve my TTFB?',
    answer: 'To improve TTFB: use a CDN to serve content closer to users, implement server-side caching (Redis, Varnish), optimize database queries, use edge rendering or SSR at the edge, upgrade hosting infrastructure, enable HTTP/2 or HTTP/3, and reduce server-side processing complexity.',
  },
  {
    question: 'What is the difference between origin and URL TTFB in CrUX?',
    answer: 'Origin field data aggregates TTFB across all pages under one origin from eligible Chrome users. URL field data measures one specific page. Origin data has more samples and is more stable, while URL data shows page-specific latency when traffic is high enough.',
  },
]

useToolSeo({
  title: 'TTFB Checker: CrUX Field & Live HTTP Server Response Time',
  description: 'Check Time to First Byte on any origin or URL. Compare Chrome UX Report (CrUX) field p75 and live HTTP probe server response time, cache headers, and 25-week trends.',
  faqs,
})

const { trackUse } = useToolTracking('ttfb-checker')

const loadingMessage = 'Measuring live HTTP TTFB and CrUX field data...'

type Mode = 'origin' | 'url'

const route = useRoute()
const urlInput = ref('')
const mode = ref<Mode>('origin')
const formFactor = ref<FormFactor>('PHONE')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<TTFBCheckResponse>('ttfb-checker', {
  title: 'TTFB Checker',
  path: '/tools/ttfb-checker',
})
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const { device } = useFormFactorBridge(formFactor)

onMounted(() => {
  const queryDevice = readToolQueryValue(route.query.device) || readToolQueryValue(route.query.strategy)
  if (queryDevice === 'desktop' || queryDevice === 'mobile')
    device.value = queryDevice
})

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { mode: mode as Ref<string> },
  onReady: () => lookup(),
})
syncParam('mode', mode as Ref<string>, 'origin')
syncParam('device', device, 'mobile')

function lookup() {
  if (!urlInput.value.trim() || loading.value)
    return

  runBg(
    () => $fetch<TTFBCheckResponse>('/api/tools/ttfb-check', {
      method: 'POST',
      body: {
        url: urlInput.value,
        mode: mode.value,
        formFactor: formFactor.value,
        includeHistory: true,
        includeLab: true,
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

const hasAnyResult = computed(() => Boolean(result.value && (result.value.hasFieldData || result.value.lab || result.value.probe)))

const fieldSource = computed<FieldSource | null>(() => {
  const snapshot = result.value
  if (!snapshot?.field)
    return null
  return {
    provider: 'CrUX',
    scope: snapshot.mode,
    url: snapshot.url,
    device: snapshot.formFactor === 'PHONE'
      ? 'mobile'
      : snapshot.formFactor === 'TABLET'
        ? 'tablet'
        : snapshot.formFactor === 'ALL_FORM_FACTORS'
          ? 'all'
          : 'desktop',
    collectionPeriod: {
      _tag: 'Dates',
      start: snapshot.field.collectionPeriod.start,
      end: snapshot.field.collectionPeriod.end,
    },
  }
})

function formatDurationMs(ms: number): string {
  if (ms >= 1000)
    return `${(ms / 1000).toFixed(2)}s`
  return `${Math.round(ms)}ms`
}

function cacheStatusClass(status: string | null): string {
  if (!status)
    return 'bg-muted text-muted'
  const upper = status.toUpperCase()
  if (upper.includes('HIT'))
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
  if (upper.includes('MISS') || upper.includes('EXPIRED') || upper.includes('STALE') || upper.includes('REVALIDATED'))
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
  if (upper.includes('BYPASS') || upper.includes('DYNAMIC'))
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
  return 'bg-muted text-highlighted'
}

function httpStatusClass(status: number): string {
  if (status >= 200 && status < 300)
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
  if (status >= 300 && status < 400)
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
}

const ttfbTrendSeries = computed<CruxTrendSeries[]>(() => {
  const snapshot = result.value
  if (!snapshot?.history?.length)
    return []
  const points = snapshot.history.map(h => ({
    date: h.date,
    value: typeof h.ttfb75 === 'number' && h.ttfb75 > 0
      ? h.ttfb75
      : null,
  }))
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

const trendExportFilename = computed(() => {
  const host = (result.value?.url || 'site').replace(/^https?:\/\//, '').split('/')[0] || 'site'
  return `ttfb-trend-${host}-${device.value}.csv`
})

const markdownSummary = computed(() => {
  const snapshot = result.value
  if (!snapshot)
    return ''
  const lines = [
    `### TTFB Report: ${snapshot.url}`,
    '',
    `- **Scope**: ${snapshot.mode === 'origin'
      ? 'Origin'
      : 'URL'} (${device.value})`,
  ]
  if (snapshot.field)
    lines.push(`- **CrUX Field TTFB (p75)**: ${snapshot.field.ttfb.displayValue} (${snapshot.field.ttfb.rating}; ${snapshot.field.ttfb.histogram.good}% good)`)
  else
    lines.push('- **CrUX Field TTFB (p75)**: Unavailable')

  if (snapshot.probe) {
    lines.push(`- **Live HTTP Probe TTFB**: ${formatDurationMs(snapshot.probe.ttfbMs)} (HTTP ${snapshot.probe.status})`)
    if (snapshot.probe.redirectCount > 0)
      lines.push(`- **Redirects**: ${snapshot.probe.redirectCount} hop(s), ${formatDurationMs(snapshot.probe.redirectMs)} overhead (total ${formatDurationMs(snapshot.probe.totalMs)})`)
    if (snapshot.probe.cacheStatus) {
      lines.push(`- **Cache Status**: ${snapshot.probe.cacheStatus}${snapshot.probe.age
        ? ` (Age: ${snapshot.probe.age}s)`
        : ''}`)
    }
    if (snapshot.probe.cacheControl)
      lines.push(`- **Cache-Control**: \`${snapshot.probe.cacheControl}\``)
    if (snapshot.probe.serverTiming)
      lines.push(`- **Server-Timing**: \`${snapshot.probe.serverTiming}\``)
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
    id: 'cwv-history',
    label: '25-Week CWV History',
    to: '/tools/cwv-history',
    icon: 'i-carbon-chart-bar',
  },
  {
    id: 'lcp-finder',
    label: 'LCP Finder',
    to: '/tools/lcp-finder',
    icon: 'i-carbon-image',
  },
  {
    id: 'http-status',
    label: 'HTTP Status Checker',
    to: '/tools/http-status-checker',
    icon: 'i-carbon-network-3',
  },
]

const cwvCheckerLink = computed(() => {
  const target = (result.value?.url || urlInput.value).trim()
  if (!target)
    return '/tools/cwv-checker'
  return {
    path: '/tools/cwv-checker',
    query: {
      url: target,
      strategy: device.value === 'desktop'
        ? 'desktop'
        : 'mobile',
    },
  }
})
</script>

<template>
  <div class="min-h-screen">
    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="sky" />

    <ToolPageHero
      title="TTFB"
      accent="Checker"
      description="Measure Time to First Byte with Chrome UX Report (CrUX) field data, instant HTTP probe diagnostics, and 25-week trends."
      color="sky"
    />

    <ToolCard title="Time to First Byte">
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
                  :class="[mode === 'origin' ? 'bg-(--ui-segmented-active-bg) text-highlighted shadow-xs' : 'text-muted hover:text-highlighted']"
                  :disabled="loading"
                  @click="mode = 'origin'"
                >
                  Origin
                </button>
                <button
                  type="button"
                  class="min-h-11 sm:min-h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer"
                  :class="[mode === 'url' ? 'bg-(--ui-segmented-active-bg) text-highlighted shadow-xs' : 'text-muted hover:text-highlighted']"
                  :disabled="loading"
                  @click="mode = 'url'"
                >
                  URL
                </button>
              </div>
            </div>

            <ToolDeviceToggle v-model="device" :disabled="loading" />

            <UButton
              type="submit"
              size="lg"
              :disabled="!urlInput.trim() || loading"
              :loading="loading"
              color="primary"
              class="w-full sm:w-auto"
            >
              Check TTFB
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="sky" :started-at="startedAt" expected="Usually under 3 seconds." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- No Data State -->
      <div v-if="result && !hasAnyResult" class="p-6 sm:p-8">
        <div class="text-center max-w-md mx-auto">
          <UIcon name="i-carbon-warning-alt" class="w-8 h-8 text-amber-700 dark:text-amber-400 mx-auto mb-3" aria-hidden="true" />
          <h3 class="text-lg font-semibold text-highlighted mb-2">
            No TTFB Data Available
          </h3>
          <p class="text-sm text-muted mb-4">
            This {{ mode === 'origin' ? 'site' : 'page' }} does not have enough Chrome traffic for CrUX field data, and the live HTTP probe did not return a response.
          </p>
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
              Try Core Web Vitals Checker
            </UButton>
          </div>
        </div>
      </div>

      <!-- Results -->
      <div v-if="result && hasAnyResult" class="p-4 sm:p-6 space-y-8">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0 text-xs font-mono text-muted truncate">
            {{ result.url }}
          </div>
          <ToolActionBar
            :markdown="markdownSummary"
            markdown-label="Copy Markdown"
            :json-data="result"
            json-filename="ttfb-report.json"
          />
        </div>

        <!-- Field vs Live Probe Comparison -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Field Data Card -->
          <div
            v-motion="{}"
            :initial="{ opacity: 0, y: 20 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.3 }"
            class="p-5 rounded-xl border-2"
            :class="result.field
              ? [ratingColors[result.field.ttfb.rating].bg, ratingColors[result.field.ttfb.rating].border]
              : 'bg-muted/60 border-default'"
          >
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-carbon-group" class="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span class="text-xs font-semibold text-muted">Field data (CrUX)</span>
            </div>

            <div v-if="result.field">
              <div class="text-4xl font-bold font-mono tabular-nums mb-2" :class="ratingColors[result.field.ttfb.rating].text">
                {{ result.field.ttfb.displayValue }}
              </div>
              <div class="text-xs text-muted mb-3">
                75th percentile (p75)
              </div>

              <!-- Field histogram -->
              <div class="h-3 rounded-full overflow-hidden flex mb-2">
                <div class="bg-emerald-500" :style="{ width: `${result.field.ttfb.histogram.good}%` }" />
                <div class="bg-amber-500" :style="{ width: `${result.field.ttfb.histogram.needsImprovement}%` }" />
                <div class="bg-rose-500" :style="{ width: `${result.field.ttfb.histogram.poor}%` }" />
              </div>
              <div class="flex justify-between text-[11px] font-mono tabular-nums text-muted">
                <span>{{ result.field.ttfb.histogram.good }}% good</span>
                <span>{{ result.field.ttfb.histogram.needsImprovement }}% warn</span>
                <span>{{ result.field.ttfb.histogram.poor }}% poor</span>
              </div>

              <ToolFieldSource v-if="fieldSource" :source="fieldSource" class="mt-4 pt-3 border-t border-default/60" />
            </div>
            <div v-else class="space-y-3 text-muted">
              <div>
                <p class="text-sm font-medium text-highlighted">
                  Field data unavailable
                </p>
                <p class="text-xs mt-1">
                  This {{ result.mode === 'url' ? 'URL' : 'origin' }} does not have enough eligible Chrome traffic in CrUX.
                </p>
              </div>
              <div class="flex flex-wrap gap-2">
                <UButton
                  v-if="result.mode === 'url'"
                  type="button"
                  size="xs"
                  color="primary"
                  variant="soft"
                  class="min-h-11 sm:min-h-8 cursor-pointer"
                  @click="tryOriginScope"
                >
                  Try Origin scope
                </UButton>
                <UButton
                  :to="cwvCheckerLink"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  class="min-h-11 sm:min-h-8"
                >
                  Inspect lab metrics
                </UButton>
              </div>
            </div>
          </div>

          <!-- Live HTTP Probe Card -->
          <div
            v-motion="{}"
            :initial="{ opacity: 0, y: 20 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.3, delay: 0.1 }"
            class="p-5 rounded-xl border-2 bg-sky-500/8 border-sky-500/25"
          >
            <div class="flex items-center justify-between gap-2 mb-3">
              <div class="flex items-center gap-2">
                <UIcon name="i-carbon-flash" class="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span class="text-xs font-semibold text-muted">{{ result.probe ? 'Live HTTP probe' : 'Lab server response' }}</span>
              </div>
              <span
                v-if="result.probe"
                class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums"
                :class="httpStatusClass(result.probe.status)"
              >
                HTTP {{ result.probe.status }}
              </span>
            </div>

            <div v-if="result.lab">
              <div class="text-4xl font-bold font-mono tabular-nums mb-2 text-sky-700 dark:text-sky-400">
                {{ result.lab.ttfb.displayValue }}
              </div>
              <div class="text-xs text-muted mb-3">
                {{ result.probe && result.probe.redirectCount > 0 ? `Final hop TTFB (${formatDurationMs(result.probe.totalMs)} total with redirects)` : 'Live server response time' }}
              </div>

              <!-- Score bar -->
              <div class="h-3 rounded-full bg-accented overflow-hidden mb-2">
                <div
                  class="h-full rounded-full transition-all"
                  :class="result.lab.ttfb.score >= 90 ? 'bg-emerald-500' : result.lab.ttfb.score >= 50 ? 'bg-amber-500' : 'bg-rose-500'"
                  :style="{ width: `${result.lab.ttfb.score}%` }"
                />
              </div>
              <div class="flex items-center justify-between text-xs font-mono tabular-nums text-muted">
                <span>Response rating: {{ result.lab.ttfb.score }}/100</span>
                <span v-if="result.probe?.server" class="truncate max-w-[180px]">{{ result.probe.server }}</span>
              </div>
            </div>
            <div v-else class="text-muted">
              <p class="text-sm font-medium text-highlighted">
                Live HTTP probe unavailable
              </p>
              <p class="text-xs mt-1">
                The origin timed out or blocked direct HTTP probing.
              </p>
            </div>
          </div>
        </div>

        <!-- HTTP Response & Cache Diagnostics Strip -->
        <div v-if="result.probe" class="rounded-xl border border-default bg-default p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <UIcon name="i-carbon-network-4" class="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h3 class="text-sm font-semibold text-highlighted">
                HTTP Response &amp; Cache Diagnostics
              </h3>
            </div>
            <span v-if="result.probe.finalUrl !== result.url" class="text-xs font-mono text-muted truncate max-w-full sm:max-w-md">
              Final URL: {{ result.probe.finalUrl }}
            </span>
          </div>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="rounded-lg border border-default bg-elevated p-3">
              <div class="text-[11px] text-muted">
                Live TTFB
              </div>
              <div class="mt-1 text-lg font-bold font-mono tabular-nums text-highlighted">
                {{ formatDurationMs(result.probe.ttfbMs) }}
              </div>
              <div class="text-[11px] font-mono tabular-nums text-muted mt-0.5">
                Total: {{ formatDurationMs(result.probe.totalMs) }}
              </div>
            </div>

            <div class="rounded-lg border border-default bg-elevated p-3">
              <div class="text-[11px] text-muted">
                Redirect Overhead
              </div>
              <div class="mt-1 text-lg font-bold font-mono tabular-nums" :class="result.probe.redirectCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'">
                {{ result.probe.redirectCount > 0 ? formatDurationMs(result.probe.redirectMs) : '0ms' }}
              </div>
              <div class="text-[11px] font-mono tabular-nums text-muted mt-0.5">
                {{ result.probe.redirectCount === 0 ? 'No redirects' : `${result.probe.redirectCount} ${result.probe.redirectCount === 1 ? 'hop' : 'hops'}` }}
              </div>
            </div>

            <div class="rounded-lg border border-default bg-elevated p-3">
              <div class="text-[11px] text-muted">
                Cache Status
              </div>
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-mono font-semibold"
                  :class="cacheStatusClass(result.probe.cacheStatus)"
                >
                  {{ result.probe.cacheStatus || 'Not reported' }}
                </span>
              </div>
              <div v-if="result.probe.age" class="text-[11px] font-mono tabular-nums text-muted mt-1">
                Age: {{ result.probe.age }}s
              </div>
            </div>

            <div class="rounded-lg border border-default bg-elevated p-3">
              <div class="text-[11px] text-muted">
                HTTP Status &amp; Server
              </div>
              <div class="mt-1 flex items-center gap-2">
                <span class="text-lg font-bold font-mono tabular-nums text-highlighted">
                  {{ result.probe.status }}
                </span>
              </div>
              <div class="text-[11px] font-mono text-muted truncate mt-0.5">
                {{ result.probe.server || 'Server header hidden' }}
              </div>
            </div>
          </div>

          <div v-if="result.probe.cacheControl || result.probe.serverTiming" class="space-y-2 pt-2 border-t border-default/60">
            <div v-if="result.probe.cacheControl" class="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-xs">
              <span class="font-mono font-semibold text-muted shrink-0">Cache-Control</span>
              <code class="font-mono text-highlighted break-all">{{ result.probe.cacheControl }}</code>
            </div>
            <div v-if="result.probe.serverTiming" class="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-xs">
              <span class="font-mono font-semibold text-muted shrink-0">Server-Timing</span>
              <code class="font-mono text-highlighted break-all">{{ result.probe.serverTiming }}</code>
            </div>
          </div>
        </div>

        <!-- Comparison Insight -->
        <div v-if="result.field && result.lab" class="p-4 rounded-xl bg-sky-500/8 border border-sky-500/25">
          <div class="flex items-start gap-3">
            <UIcon name="i-carbon-idea" class="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p class="text-sm font-medium text-highlighted">
                Field vs Live Probe Comparison
              </p>
              <p class="text-sm text-muted mt-1">
                <template v-if="result.lab.ttfb.value > 0 && result.field.ttfb.p75 > result.lab.ttfb.value * 1.2">
                  Field TTFB is <strong class="text-amber-700 dark:text-amber-400">{{ Math.round((result.field.ttfb.p75 - result.lab.ttfb.value) / result.lab.ttfb.value * 100) }}% higher</strong> than the live probe.
                  Real users experience slower response times, likely due to geographic distance, cold cache hits, or mobile network latency.
                </template>
                <template v-else-if="result.lab.ttfb.value > result.field.ttfb.p75 * 1.2">
                  Live probe TTFB is higher than CrUX field p75. The probe edge location may be further from your origin or hit an uncached response.
                </template>
                <template v-else>
                  Field and live probe TTFB are close, showing consistent server response times across conditions.
                </template>
              </p>
            </div>
          </div>
        </div>

        <!-- TTFB Trend Chart -->
        <div v-if="ttfbTrendSeries.length > 0" class="space-y-3">
          <div class="flex items-center gap-2">
            <UIcon name="i-carbon-chart-bar" class="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 class="text-lg font-semibold text-highlighted">
              {{ result.history!.length }}-Week CrUX TTFB Trend
            </h3>
          </div>

          <ToolCruxTrendChart
            :series="ttfbTrendSeries"
            unit="ms"
            :thresholds="{ good: metricDefinitions.ttfb.good, poor: metricDefinitions.ttfb.poor }"
            metric-label="TTFB (p75)"
            :export-filename="trendExportFilename"
          />
        </div>

        <!-- Next Tool Links -->
        <ToolNextLinks
          current-tool-id="ttfb-checker"
          :url="result.url"
          :strategy="device === 'desktop' ? 'desktop' : 'mobile'"
          :links="nextLinks"
        />

        <!-- CLI Command -->
        <ToolCliCommand
          :site="result.url || urlInput"
          label="Scan every route with Unlighthouse"
          description="This checks one URL. Crawl and audit every page on your site locally or in CI."
        />
      </div>

      <ToolEmptyState v-if="!result && !loading && !error" icon="i-carbon-time" message="Enter a domain or URL to check TTFB" />
    </ToolCard>

    <!-- Feedback, FAQ & Related Resources -->
    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-7xl mx-auto">
        <ToolFeedback
          tool-id="ttfb-checker"
          :ready="!!result"
          :has-error="Boolean(error)"
          :context="{ url: urlInput, mode, formFactor }"
        />

        <ToolFaq :faqs="faqs" color="sky" />

        <!-- Related Resources -->
        <div class="mt-12 text-center">
          <h2 class="text-sm font-semibold text-highlighted mb-4">
            Learn More About Time to First Byte
          </h2>
          <p class="text-xs text-muted mb-4 max-w-xl mx-auto">
            Good field TTFB is 800 ms or less at the 75th percentile. Read the
            <NuxtLink to="/glossary/ttfb" class="text-primary hover:underline font-medium">Time to First Byte (TTFB) glossary</NuxtLink>
            for timing phases, thresholds, and server caching strategies.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton to="/learn-lighthouse/lcp" variant="ghost" size="sm">
              <UIcon name="i-carbon-image" class="w-4 h-4 mr-1" />
              LCP Guide
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              Core Web Vitals
            </UButton>
            <UButton to="/glossary/ttfb" variant="ghost" size="sm">
              <UIcon name="i-carbon-book" class="w-4 h-4 mr-1" />
              TTFB Glossary
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
