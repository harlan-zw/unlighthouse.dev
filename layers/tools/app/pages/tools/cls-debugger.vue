<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import { useClipboard, usePreferredReducedMotion } from '@vueuse/core'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-fit-to-screen',
    ariaLabel: 'CLS Debugger',
  },
})

const faqs = [
  {
    question: 'What is Cumulative Layout Shift (CLS)?',
    answer: 'Cumulative Layout Shift (CLS) is a Core Web Vital that measures visual stability. It quantifies how much page content unexpectedly shifts during loading. A good CLS score is 0.1 or less, meaning minimal unexpected movement of visible elements.',
  },
  {
    question: 'How do I find layout shift culprits on my page?',
    answer: 'This CLS debugger starts with an instant riplh scan for unsized images and font-display issues, then runs a full Lighthouse audit to report exact shifting DOM elements, shift clusters, filmstrip frames, and visual overlays.',
  },
  {
    question: 'What causes high CLS scores?',
    answer: 'High CLS is typically caused by images or videos without explicit width and height attributes, ads or embeds that resize after loading, web fonts causing FOUT or FOIT, dynamically injected content above existing content, and animations that trigger layout changes instead of using transform.',
  },
  {
    question: 'How do I fix Cumulative Layout Shift issues?',
    answer: 'To fix CLS: always set width and height on images and video elements, reserve space for ads and embeds with CSS aspect-ratio, use font-display: optional or swap with fallback fonts, avoid inserting content above existing content, and use CSS transforms for animations instead of properties that trigger layout.',
  },
  {
    question: 'What is the difference between CLS in lab data vs field data?',
    answer: 'Lab CLS measures layout shifts during initial page load in a controlled environment. Field CLS from real users captures shifts throughout the entire page session, including those from user interactions. Field data often shows higher CLS because it includes shifts from lazy-loaded content and user-triggered changes.',
  },
]

useToolSeo({
  title: 'CLS Debugger: Free Layout Shift Testing Tool',
  description: 'Free CLS testing tool. Enter a URL to find which elements cause Cumulative Layout Shift, inspect shift clusters and filmstrips, and copy fixes.',
  faqs,
})

const { trackUse } = useToolTracking('cls')

const loadingMessage = 'Finding layout shifts with Lighthouse...'

interface ShiftElement {
  node: string
  nodeLabel: string
  selector: string
  score: number
  boundingRect?: {
    top: number
    right: number
    bottom: number
    left: number
    width: number
    height: number
  }
}

interface RectBox {
  top: number
  left: number
  width: number
  height: number
}

interface ShiftCluster {
  clusterStartTime: number
  clusterEndTime: number
  clusterDuration: number
  clusterScore: number
  shifts: Array<{
    startTime: number
    score: number
    impactedNodes: Array<{
      node: string
      nodeLabel: string
      selector: string
      previousRect?: RectBox
      currentRect?: RectBox
    }>
  }>
}

interface ClsCause {
  id: string
  title: string
  description: string
  severity: 'high' | 'medium' | 'low'
}

interface ClsResult {
  url: string
  fetchedUrl: string
  timestamp: number
  framework: 'nuxt' | 'next' | 'vite' | null
  performanceScore: number
  strategy: 'mobile' | 'desktop'
  cls: {
    value: number
    displayValue: string
    score: number
    thresholds: { good: number, poor: number }
  }
  shiftElements: ShiftElement[]
  shiftClusters: ShiftCluster[]
  clsCauses: ClsCause[]
  clsCulprits: Array<{ cause: string, elements: string[] }>
  unsizedImages: Array<{ url: string, snippet: string, selector: string }>
  resources: Array<{ type: string, label: string, count: number, size: number }>
  filmstrip: Array<{ timing: number, data: string }>
  screenshot: { data: string, width: number, height: number } | null
}

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<ClsResult>('cls-debugger', {
  title: 'CLS Debugger',
  path: '/tools/cls-debugger',
})
const preview = ref<RiplhPreviewResponse | null>(null)
const previewGate = createRunGate()
const screenshotRef = ref<HTMLElement | null>(null)
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const selectedElement = ref<number | null>(null)
const showAllShiftElements = ref(false)
const copiedKey = ref<string | null>(null)
const toast = useToast()
const { copy: copyText } = useClipboard({ copiedDuring: 2000 })

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)
const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

const reducedMotion = usePreferredReducedMotion()

async function copyValue(key: string, value: string) {
  if (!value)
    return
  try {
    await copyText(value)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key)
        copiedKey.value = null
    }, 2000)
  }
  catch (err) {
    console.warn('[cls-debugger] Failed to copy snippet', err)
    toast.add({
      title: 'Could not copy text',
      description: 'Select and copy the snippet manually.',
      color: 'error',
    })
  }
}

function scrollToShiftElement(idx: number) {
  const container = screenshotRef.value
  const val = result.value
  const element = val?.shiftElements[idx]
  if (!container || !element?.boundingRect || !val?.screenshot)
    return

  selectedElement.value = idx
  const containerWidth = container.clientWidth
  const scale = containerWidth / val.screenshot.width
  const scaledTop = element.boundingRect.top * scale
  const containerHeight = container.clientHeight
  const scrollTop = Math.max(0, scaledTop - containerHeight / 3)
  container.scrollTo({
    top: scrollTop,
    behavior: reducedMotion.value === 'reduce'
      ? 'auto'
      : 'smooth',
  })
}

function analyze() {
  if (!urlInput.value.trim() || loading.value)
    return

  selectedElement.value = null
  showAllShiftElements.value = false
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
      console.warn('[cls-debugger] Fast riplh preview failed; waiting on Lighthouse', err)
    })

  runBg(
    () => $fetch<ClsResult>('/api/tools/cls', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

function formatScore(score: number) {
  return score.toFixed(3)
}

function formatRectDelta(prev?: RectBox, curr?: RectBox): string {
  if (!prev || !curr)
    return ''
  const parts: string[] = []
  const dx = Math.round(curr.left - prev.left)
  const dy = Math.round(curr.top - prev.top)
  const dw = Math.round(curr.width - prev.width)
  const dh = Math.round(curr.height - prev.height)
  if (dx !== 0) {
    parts.push(`x ${dx > 0
      ? '+'
      : ''}${dx}px`)
  }
  if (dy !== 0) {
    parts.push(`y ${dy > 0
      ? '+'
      : ''}${dy}px`)
  }
  if (dw !== 0) {
    parts.push(`w ${dw > 0
      ? '+'
      : ''}${dw}px`)
  }
  if (dh !== 0) {
    parts.push(`h ${dh > 0
      ? '+'
      : ''}${dh}px`)
  }
  return parts.length > 0
    ? parts.join(', ')
    : `(${Math.round(prev.left)}, ${Math.round(prev.top)}) to (${Math.round(curr.left)}, ${Math.round(curr.top)})`
}

const HTTP_PROTOCOL_RE = /^https?:\/\//i

function normalizeCruxUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed)
    return ''
  try {
    const withProtocol = HTTP_PROTOCOL_RE.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    return new URL(withProtocol).toString()
  }
  catch {
    return trimmed
  }
}

const activeUrl = computed(() => normalizeCruxUrl(result.value?.url || preview.value?.url || ''))
const cruxFormFactor = computed<'PHONE' | 'DESKTOP'>(() => {
  const activeStrategy = result.value?.strategy || preview.value?.strategy || strategy.value
  return activeStrategy === 'mobile'
    ? 'PHONE'
    : 'DESKTOP'
})

const visibleShiftElements = computed(() => {
  if (!result.value)
    return []
  return showAllShiftElements.value
    ? result.value.shiftElements
    : result.value.shiftElements.slice(0, 5)
})

const activeUnsizedImages = computed(() => {
  if (result.value)
    return result.value.unsizedImages
  return preview.value?.unsizedImages ?? []
})

const unsizedImageFixSnippet = computed(() => {
  const first = activeUnsizedImages.value[0]
  if (!first)
    return ''
  const src = first.url || '/hero.jpg'
  return `<!-- Reserve intrinsic aspect ratio to prevent layout shift -->
<img
  src="${src}"
  width="1200"
  height="675"
  style="aspect-ratio: 16 / 9; width: 100%; height: auto;"
  alt=""
>`
})

// Calculate position on threshold bar (0-100%)
const thresholdPosition = computed(() => {
  if (!result.value)
    return 0
  const cls = result.value.cls.value

  if (cls <= 0.1) {
    return (cls / 0.1) * 40
  }
  else if (cls <= 0.25) {
    return 40 + ((cls - 0.1) / 0.15) * 25
  }
  else {
    const cappedCls = Math.min(cls, 0.5)
    return 65 + ((cappedCls - 0.25) / 0.25) * 35
  }
})

// Severity color helper
function getSeverityColor(severity: 'high' | 'medium' | 'low') {
  return {
    high: 'text-rose-700 dark:text-rose-400',
    medium: 'text-amber-700 dark:text-amber-400',
    low: 'text-sky-700 dark:text-sky-400',
  }[severity]
}

function getSeverityBg(severity: 'high' | 'medium' | 'low') {
  return {
    high: 'bg-rose-500/8 border-rose-500/30',
    medium: 'bg-amber-500/8 border-amber-500/30',
    low: 'bg-sky-500/8 border-sky-500/30',
  }[severity]
}

// Insights based on results
const insights = computed<ToolInsight[]>(() => {
  if (!result.value)
    return []

  const items: ToolInsight[] = []
  const cls = result.value.cls
  const shiftElements = result.value.shiftElements
  const unsizedImages = result.value.unsizedImages
  const framework = result.value.framework

  if (cls.score >= 90) {
    items.push({
      type: 'positive',
      icon: 'i-carbon-checkmark-outline',
      title: 'Excellent layout stability',
      description: 'Your page has minimal layout shift. Users will have a smooth visual experience.',
    })
  }
  else if (cls.score >= 50) {
    items.push({
      type: 'info',
      icon: 'i-carbon-information',
      title: 'Some layout shifts detected',
      description: 'Your CLS is acceptable but could be improved. Focus on the elements listed below.',
    })
  }
  else {
    items.push({
      type: 'warning',
      icon: 'i-carbon-warning-alt',
      title: 'Significant layout instability',
      description: 'Users are experiencing jarring layout shifts. This directly impacts Core Web Vitals and SEO.',
    })
  }

  if (unsizedImages.length > 0) {
    items.push({
      type: 'warning',
      icon: 'i-carbon-image',
      title: `${unsizedImages.length} image${unsizedImages.length > 1
        ? 's'
        : ''} missing dimensions`,
      description: 'Add width and height attributes to prevent layout shifts when images load.',
    })
  }

  if (shiftElements.length > 3) {
    items.push({
      type: 'warning',
      icon: 'i-carbon-grid',
      title: `${shiftElements.length} elements shifting`,
      description: 'Multiple elements are causing shifts. Check for common causes like late-loading content or injected ads.',
    })
  }

  if (framework === 'nuxt' && cls.score < 90) {
    items.push({
      type: 'info',
      icon: 'i-logos-nuxt-icon',
      title: 'Nuxt CLS tips',
      description: 'Use @nuxt/image for automatic sizing, add skeleton loaders for async content, and use font-display: optional.',
    })
  }
  else if (framework === 'next' && cls.score < 90) {
    items.push({
      type: 'info',
      icon: 'i-logos-nextjs-icon',
      title: 'Next.js CLS tips',
      description: 'Use next/image for automatic sizing, add placeholder="blur" for images, and use next/font for zero-CLS fonts.',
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
    id: 'cwv-check',
    label: 'Core Web Vitals Checker',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-checkmark-outline',
  },
]

const reportMarkdown = computed(() => {
  if (result.value) {
    const lines = [
      `# CLS Analysis: ${result.value.fetchedUrl}`,
      '',
      `- Strategy: ${result.value.strategy}`,
      `- Lab CLS: ${result.value.cls.displayValue} (score ${Math.round(result.value.cls.score)}/100)`,
      `- Shifting elements: ${result.value.shiftElements.length}`,
      `- Unsized images: ${result.value.unsizedImages.length}`,
    ]
    if (result.value.shiftElements.length) {
      lines.push('', '## Top Shifting Elements')
      for (const el of result.value.shiftElements.slice(0, 10))
        lines.push(`- ${formatScore(el.score)}: ${el.nodeLabel || el.selector}`)
    }
    return lines.join('\n')
  }
  if (preview.value) {
    return [
      `# CLS Fast Preview (riplh): ${preview.value.fetchedUrl}`,
      '',
      `- Strategy: ${preview.value.strategy}`,
      ...(preview.value.clsFloor !== null
        ? [`- Static CLS floor: ${preview.value.clsFloor.toFixed(3)}`]
        : []),
      `- Unsized images: ${preview.value.unsizedImages.length}`,
      `- Font-display issues: ${preview.value.fontDisplayIssues.length}`,
    ].join('\n')
  }
  return ''
})

const exportPayload = computed(() => result.value ?? preview.value ?? undefined)
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="CLS"
      accent="Debugger"
      description="Find which elements cause layout shifts, inspect shift clusters and filmstrips, and copy fixes."
      color="amber"
    />

    <ToolCard title="CLS Analysis">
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
              <span class="sm:hidden">Find Shifts</span>
              <span class="hidden sm:inline">Find Layout Shifts</span>
            </UButton>
          </div>
        </form>
      </div>

      <!-- Loading State -->
      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="amber" :started-at="startedAt" expected="Fast static scan in ~1s; full Chrome shift clusters in 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Empty State -->
      <ToolEmptyState v-if="!result && !preview && !loading && !error" icon="i-carbon-fit-to-screen" message="Enter a URL to debug layout shifts" />

      <!-- Shared Preview & Full PSI Results Container -->
      <div v-if="result || preview" class="p-4 sm:p-6 space-y-6">
        <!-- Stage 1 Fast riplh Preview Header -->
        <template v-if="preview && !result">
          <div class="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                <UIcon name="i-carbon-flash" class="size-4 shrink-0" aria-hidden="true" />
                <span v-if="error">Showing fast static CLS scan (riplh). Full Lighthouse audit failed, so runtime shift clusters and filmstrips are unavailable.</span>
                <span v-else>Fast static CLS scan (riplh). Waiting for Chrome layout-shift clusters and filmstrip.</span>
              </div>
              <span class="px-2 py-0.5 text-[11px] font-mono rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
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
              json-filename="cls-preview.json"
            />
          </div>

          <!-- Preview stats -->
          <div class="grid grid-cols-3 gap-3">
            <div class="p-4 rounded-xl bg-muted/60 text-center">
              <div class="text-2xl font-bold font-mono tabular-nums text-highlighted">
                {{ preview.clsFloor !== null ? formatScore(preview.clsFloor) : 'N/A' }}
              </div>
              <div class="text-xs text-muted mt-1">
                Static CLS floor
              </div>
            </div>
            <div class="p-4 rounded-xl bg-muted/60 text-center">
              <div class="text-2xl font-bold font-mono tabular-nums" :class="preview.unsizedImages.length ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'">
                {{ preview.unsizedImages.length }}
              </div>
              <div class="text-xs text-muted mt-1">
                Unsized images
              </div>
            </div>
            <div class="p-4 rounded-xl bg-muted/60 text-center">
              <div class="text-2xl font-bold font-mono tabular-nums" :class="preview.fontDisplayIssues.length ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'">
                {{ preview.fontDisplayIssues.length }}
              </div>
              <div class="text-xs text-muted mt-1">
                Font-display issues
              </div>
            </div>
          </div>
        </template>

        <!-- Full PSI Results Header -->
        <template v-else-if="result">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="text-xs font-mono text-muted truncate max-w-md">
              {{ result.fetchedUrl }}
            </div>
            <ToolActionBar
              :markdown="reportMarkdown"
              :json-data="exportPayload"
              json-filename="cls-report.json"
            />
          </div>

          <!-- Hero: Screenshot + CLS Info side by side -->
          <div class="flex flex-col sm:flex-row gap-4">
            <!-- Screenshot with shift overlays -->
            <div v-if="result.screenshot" class="sm:w-1/2 flex justify-center">
              <div
                ref="screenshotRef"
                class="rounded-xl overflow-hidden border border-default bg-muted max-h-[350px] overflow-y-auto w-full"
                :style="{ maxWidth: `${result.screenshot.width}px` }"
              >
                <div class="relative w-full">
                  <img
                    :src="result.screenshot.data"
                    alt="Page screenshot"
                    :width="result.screenshot.width"
                    :height="result.screenshot.height"
                    class="w-full h-auto block"
                  >
                  <!-- Shift Element Overlays -->
                  <div
                    v-for="(element, idx) in result.shiftElements.filter(e => e.boundingRect)"
                    :key="idx"
                    class="absolute border-2 rounded-sm pointer-events-none transition-all duration-300"
                    :class="[
                      selectedElement === idx
                        ? 'border-sky-500 bg-sky-500/25 ring-2 ring-sky-500 ring-offset-1'
                        : 'border-rose-500/80 bg-rose-500/20',
                    ]"
                    :style="{
                      top: `${(element.boundingRect!.top / result.screenshot!.height) * 100}%`,
                      left: `${(element.boundingRect!.left / result.screenshot!.width) * 100}%`,
                      width: `${(element.boundingRect!.width / result.screenshot!.width) * 100}%`,
                      height: `${(element.boundingRect!.height / result.screenshot!.height) * 100}%`,
                    }"
                  >
                    <span
                      class="absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#07080A] rounded whitespace-nowrap"
                      :class="selectedElement === idx ? 'bg-sky-500' : 'bg-rose-500'"
                    >
                      {{ formatScore(element.score) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- CLS Info Card -->
            <div class="sm:w-1/2 flex flex-col justify-center">
              <div class="p-4 rounded-xl bg-muted/60 space-y-4">
                <!-- Score + Value -->
                <div class="flex items-center gap-4">
                  <div
                    class="w-14 h-14 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-xl font-bold shrink-0"
                    :class="{
                      'bg-emerald-500': result.cls.score >= 90,
                      'bg-amber-500': result.cls.score >= 50 && result.cls.score < 90,
                      'bg-rose-500': result.cls.score < 50,
                    }"
                  >
                    {{ Math.round(result.cls.score) }}
                  </div>
                  <div>
                    <div
                      class="text-2xl font-bold font-mono tabular-nums"
                      :class="{
                        'text-emerald-700 dark:text-emerald-400': result.cls.score >= 90,
                        'text-amber-700 dark:text-amber-400': result.cls.score >= 50 && result.cls.score < 90,
                        'text-rose-700 dark:text-rose-400': result.cls.score < 50,
                      }"
                    >
                      {{ result.cls.displayValue }}
                    </div>
                    <div class="text-xs text-muted">
                      Cumulative Layout Shift
                    </div>
                  </div>
                </div>

                <!-- Quick Stats -->
                <div class="grid grid-cols-3 gap-2 border-t border-default pt-3">
                  <div class="text-center p-2 rounded-lg bg-elevated">
                    <div class="text-lg font-bold font-mono tabular-nums text-highlighted">
                      {{ result.shiftElements.length }}
                    </div>
                    <div class="text-[10px] text-muted">
                      Shifting Elements
                    </div>
                  </div>
                  <div class="text-center p-2 rounded-lg bg-elevated">
                    <div class="text-lg font-bold font-mono tabular-nums text-highlighted">
                      {{ result.shiftClusters.length }}
                    </div>
                    <div class="text-[10px] text-muted">
                      Shift Clusters
                    </div>
                  </div>
                  <div class="text-center p-2 rounded-lg bg-elevated">
                    <div class="text-lg font-bold font-mono tabular-nums text-highlighted">
                      {{ result.unsizedImages.length }}
                    </div>
                    <div class="text-[10px] text-muted">
                      Unsized Images
                    </div>
                  </div>
                </div>

                <!-- Framework badge -->
                <div v-if="result.framework" class="flex items-center gap-2">
                  <span
                    class="px-2 py-1 text-xs font-medium rounded flex items-center gap-1.5" :class="{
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
            </div>
          </div>

          <ToolInsightList :insights="insights" />
        </template>

        <!-- Shared CrUX Field Data (persists from preview to full PSI result) -->
        <ToolCruxFieldDataCard
          v-if="activeUrl"
          metric="cls"
          :url="activeUrl"
          :form-factor="cruxFormFactor"
          :lab-value="result?.cls.value"
          :lab-display-value="result?.cls.displayValue"
        />

        <!-- Stage 1 Preview Details -->
        <template v-if="preview && !result">
          <!-- Preview Unsized Images -->
          <div v-if="preview.unsizedImages.length" class="rounded-xl border border-default overflow-hidden">
            <div class="px-4 py-3 bg-default border-b border-default flex items-center gap-2">
              <UIcon name="i-carbon-image" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span class="text-sm font-semibold">Images Missing Dimensions ({{ preview.unsizedImages.length }})</span>
            </div>
            <div class="p-3 space-y-2">
              <div
                v-for="(img, idx) in preview.unsizedImages"
                :key="idx"
                class="p-2.5 rounded-lg bg-amber-500/8 border border-amber-500/30 flex items-start justify-between gap-2"
              >
                <div class="min-w-0 flex-1">
                  <code class="block text-xs text-default truncate">{{ img.snippet || img.url }}</code>
                  <code v-if="img.selector" class="block text-[11px] text-sky-700 dark:text-sky-400 truncate mt-0.5">{{ img.selector }}</code>
                </div>
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  class="shrink-0 cursor-pointer"
                  :icon="copiedKey === `p-img-${idx}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                  @click="copyValue(`p-img-${idx}`, img.selector || img.snippet || img.url)"
                />
              </div>
            </div>
          </div>

          <!-- Copyable aspect-ratio fix -->
          <div v-if="unsizedImageFixSnippet" class="rounded-xl border border-amber-500/30 bg-elevated p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-highlighted">Copyable width, height, and aspect-ratio fix</span>
              <UButton
                type="button"
                size="xs"
                variant="soft"
                color="neutral"
                class="cursor-pointer"
                :icon="copiedKey === 'unsized-fix' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                @click="copyValue('unsized-fix', unsizedImageFixSnippet)"
              >
                {{ copiedKey === 'unsized-fix' ? 'Copied' : 'Copy fix' }}
              </UButton>
            </div>
            <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-amber-300 overflow-x-auto"><code>{{ unsizedImageFixSnippet }}</code></pre>
          </div>

          <!-- Preview Font Display Issues -->
          <div v-if="preview.fontDisplayIssues.length" class="rounded-xl border border-default overflow-hidden">
            <div class="px-4 py-3 bg-default border-b border-default flex items-center gap-2">
              <UIcon name="i-carbon-text-font" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span class="text-sm font-semibold">Font-Display Issues</span>
            </div>
            <div class="divide-y divide-default">
              <div
                v-for="(font, idx) in preview.fontDisplayIssues"
                :key="idx"
                class="px-4 py-2.5 flex items-center justify-between text-xs gap-2"
              >
                <span class="font-medium text-highlighted truncate">{{ font.fontFamily || 'Unnamed font' }}</span>
                <span class="font-mono text-amber-700 dark:text-amber-400 shrink-0">font-display: {{ font.fontDisplay || 'auto' }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- Full PSI Results Details -->
        <template v-else-if="result">
          <!-- Filmstrip Timeline -->
          <div v-if="result.filmstrip.length">
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-carbon-video" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span class="text-sm font-semibold text-highlighted">Page Load Filmstrip</span>
            </div>
            <div class="overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              <div class="flex gap-2 min-w-max">
                <div
                  v-for="(frame, idx) in result.filmstrip"
                  :key="idx"
                  class="flex flex-col items-center"
                >
                  <div class="w-16 h-28 sm:w-20 sm:h-36 rounded-lg overflow-hidden border border-default bg-muted">
                    <img
                      :src="frame.data"
                      :alt="`Frame at ${formatMs(frame.timing)}`"
                      width="80"
                      height="144"
                      class="w-full h-full object-cover object-top"
                    >
                  </div>
                  <span class="text-[10px] font-mono text-muted mt-1 tabular-nums">{{ formatMs(frame.timing) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="grid lg:grid-cols-2 gap-6">
            <!-- Left: Threshold & Shift Elements -->
            <div class="space-y-5">
              <!-- Threshold Bar -->
              <div class="p-4 rounded-xl bg-muted/60">
                <div class="flex items-center gap-2 mb-3">
                  <UIcon name="i-carbon-chart-bar" class="w-4 h-4 text-muted" />
                  <span class="text-sm font-semibold">CLS Threshold</span>
                </div>
                <div class="relative">
                  <div class="flex h-3 rounded-full overflow-hidden shadow-inner">
                    <div class="flex-[1] bg-emerald-500" />
                    <div class="flex-[1.5] bg-amber-500" />
                    <div class="flex-[2.5] bg-rose-500" />
                  </div>
                  <!-- Position indicator -->
                  <div
                    class="absolute top-0 -translate-x-1/2 transition-all duration-500"
                    :style="{ left: `${thresholdPosition}%` }"
                  >
                    <div class="flex flex-col items-center">
                      <div
                        class="w-4 h-4 rounded-full border-2 border-[var(--ui-bg)] shadow-md flex items-center justify-center"
                        :class="{
                          'bg-emerald-500': result.cls.score >= 90,
                          'bg-amber-500': result.cls.score >= 50 && result.cls.score < 90,
                          'bg-rose-500': result.cls.score < 50,
                        }"
                      />
                      <div class="w-0.5 h-2 bg-accented" />
                      <span class="text-[10px] font-mono font-bold tabular-nums mt-0.5">{{ result.cls.displayValue }}</span>
                    </div>
                  </div>
                </div>
                <div class="flex justify-between mt-6 text-[10px] font-mono text-muted">
                  <span>0</span>
                  <span class="text-emerald-700 dark:text-emerald-400 font-medium">≤0.1 Good</span>
                  <span class="text-amber-700 dark:text-amber-400">0.25</span>
                  <span class="text-rose-700 dark:text-rose-400">Poor</span>
                </div>
              </div>

              <!-- Shift Elements List (with Show All toggle + Copy selector) -->
              <div v-if="result.shiftElements.length" class="rounded-xl border border-default overflow-hidden">
                <div class="px-4 py-3 bg-default border-b border-default flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <UIcon name="i-carbon-fit-to-screen" class="w-4 h-4 text-muted" />
                    <span class="text-sm font-semibold">Elements Causing Shifts ({{ result.shiftElements.length }})</span>
                  </div>
                  <UButton
                    v-if="result.shiftElements.length > 5"
                    type="button"
                    size="xs"
                    variant="ghost"
                    color="neutral"
                    class="cursor-pointer"
                    @click="showAllShiftElements = !showAllShiftElements"
                  >
                    {{ showAllShiftElements ? 'Show top 5' : `Show all (${result.shiftElements.length})` }}
                  </UButton>
                </div>
                <div class="divide-y divide-default">
                  <div
                    v-for="(element, idx) in visibleShiftElements"
                    :key="idx"
                    class="p-3 transition-colors"
                    :class="{ 'bg-sky-500/10': selectedElement === idx }"
                  >
                    <div class="flex items-start gap-2.5">
                      <button
                        type="button"
                        class="flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer hover:opacity-90"
                        @click="scrollToShiftElement(idx)"
                      >
                        <div
                          class="shrink-0 px-2 py-1 rounded-md border"
                          :class="element.score > 0.1 ? 'bg-rose-500/12 border-rose-500/30' : 'bg-amber-500/12 border-amber-500/30'"
                        >
                          <span
                            class="text-sm font-mono font-bold tabular-nums"
                            :class="element.score > 0.1 ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'"
                          >
                            {{ formatScore(element.score) }}
                          </span>
                        </div>
                        <div class="flex-1 min-w-0">
                          <p class="text-sm font-medium text-highlighted truncate">
                            {{ element.nodeLabel || 'Unknown element' }}
                          </p>
                          <code v-if="element.selector" class="block text-xs text-sky-700 dark:text-sky-400 truncate mt-0.5">
                            {{ element.selector }}
                          </code>
                          <code v-if="element.node" class="block text-[11px] text-muted truncate mt-0.5">
                            {{ element.node }}
                          </code>
                        </div>
                      </button>
                      <UButton
                        v-if="element.selector || element.node"
                        type="button"
                        size="xs"
                        variant="ghost"
                        color="neutral"
                        class="shrink-0 cursor-pointer"
                        :icon="copiedKey === `el-${idx}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                        aria-label="Copy selector"
                        @click="copyValue(`el-${idx}`, element.selector || element.node)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <!-- No shifts message -->
              <div v-else class="text-center py-8 rounded-xl border border-default bg-muted/40">
                <UIcon name="i-carbon-checkmark-outline" class="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p class="text-sm text-muted">
                  No significant layout shifts detected!
                </p>
                <p class="text-xs text-muted mt-1">
                  Your page has excellent visual stability.
                </p>
              </div>
            </div>

            <!-- Right: Causes, Culprits & Fixes -->
            <div class="space-y-5">
              <!-- CLS Culprits Insight -->
              <div v-if="result.clsCulprits.length" class="rounded-xl border border-default overflow-hidden">
                <div class="px-4 py-3 bg-default border-b border-default flex items-center gap-2">
                  <UIcon name="i-carbon-search" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span class="text-sm font-semibold">Root Cause Culprits</span>
                </div>
                <div class="divide-y divide-default">
                  <div
                    v-for="(culprit, idx) in result.clsCulprits"
                    :key="idx"
                    class="p-3 space-y-1.5"
                  >
                    <p class="text-sm font-medium text-highlighted">
                      {{ culprit.cause }}
                    </p>
                    <div class="flex flex-wrap gap-1.5">
                      <span
                        v-for="(el, elIdx) in culprit.elements"
                        :key="elIdx"
                        class="px-2 py-0.5 rounded bg-muted text-xs font-mono text-default"
                      >
                        {{ el }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Common Causes -->
              <div v-if="result.clsCauses.length">
                <div class="flex items-center gap-2 mb-3">
                  <UIcon name="i-carbon-warning-alt" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span class="text-sm font-semibold">Common Causes Found</span>
                </div>
                <div class="space-y-2">
                  <div
                    v-for="cause in result.clsCauses"
                    :key="cause.id"
                    class="p-3 rounded-lg border"
                    :class="getSeverityBg(cause.severity)"
                  >
                    <div class="flex items-start gap-2">
                      <UIcon
                        name="i-carbon-warning"
                        class="w-4 h-4 shrink-0 mt-0.5"
                        :class="getSeverityColor(cause.severity)"
                      />
                      <div>
                        <p class="text-sm font-medium text-highlighted">
                          {{ cause.title }}
                        </p>
                        <p class="text-xs text-muted mt-0.5">
                          {{ cause.description }}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Unsized Images -->
              <div v-if="result.unsizedImages.length" class="rounded-xl border border-default overflow-hidden">
                <div class="px-4 py-3 bg-default border-b border-default flex items-center gap-2">
                  <UIcon name="i-carbon-image" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span class="text-sm font-semibold">Images Missing Dimensions</span>
                </div>
                <div class="p-3 space-y-2">
                  <div
                    v-for="(img, idx) in result.unsizedImages"
                    :key="idx"
                    class="p-2.5 rounded-lg bg-amber-500/8 border border-amber-500/30 flex items-start justify-between gap-2"
                  >
                    <div class="min-w-0 flex-1">
                      <code class="block text-xs text-default truncate">
                        {{ img.snippet || img.url }}
                      </code>
                      <p class="text-[10px] text-amber-700 dark:text-amber-400 mt-1">
                        Add width and height attributes
                      </p>
                    </div>
                    <UButton
                      type="button"
                      size="xs"
                      variant="ghost"
                      color="neutral"
                      class="shrink-0 cursor-pointer"
                      :icon="copiedKey === `img-${idx}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                      aria-label="Copy image snippet"
                      @click="copyValue(`img-${idx}`, img.snippet || img.url)"
                    />
                  </div>
                </div>
              </div>

              <!-- Copyable aspect-ratio fix snippet -->
              <div v-if="unsizedImageFixSnippet" class="rounded-xl border border-amber-500/30 bg-elevated p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-semibold text-highlighted">Copyable width, height, and aspect-ratio fix</span>
                  <UButton
                    type="button"
                    size="xs"
                    variant="soft"
                    color="neutral"
                    class="cursor-pointer"
                    :icon="copiedKey === 'unsized-fix-full' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                    @click="copyValue('unsized-fix-full', unsizedImageFixSnippet)"
                  >
                    {{ copiedKey === 'unsized-fix-full' ? 'Copied' : 'Copy fix' }}
                  </UButton>
                </div>
                <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-amber-300 overflow-x-auto"><code>{{ unsizedImageFixSnippet }}</code></pre>
              </div>

              <!-- No causes found -->
              <div v-if="!result.clsCauses.length && !result.unsizedImages.length && result.cls.score >= 90" class="text-center py-8 rounded-xl border border-default bg-muted/40">
                <UIcon name="i-carbon-meter" class="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p class="text-sm text-muted">
                  No common CLS issues detected!
                </p>
                <p class="text-xs text-muted mt-1">
                  Your layout stability is excellent.
                </p>
              </div>
            </div>
          </div>

          <!-- Shift Clusters Timeline -->
          <div v-if="result.shiftClusters.length" class="rounded-xl border border-default overflow-hidden">
            <div class="px-4 py-3 bg-default border-b border-default flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <UIcon name="i-carbon-layers" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span class="text-sm font-semibold">Layout Shift Clusters ({{ result.shiftClusters.length }})</span>
              </div>
              <span class="text-xs text-muted">Grouped by 1s session windows</span>
            </div>
            <div class="divide-y divide-default">
              <div
                v-for="(cluster, cIdx) in result.shiftClusters"
                :key="cIdx"
                class="p-4 space-y-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 text-xs font-mono text-muted">
                    <span class="font-semibold text-highlighted">Cluster {{ cIdx + 1 }}</span>
                    <span>{{ formatMs(cluster.clusterStartTime) }} to {{ formatMs(cluster.clusterEndTime) }}</span>
                    <span v-if="cluster.clusterDuration">({{ formatMs(cluster.clusterDuration) }})</span>
                  </div>
                  <span
                    class="px-2 py-0.5 rounded font-mono text-xs font-bold tabular-nums"
                    :class="cluster.clusterScore > 0.1 ? 'bg-rose-500/12 text-rose-700 dark:text-rose-400' : 'bg-amber-500/12 text-amber-700 dark:text-amber-400'"
                  >
                    CLS {{ formatScore(cluster.clusterScore) }}
                  </span>
                </div>

                <div v-if="cluster.shifts.length" class="space-y-2 pl-3 border-l-2 border-default">
                  <div
                    v-for="(shift, sIdx) in cluster.shifts"
                    :key="sIdx"
                    class="space-y-1.5"
                  >
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-mono text-muted">Shift at {{ formatMs(shift.startTime) }}</span>
                      <span class="font-mono font-semibold text-highlighted tabular-nums">+{{ formatScore(shift.score) }}</span>
                    </div>
                    <div v-if="shift.impactedNodes.length" class="space-y-1">
                      <div
                        v-for="(node, nIdx) in shift.impactedNodes"
                        :key="nIdx"
                        class="p-2 rounded bg-muted/50 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                      >
                        <div class="min-w-0 flex-1">
                          <span class="font-medium text-highlighted">{{ node.nodeLabel || node.selector || 'Element' }}</span>
                          <code v-if="node.selector" class="block text-[11px] text-sky-700 dark:text-sky-400 truncate">{{ node.selector }}</code>
                        </div>
                        <span
                          v-if="node.previousRect && node.currentRect"
                          class="font-mono text-[11px] text-amber-700 dark:text-amber-400 shrink-0 tabular-nums"
                        >
                          {{ formatRectDelta(node.previousRect, node.currentRect) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="cls"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="result?.fetchedUrl || preview?.fetchedUrl || ''"
          :description="result
            ? 'Catch layout shift regressions across every page on your site.'
            : 'Catch layout shifts across every route on your site before shipping.'"
        />
      </div>

      <!-- Feedback -->
      <div v-if="result || preview || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="cls"
          :ready="Boolean(result || preview)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl, strategy }"
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-7xl mx-auto">
        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="amber" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <p class="text-sm text-muted mb-4">
            Explore more Core Web Vitals tools
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/lcp-finder" variant="outline" size="sm" icon="i-carbon-image">
              LCP Finder
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              Full Performance Report
            </UButton>
            <UButton to="/learn-lighthouse/cls" variant="outline" size="sm" icon="i-carbon-book">
              CLS Optimization Guide
            </UButton>
          </div>
        </div>
      </div>
    </section>

    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="amber" />
  </div>
</template>
