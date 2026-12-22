<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import { useClipboard, usePreferredReducedMotion } from '@vueuse/core'
import { extractSrcFromSnippet } from '~~/shared/riplh-preview'
import { createRunGate } from '~~/shared/run-gate'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-image',
    ariaLabel: 'LCP Element Finder',
  },
})

const faqs = [
  {
    question: 'What is Largest Contentful Paint (LCP)?',
    answer: 'Largest Contentful Paint (LCP) is a Core Web Vital that measures loading performance. It marks the time when the largest content element (usually an image or text block) becomes visible in the viewport. A good LCP is 2.5 seconds or less.',
  },
  {
    question: 'How do I find my LCP element?',
    answer: 'This tool identifies your LCP element automatically by running a Lighthouse audit. It shows which element is your LCP (typically a hero image, video poster, or large heading) along with timing breakdowns and optimization steps.',
  },
  {
    question: 'Why is my LCP image lazy-loaded?',
    answer: 'Lazy-loading your LCP image is a common mistake that significantly hurts performance. Images above the fold (visible without scrolling) should load immediately with fetchpriority="high" and never use loading="lazy". This tool detects if your LCP is incorrectly lazy-loaded.',
  },
  {
    question: 'How do I improve LCP?',
    answer: 'To improve LCP: preload your LCP image with <link rel="preload">, add fetchpriority="high" to the LCP element, use modern image formats (WebP/AVIF), optimize server response time (TTFB), remove render-blocking resources, and ensure the LCP element is in the initial HTML (not injected by JavaScript).',
  },
  {
    question: 'What are the LCP sub-parts or phases?',
    answer: 'LCP consists of four phases: Time to First Byte (TTFB), Resource Load Delay (time from TTFB until the browser starts loading the LCP resource), Resource Load Time (time to download the LCP resource), and Element Render Delay (time from download complete until the element is painted). Optimizing each phase improves overall LCP.',
  },
]

useToolSeo({
  title: 'LCP Element Finder: Identify Largest Contentful Paint',
  description: 'Free LCP test tool. Find your Largest Contentful Paint element, see timing breakdowns, and get actionable recommendations to improve loading speed.',
  faqs,
})

const { trackUse } = useToolTracking('lcp')

const loadingMessage = 'Finding the largest contentful paint with Lighthouse...'

// State
const urlInput = ref('')
const strategy = ref<'mobile' | 'desktop'>('mobile')
const { loading, error, result, startedAt, run: runBg } = useToolBackgroundRequest<LcpResult>('lcp-finder', {
  title: 'LCP Finder',
  path: '/tools/lcp-finder',
})
const preview = ref<RiplhPreviewResponse | null>(null)
const previewGate = createRunGate()
const screenshotRef = ref<HTMLElement | null>(null)
const loadingContainerRef = ref<HTMLElement | ComponentPublicInstance | null>(null)
const toast = useToast()
const { copy: copySnippet, copied: snippetCopied } = useClipboard({ copiedDuring: 2000 })

const { showFloatingLoader } = useToolFloatingLoader(loading, loadingContainerRef)

// LCP Phases visualization state
const lcpPhaseMode = ref<'image' | 'text'>('image')
const phaseHovered = ref<string | null>(null)
const isAnimating = ref(false)
const animationProgress = ref<number[]>([])

const lcpPhases = computed(() => {
  const isImage = lcpPhaseMode.value === 'image'
  return [
    {
      id: 'ttfb',
      label: 'Time to First Byte',
      shortLabel: 'TTFB',
      duration: isImage ? 800 : 600,
      percentage: isImage ? 25 : 30,
      color: '#CFE9DF',
      icon: 'i-carbon-bare-metal-server',
      description: 'Time waiting for the server to respond with the first byte of HTML.',
      tips: [
        'Use a CDN to serve content closer to users',
        'Enable server-side caching',
        'Optimize database queries',
        'Consider edge rendering (SSR at the edge)',
      ],
      appliesTo: 'both',
    },
    {
      id: 'loadDelay',
      label: 'Resource Load Delay',
      shortLabel: 'Load Delay',
      duration: isImage ? 400 : 0,
      percentage: isImage ? 15 : 0,
      color: '#A5D8C5',
      icon: 'i-carbon-time',
      description: 'Time between TTFB and when the browser starts loading the LCP resource.',
      tips: [
        'Add <link rel="preload"> for LCP image',
        'Avoid lazy-loading the LCP image',
        'Inline critical CSS to unblock rendering',
        'Remove render-blocking JavaScript',
      ],
      appliesTo: 'image',
    },
    {
      id: 'loadDuration',
      label: 'Resource Load Duration',
      shortLabel: 'Load Time',
      duration: isImage ? 600 : 0,
      percentage: isImage ? 25 : 0,
      color: '#79C5AB',
      icon: 'i-carbon-download',
      description: 'Time spent downloading the LCP image or video resource.',
      tips: [
        'Compress images with WebP or AVIF',
        'Use responsive images with srcset',
        'Serve appropriately sized images',
        'Use a fast CDN with HTTP/2 or HTTP/3',
      ],
      appliesTo: 'image',
    },
    {
      id: 'renderDelay',
      label: 'Element Render Delay',
      shortLabel: 'Render Delay',
      duration: isImage ? 700 : 1400,
      percentage: isImage ? 35 : 70,
      color: '#4CB08F',
      icon: 'i-carbon-paint-brush',
      description: 'Time from resource loaded (or TTFB for text) until the element is painted.',
      tips: [
        'Reduce JavaScript bundle size',
        'Use font-display: optional for web fonts',
        'Minimize main thread blocking',
        'Defer non-critical JavaScript',
      ],
      appliesTo: 'both',
    },
  ].filter(p => p.appliesTo === 'both' || p.appliesTo === lcpPhaseMode.value)
})

const totalDuration = computed(() => lcpPhases.value.reduce((sum, p) => sum + p.duration, 0))

// Current animation phase for wireframe visualization
const currentAnimationPhase = computed(() => {
  if (!isAnimating.value)
    return null
  // Find the phase that's currently animating (progress > 0 but < 1)
  const activeIdx = animationProgress.value.findIndex((p, idx) => {
    const isActive = p > 0 && p < 1
    const isLastCompleted = p === 1 && animationProgress.value.slice(idx + 1).every(v => v === 0)
    return isActive || isLastCompleted
  })
  if (activeIdx >= 0)
    return lcpPhases.value[activeIdx]?.id || null
  // All complete
  if (animationProgress.value.every(p => p === 1))
    return 'complete'
  return null
})

const reducedMotion = usePreferredReducedMotion()

// Animation playback - 4x slower (each phase takes ~1.2s to animate)
function playAnimation() {
  if (isAnimating.value)
    return
  if (reducedMotion.value === 'reduce') {
    animationProgress.value = lcpPhases.value.map(() => 1)
    return
  }
  isAnimating.value = true
  animationProgress.value = lcpPhases.value.map(() => 0)

  const animatePhase = (idx: number) => {
    if (idx >= lcpPhases.value.length) {
      setTimeout(() => {
        isAnimating.value = false
      }, 800)
      return
    }

    // Animate this phase's width from 0 to 100 over 1.2s
    const startTime = performance.now()
    const duration = 1200 // 1.2s per phase

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      animationProgress.value[idx] = progress

      if (progress < 1) {
        requestAnimationFrame(animate)
      }
      else {
        // Small pause before next phase
        setTimeout(animatePhase, 200, idx + 1)
      }
    }

    requestAnimationFrame(animate)
  }

  animatePhase(0)
}

// Reset animation when mode changes
watch(lcpPhaseMode, () => {
  isAnimating.value = false
  animationProgress.value = []
})

const { syncParam } = useToolUrlSync(urlInput, {
  extraParams: { strategy: strategy as Ref<string> },
  onReady: () => analyze(),
})
syncParam('strategy', strategy as Ref<string>, 'mobile')

// Auto-scroll screenshot to LCP element
function scrollToLcpElement() {
  const container = screenshotRef.value
  const val = result.value
  if (!container || !val?.element?.boundingRect || !val.screenshot)
    return

  // Calculate scroll position based on the actual rendered size
  const containerWidth = container.clientWidth
  const scale = containerWidth / val.screenshot.width
  const scaledTop = val.element.boundingRect.top * scale
  const containerHeight = container.clientHeight

  // Center the element in the viewport
  const scrollTop = Math.max(0, scaledTop - containerHeight / 3)
  container.scrollTo({
    top: scrollTop,
    behavior: reducedMotion.value === 'reduce'
      ? 'auto'
      : 'smooth',
  })
}

watch(result, (val) => {
  if (val?.element?.boundingRect && val.screenshot) {
    // Wait for DOM update and image to potentially load
    nextTick(() => {
      setTimeout(scrollToLcpElement, 100)
    })
  }
})

interface LcpPhase {
  id: string
  label: string
  duration: number
}

interface LcpResult {
  url: string
  fetchedUrl: string
  timestamp: number
  framework: 'nuxt' | 'next' | 'vite' | null
  lcp: {
    value: number
    displayValue: string
    score: number
  }
  phases: LcpPhase[]
  element: {
    tagName: string
    snippet: string
    selector: string
    type: string
    boundingRect?: {
      top: number
      right: number
      bottom: number
      left: number
      width: number
      height: number
    }
  } | null
  discovery: {
    eagerlyLoaded: boolean | null
    requestDiscoverable: boolean | null
    priorityHinted: boolean | null
  } | null
  opportunities: Array<{
    id: string
    title: string
    description: string
    displayValue: string
    score: number
    savings: { ms: number, bytes?: number } | null
  }>
  screenshot: {
    data: string
    width: number
    height: number
  } | null
  strategy: 'mobile' | 'desktop'
  performanceScore: number
}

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
      console.warn('[lcp-finder] Fast riplh preview failed; waiting on Lighthouse', err)
    })

  runBg(
    () => $fetch<LcpResult>('/api/tools/lcp', {
      query: { url: urlInput.value, strategy: strategy.value },
    }),
    urlInput.value,
    () => trackUse(),
  )
}

const activeUrl = computed(() => result.value?.url || preview.value?.url || '')
const activeFramework = computed(() => result.value?.framework ?? preview.value?.framework ?? null)

const lcpImageSrc = computed(() => {
  if (result.value) {
    const fullEl = result.value.element
    if (fullEl?.type !== 'image')
      return null
    const previewSrc = preview.value?.lcp.element?.type === 'image'
      ? preview.value.lcp.element.src
      : null
    return extractSrcFromSnippet(fullEl.snippet) || previewSrc || null
  }
  const previewEl = preview.value?.lcp.element
  if (previewEl?.type === 'image') {
    return previewEl.src || extractSrcFromSnippet(previewEl.snippet) || null
  }
  return null
})

const preloadSnippet = computed(() => {
  const src = lcpImageSrc.value
  if (!src)
    return null
  const fw = activeFramework.value
  if (fw === 'nuxt') {
    return {
      label: 'Nuxt preload snippet',
      code: `<NuxtImg src="${src}" preload fetchpriority="high" />`,
    }
  }
  if (fw === 'next') {
    return {
      label: 'Next.js priority image snippet',
      code: `<Image src="${src}" priority width={1200} height={630} alt="" />`,
    }
  }
  return {
    label: 'HTML preload snippet',
    code: `<link rel="preload" as="image" href="${src}" fetchpriority="high">`,
  }
})

async function handleCopyPreloadSnippet() {
  if (!preloadSnippet.value)
    return
  try {
    await copySnippet(preloadSnippet.value.code)
  }
  catch (err) {
    console.warn('[lcp-finder] Failed to copy preload snippet', err)
    toast.add({
      title: 'Could not copy snippet',
      description: 'Select and copy the snippet manually.',
      color: 'error',
    })
  }
}

function isTtfbPhase(id: string) {
  return id === 'timeToFirstByte' || id === 'ttfb'
}

const nextToolLinks = [
  {
    id: 'ttfb-checker',
    label: 'TTFB Checker',
    to: '/tools/ttfb-checker',
    icon: 'i-carbon-time',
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
    id: 'page-size',
    label: 'Page Size Checker',
    to: '/tools/page-size',
    icon: 'i-carbon-meter',
  },
]

const reportMarkdown = computed(() => {
  if (result.value) {
    const lines = [
      `# LCP Analysis: ${result.value.fetchedUrl}`,
      '',
      `- Strategy: ${result.value.strategy}`,
      `- LCP: ${result.value.lcp.displayValue} (score ${Math.round(result.value.lcp.score)}/100)`,
      ...(result.value.element
        ? [`- Element: <${result.value.element.tagName}> (${result.value.element.type})`, `- Selector: ${result.value.element.selector || 'N/A'}`]
        : []),
    ]
    if (result.value.phases.length) {
      lines.push('', '## LCP Phases')
      for (const phase of result.value.phases)
        lines.push(`- ${phase.label}: ${formatMs(phase.duration)}`)
    }
    if (preloadSnippet.value)
      lines.push('', `## ${preloadSnippet.value.label}`, '```html', preloadSnippet.value.code, '```')
    return lines.join('\n')
  }
  if (preview.value) {
    return [
      `# LCP Fast Preview (riplh): ${preview.value.fetchedUrl}`,
      '',
      `- Strategy: ${preview.value.strategy}`,
      ...(preview.value.lcp.displayValue
        ? [`- Estimated LCP: ${preview.value.lcp.displayValue}`]
        : []),
      ...(preview.value.metrics.ttfb
        ? [`- TTFB: ${preview.value.metrics.ttfb.displayValue}`]
        : []),
      ...(preview.value.lcp.element
        ? [`- Candidate: <${preview.value.lcp.element.tagName}> (${preview.value.lcp.element.type})`]
        : []),
    ].join('\n')
  }
  return ''
})

const exportPayload = computed(() => result.value ?? preview.value ?? undefined)

// Calculate position on threshold bar (0-100%)
const thresholdPosition = computed(() => {
  if (!result.value)
    return 0
  const lcpMs = result.value.lcp.value
  const lcpSeconds = lcpMs / 1000

  if (lcpSeconds <= 2.5) {
    return (lcpSeconds / 2.5) * 40
  }
  else if (lcpSeconds <= 4) {
    return 40 + ((lcpSeconds - 2.5) / 1.5) * 25
  }
  else {
    const cappedSeconds = Math.min(lcpSeconds, 8)
    return 65 + ((cappedSeconds - 4) / 4) * 35
  }
})

// Generate contextual insights based on LCP results
interface LcpInsight {
  type: 'positive' | 'info' | 'warning'
  icon: string
  title: string
  description: string
  linkTo?: { path: string, query: Record<string, string> }
  linkLabel?: string
}

const insights = computed<LcpInsight[]>(() => {
  if (!result.value)
    return []

  const items: LcpInsight[] = []
  const isTextLcp = result.value.element?.type === 'text'
  const isImageLcp = result.value.element?.type === 'image'
  const lcpScore = result.value.lcp.score
  const phases = result.value.phases || []
  const framework = result.value.framework
  const opportunities = result.value.opportunities || []

  // Find the biggest bottleneck phase (handles both Lighthouse subpart IDs and short IDs)
  const renderDelay = phases.find(p => p.id === 'elementRenderDelay' || p.id === 'renderDelay')?.duration || 0
  const ttfb = phases.find(p => p.id === 'timeToFirstByte' || p.id === 'ttfb')?.duration || 0
  const loadDelay = phases.find(p => p.id === 'resourceLoadDelay' || p.id === 'loadDelay')?.duration || 0
  const loadTime = phases.find(p => p.id === 'resourceLoadDuration' || p.id === 'loadTime')?.duration || 0

  // Check for JS-related opportunities
  const hasJsOpportunity = opportunities.some(o => o.id === 'unused-javascript' || o.id === 'render-blocking-resources')

  // Text LCP insights
  if (isTextLcp) {
    if (lcpScore >= 90) {
      items.push({
        type: 'positive',
        icon: 'i-carbon-checkmark-outline',
        title: 'Text LCP is optimal',
        description: 'Text elements typically have the fastest LCP since they do not require external resources. Your page is well optimized.',
      })
    }
    else if (lcpScore >= 50) {
      items.push({
        type: 'info',
        icon: 'i-carbon-information',
        title: 'Text LCP is solid',
        description: 'Having text as your LCP element is generally ideal. Further optimization is possible but may have diminishing returns.',
      })
    }
    else {
      items.push({
        type: 'warning',
        icon: 'i-carbon-warning-alt',
        title: 'Text LCP is slow',
        description: 'Despite being text, your LCP is delayed. Check if JavaScript is blocking the initial render or if custom fonts are causing delays.',
      })
    }

    // Render delay is the main issue for text LCP
    if (renderDelay > 500) {
      items.push({
        type: 'warning',
        icon: 'i-carbon-time',
        title: `${formatMs(renderDelay)} render delay`,
        description: framework === 'nuxt'
          ? 'For Nuxt: ensure you use SSR, add @nuxt/fonts for automatic font optimization, and use font-display: optional for fastest text paint.'
          : 'This is usually caused by render-blocking JavaScript, custom fonts loading, or CSS blocking paint. Consider font-display: optional and reducing JS bundle size.',
      })
    }

    // Framework-specific tips for JS bundle issues
    if (hasJsOpportunity && lcpScore < 90) {
      if (framework === 'nuxt') {
        items.push({
          type: 'info',
          icon: 'i-logos-nuxt-icon',
          title: 'Nuxt optimization tips',
          description: 'Use @nuxt/fonts for automatic font optimization, enable experimental.payloadExtraction, and lazy load below-fold components with <LazyComponent>.',
        })
      }
      else if (framework === 'next') {
        items.push({
          type: 'info',
          icon: 'i-logos-nextjs-icon',
          title: 'Next.js optimization tips',
          description: 'Use next/font for automatic font optimization, enable App Router for streaming SSR, and use next/dynamic for lazy loading non-critical components.',
        })
      }
    }
  }

  // Image LCP insights
  if (isImageLcp) {
    const discovery = result.value.discovery
    const allDiscoveryGood = discovery?.eagerlyLoaded && discovery?.requestDiscoverable && discovery?.priorityHinted

    if (allDiscoveryGood && lcpScore >= 90) {
      items.push({
        type: 'positive',
        icon: 'i-carbon-checkmark-outline',
        title: 'Image LCP is well optimized',
        description: 'Your LCP image has proper priority hints and is loading efficiently.',
      })
    }
    else if (!discovery?.priorityHinted) {
      items.push({
        type: 'warning',
        icon: 'i-carbon-arrow-up',
        title: 'Add fetchpriority="high"',
        description: 'This tells the browser to prioritize loading the LCP image, which can significantly improve load times.',
      })
    }

    if (loadTime > 1000) {
      items.push({
        type: 'warning',
        icon: 'i-carbon-image',
        title: `Image takes ${formatMs(loadTime)} to load`,
        description: 'Consider compressing the image, using modern formats (WebP/AVIF), or serving from a CDN closer to users.',
      })
    }
  }

  // TTFB insights (applies to all)
  if (ttfb > 600) {
    items.push({
      type: 'warning',
      icon: 'i-carbon-bare-metal-server',
      title: `Slow server response (${formatMs(ttfb)})`,
      description: 'Time to First Byte is high. Consider server-side caching, a CDN, or optimizing your server response time.',
      linkTo: {
        path: '/tools/ttfb-checker',
        query: { url: result.value.url },
      },
      linkLabel: 'Inspect TTFB',
    })
  }

  // Load delay insights (applies to all)
  if (loadDelay > 500) {
    items.push({
      type: 'warning',
      icon: 'i-carbon-list',
      title: `${formatMs(loadDelay)} resource delay`,
      description: 'The LCP resource started loading late. Check for render-blocking resources or consider preloading critical assets.',
    })
  }

  return items
})
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="LCP Element"
      accent="Finder"
      description="Identify which element is your Largest Contentful Paint and get actionable fixes."
      color="emerald"
    />

    <ToolCard title="LCP Analysis">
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
            <!-- Mobile/Desktop Toggle -->
            <ToolDeviceToggle v-model="strategy" :disabled="loading" />
            <UButton
              type="submit"
              size="lg"
              :loading="loading"
              :disabled="!urlInput.trim() || loading"
              color="primary"
              class="flex-1 sm:flex-none justify-center"
            >
              <span class="sm:hidden">Find LCP</span>
              <span class="hidden sm:inline">Find LCP Element</span>
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill v-if="loading" ref="loadingContainerRef" :message="loadingMessage" color="emerald" :started-at="startedAt" expected="Fast preview in ~1s; full screenshot and audit in 10 to 30s." background />

      <!-- Error -->
      <ToolError :error="error" />

      <!-- Stage 1 Fast riplh Preview -->
      <div v-if="preview && !result" class="p-4 sm:p-6 space-y-6">
        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
              <UIcon name="i-carbon-flash" class="size-4 shrink-0" aria-hidden="true" />
              <span v-if="error">Showing fast SSR preview (riplh). Full Lighthouse audit failed, so screenshot and discovery checks are unavailable.</span>
              <span v-else>Fast SSR preview (riplh). Waiting for Lighthouse screenshot, bounding box, and discovery checklist.</span>
            </div>
            <span class="px-2 py-0.5 text-[11px] font-mono rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Stage 1 preview
            </span>
          </div>
          <p v-if="preview.needsBrowser.emptySpaShell" class="text-xs text-amber-700 dark:text-amber-400">
            Empty SPA shell detected in initial HTML. Wait for the full Chrome audit for the rendered LCP element.
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-4">
            <div
              v-if="preview.lcp.score !== null"
              class="w-14 h-14 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-xl font-bold shrink-0"
              :class="getScoreBg(preview.lcp.score)"
            >
              {{ Math.round(preview.lcp.score) }}
            </div>
            <div>
              <div class="text-2xl font-bold font-mono tabular-nums" :class="preview.lcp.score !== null ? getScoreColor(preview.lcp.score) : 'text-highlighted'">
                {{ preview.lcp.displayValue || 'Estimating...' }}
              </div>
              <div class="text-xs text-muted">
                Estimated Largest Contentful Paint
                <template v-if="preview.metrics.ttfb">
                  · TTFB {{ preview.metrics.ttfb.displayValue }}
                  <NuxtLink
                    v-if="preview.metrics.ttfb.value > 600"
                    :to="{ path: '/tools/ttfb-checker', query: { url: preview.url } }"
                    class="text-primary hover:underline ml-1"
                  >
                    Inspect TTFB
                  </NuxtLink>
                </template>
              </div>
            </div>
          </div>

          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="lcp-preview.json"
          />
        </div>

        <!-- Candidate Element -->
        <div v-if="preview.lcp.element" class="p-4 rounded-xl border border-default bg-muted/40 space-y-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 rounded">
              {{ preview.lcp.element.type }}
            </span>
            <code class="text-xs text-muted">&lt;{{ preview.lcp.element.tagName }}&gt;</code>
            <span class="text-xs text-muted">SSR LCP candidate</span>
          </div>
          <p class="text-sm font-mono text-default break-all line-clamp-3">
            {{ preview.lcp.element.snippet }}
          </p>
          <code v-if="preview.lcp.element.selector" class="block text-[11px] text-primary truncate">
            {{ preview.lcp.element.selector }}
          </code>
        </div>

        <!-- Auto-generated Preload Snippet (Preview) -->
        <div v-if="preloadSnippet" class="rounded-xl border border-emerald-500/30 bg-elevated p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-semibold text-highlighted">
              <UIcon name="i-carbon-code" class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{{ preloadSnippet.label }}</span>
            </div>
            <UButton
              type="button"
              size="xs"
              color="neutral"
              variant="soft"
              class="cursor-pointer"
              :icon="snippetCopied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              @click="handleCopyPreloadSnippet"
            >
              {{ snippetCopied ? 'Copied' : 'Copy fix' }}
            </UButton>
          </div>
          <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-emerald-400 overflow-x-auto"><code>{{ preloadSnippet.code }}</code></pre>
        </div>

        <!-- Preview Phases -->
        <div v-if="preview.lcp.phases.length" class="rounded-xl border border-default overflow-hidden">
          <div class="px-4 py-3 bg-default border-b border-default flex items-center gap-2">
            <UIcon name="i-carbon-time" class="w-4 h-4 text-primary" />
            <span class="text-sm font-semibold">Estimated Time Breakdown</span>
          </div>
          <div class="p-4 space-y-2">
            <div
              v-for="(phase, idx) in preview.lcp.phases"
              :key="phase.id"
              class="flex items-center justify-between text-xs gap-2"
            >
              <div class="flex items-center gap-2">
                <span
                  :class="[idx === 0 ? 'bg-[#CFE9DF]' : idx === 1 ? 'bg-[#A5D8C5]' : idx === 2 ? 'bg-[#79C5AB]' : 'bg-[#4CB08F]']"
                  class="w-2.5 h-2.5 rounded-full"
                />
                <span class="text-muted">{{ phase.label }}</span>
                <NuxtLink
                  v-if="isTtfbPhase(phase.id) && phase.duration > 600"
                  :to="{ path: '/tools/ttfb-checker', query: { url: preview.url } }"
                  class="text-primary hover:underline font-medium"
                >
                  Inspect TTFB
                </NuxtLink>
              </div>
              <span class="font-mono font-medium tabular-nums">{{ formatMs(phase.duration) }}</span>
            </div>
          </div>
        </div>

        <!-- CrUX Field Data (queries submitted preview URL) -->
        <ToolCruxFieldDataCard
          metric="lcp"
          :url="activeUrl"
          :form-factor="strategy === 'mobile' ? 'PHONE' : 'DESKTOP'"
        />

        <!-- Preview Opportunities -->
        <div v-if="preview.opportunities.length">
          <div class="flex items-center gap-2 mb-3">
            <UIcon name="i-carbon-idea" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span class="text-sm font-semibold">Early Opportunities</span>
          </div>
          <div class="space-y-2">
            <div
              v-for="opp in preview.opportunities"
              :key="opp.id"
              class="p-3 rounded-lg border border-default bg-muted/40"
            >
              <p class="text-sm font-medium text-highlighted">
                {{ opp.title }}
              </p>
              <p v-if="opp.displayValue" class="text-xs text-muted mt-1">
                {{ opp.displayValue }}
              </p>
            </div>
          </div>
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="lcp"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="preview.fetchedUrl"
          description="Audit LCP across every route on your site with one command."
        />
      </div>

      <!-- Results -->
      <div v-if="result" class="p-4 sm:p-6 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs font-mono text-muted truncate max-w-md">
            {{ result.fetchedUrl }}
          </div>
          <ToolActionBar
            :markdown="reportMarkdown"
            :json-data="exportPayload"
            json-filename="lcp-report.json"
          />
        </div>
        <!-- Hero: Screenshot + LCP Info side by side -->
        <div v-if="result.screenshot && result.element?.boundingRect" class="flex flex-col sm:flex-row gap-4 mb-6">
          <!-- Screenshot -->
          <div class="sm:w-1/2 flex justify-center">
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
                <!-- LCP Element Highlight Overlay - uses percentages for scaling -->
                <div
                  class="absolute border-2 border-emerald-500 bg-emerald-500/20 rounded-sm pointer-events-none"
                  :style="{
                    top: `${(result.element.boundingRect.top / result.screenshot.height) * 100}%`,
                    left: `${(result.element.boundingRect.left / result.screenshot.width) * 100}%`,
                    width: `${(result.element.boundingRect.width / result.screenshot.width) * 100}%`,
                    height: `${(result.element.boundingRect.height / result.screenshot.height) * 100}%`,
                  }"
                >
                  <span class="absolute -top-5 left-0 px-1.5 py-0.5 text-[9px] font-medium bg-emerald-600 text-white rounded whitespace-nowrap">
                    LCP
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- LCP Info Card -->
          <div class="sm:w-1/2 flex flex-col justify-center">
            <div class="p-4 rounded-xl bg-muted/60 space-y-4">
              <!-- Score + Time -->
              <div class="flex items-center gap-4">
                <div
                  class="w-14 h-14 rounded-full flex items-center justify-center text-[#07080A] font-mono tabular-nums text-xl font-bold shrink-0"
                  :class="{
                    'bg-emerald-500': result.lcp.score >= 90,
                    'bg-amber-500': result.lcp.score >= 50 && result.lcp.score < 90,
                    'bg-rose-500': result.lcp.score < 50,
                  }"
                >
                  {{ Math.round(result.lcp.score) }}
                </div>
                <div>
                  <div
                    class="text-2xl font-bold font-mono tabular-nums"
                    :class="{
                      'text-emerald-700 dark:text-emerald-400': result.lcp.score >= 90,
                      'text-amber-700 dark:text-amber-400': result.lcp.score >= 50 && result.lcp.score < 90,
                      'text-rose-700 dark:text-rose-400': result.lcp.score < 50,
                    }"
                  >
                    {{ result.lcp.displayValue }}
                  </div>
                  <div class="text-xs text-muted">
                    Largest Contentful Paint
                  </div>
                </div>
              </div>

              <!-- Element Info -->
              <div class="border-t border-default pt-3">
                <div class="flex items-center gap-2 mb-2 flex-wrap">
                  <span class="px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 rounded">
                    {{ result.element.type }}
                  </span>
                  <code class="text-xs text-muted">&lt;{{ result.element.tagName }}&gt;</code>
                  <span
                    v-if="result.framework" class="px-1.5 py-0.5 text-[10px] font-medium rounded flex items-center gap-1" :class="{
                      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300': result.framework === 'nuxt',
                      'bg-muted text-default': result.framework === 'next',
                      'bg-amber-500/15 text-amber-800 dark:text-amber-300': result.framework === 'vite',
                    }"
                  >
                    <UIcon v-if="result.framework === 'nuxt'" name="i-logos-nuxt-icon" class="w-3 h-3" />
                    <UIcon v-else-if="result.framework === 'next'" name="i-logos-nextjs-icon" class="w-3 h-3" />
                    <UIcon v-else-if="result.framework === 'vite'" name="i-logos-vitejs" class="w-3 h-3" />
                    {{ result.framework === 'nuxt' ? 'Nuxt' : result.framework === 'next' ? 'Next.js' : 'Vite' }}
                  </span>
                </div>
                <p class="text-sm text-default line-clamp-2">
                  {{ result.element.snippet }}
                </p>
                <code v-if="result.element.selector" class="block mt-2 text-[10px] text-primary truncate">
                  {{ result.element.selector }}
                </code>
              </div>

              <!-- Discovery Checklist (if image) -->
              <div v-if="result.discovery" class="border-t border-default pt-3 space-y-1.5">
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.discovery.eagerlyLoaded ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.discovery.eagerlyLoaded ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.discovery.eagerlyLoaded ? 'text-muted' : 'text-rose-700 dark:text-rose-400'">
                    {{ result.discovery.eagerlyLoaded ? 'Not lazy loaded' : 'Remove loading="lazy"' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.discovery.requestDiscoverable ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.discovery.requestDiscoverable ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.discovery.requestDiscoverable ? 'text-muted' : 'text-rose-700 dark:text-rose-400'">
                    {{ result.discovery.requestDiscoverable ? 'Discoverable in HTML' : 'Add preload' }}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <UIcon
                    :name="result.discovery.priorityHinted ? 'i-carbon-checkmark-outline' : 'i-carbon-close-outline'"
                    :class="result.discovery.priorityHinted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'"
                    class="w-4 h-4"
                  />
                  <span :class="result.discovery.priorityHinted ? 'text-muted' : 'text-amber-700 dark:text-amber-400'">
                    {{ result.discovery.priorityHinted ? 'Has fetchpriority="high"' : 'Add fetchpriority="high"' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Auto-generated Preload Snippet -->
        <div v-if="preloadSnippet" class="rounded-xl border border-emerald-500/30 bg-elevated p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm font-semibold text-highlighted">
              <UIcon name="i-carbon-code" class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{{ preloadSnippet.label }}</span>
            </div>
            <UButton
              type="button"
              size="xs"
              color="neutral"
              variant="soft"
              class="cursor-pointer"
              :icon="snippetCopied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              @click="handleCopyPreloadSnippet"
            >
              {{ snippetCopied ? 'Copied' : 'Copy fix' }}
            </UButton>
          </div>
          <pre class="p-3 rounded-lg bg-[#111316] dark:bg-[#07080A] border border-default font-mono text-xs text-emerald-400 overflow-x-auto"><code>{{ preloadSnippet.code }}</code></pre>
        </div>

        <!-- Insights Section -->
        <div v-if="insights.length">
          <div class="flex items-center gap-2 mb-3">
            <UIcon name="i-carbon-idea" class="w-4 h-4 text-primary" />
            <span class="text-sm font-semibold">Insights</span>
          </div>
          <div class="space-y-2">
            <div
              v-for="(insight, idx) in insights"
              :key="idx"
              class="p-3 rounded-lg border"
              :class="{
                'bg-emerald-500/8 border-emerald-500/30': insight.type === 'positive',
                'bg-sky-500/8 border-sky-500/30': insight.type === 'info',
                'bg-amber-500/8 border-amber-500/30': insight.type === 'warning',
              }"
            >
              <div class="flex items-start gap-3">
                <UIcon
                  :name="insight.icon"
                  class="w-5 h-5 shrink-0 mt-0.5"
                  :class="{
                    'text-emerald-600 dark:text-emerald-400': insight.type === 'positive',
                    'text-sky-600 dark:text-sky-400': insight.type === 'info',
                    'text-amber-600 dark:text-amber-400': insight.type === 'warning',
                  }"
                />
                <div class="min-w-0 flex-1">
                  <p
                    class="text-sm font-medium"
                    :class="{
                      'text-emerald-800 dark:text-emerald-300': insight.type === 'positive',
                      'text-sky-800 dark:text-sky-300': insight.type === 'info',
                      'text-amber-800 dark:text-amber-300': insight.type === 'warning',
                    }"
                  >
                    {{ insight.title }}
                  </p>
                  <p class="text-xs text-muted mt-0.5">
                    {{ insight.description }}
                  </p>
                  <NuxtLink
                    v-if="insight.linkTo && insight.linkLabel"
                    :to="insight.linkTo"
                    class="inline-flex items-center gap-1 mt-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    {{ insight.linkLabel }}
                    <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
                  </NuxtLink>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- CrUX Field Data -->
        <div>
          <ToolCruxFieldDataCard
            metric="lcp"
            :url="activeUrl"
            :form-factor="strategy === 'mobile' ? 'PHONE' : 'DESKTOP'"
            :lab-value="result.lcp.value"
            :lab-display-value="result.lcp.displayValue"
          />
        </div>

        <div class="grid lg:grid-cols-2 gap-6">
          <!-- Left: Timing & Threshold -->
          <div class="space-y-5">
            <!-- Threshold Bar -->
            <div class="p-4 rounded-xl bg-muted/60">
              <div class="flex items-center gap-2 mb-3">
                <UIcon name="i-carbon-chart-bar" class="w-4 h-4 text-primary" />
                <span class="text-sm font-semibold">LCP Threshold</span>
              </div>
              <div class="relative">
                <div class="flex h-3 rounded-full overflow-hidden shadow-inner">
                  <div class="flex-[2.5] bg-emerald-500" />
                  <div class="flex-[1.5] bg-amber-500" />
                  <div class="flex-[2] bg-rose-500" />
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
                        'bg-emerald-500': result.lcp.score >= 90,
                        'bg-amber-500': result.lcp.score >= 50 && result.lcp.score < 90,
                        'bg-rose-500': result.lcp.score < 50,
                      }"
                    />
                    <div class="w-0.5 h-2 bg-accented" />
                    <span class="text-[10px] font-mono font-bold tabular-nums mt-0.5">{{ result.lcp.displayValue }}</span>
                  </div>
                </div>
              </div>
              <div class="flex justify-between mt-6 text-[10px] font-mono text-muted">
                <span>0s</span>
                <span class="text-emerald-700 dark:text-emerald-400 font-medium">≤2.5s Good</span>
                <span class="text-amber-700 dark:text-amber-400">4.0s</span>
                <span class="text-rose-700 dark:text-rose-400">Poor</span>
              </div>
            </div>

            <!-- LCP Timing Breakdown -->
            <div v-if="result.phases?.length" class="rounded-xl border border-default overflow-hidden">
              <div class="px-4 py-3 bg-default border-b border-default">
                <div class="flex items-center gap-2">
                  <UIcon name="i-carbon-time" class="w-4 h-4 text-primary" />
                  <span class="text-sm font-semibold">Time Breakdown</span>
                </div>
              </div>
              <div class="p-4">
                <!-- Stacked bar visualization -->
                <div class="flex h-6 rounded-lg overflow-hidden mb-3">
                  <div
                    v-for="(phase, idx) in result.phases"
                    :key="phase.id"
                    :style="{ width: `${result.lcp.value > 0 ? (phase.duration / result.lcp.value) * 100 : 0}%` }"
                    :class="[
                      idx === 0 ? 'bg-[#CFE9DF]' : idx === 1 ? 'bg-[#A5D8C5]' : idx === 2 ? 'bg-[#79C5AB]' : 'bg-[#4CB08F]',
                    ]"
                    class="min-w-[2px]"
                  />
                </div>
                <!-- Legend -->
                <div class="space-y-1.5">
                  <div
                    v-for="(phase, idx) in result.phases"
                    :key="phase.id"
                    class="flex items-center justify-between text-xs gap-2"
                  >
                    <div class="flex items-center gap-2">
                      <span
                        :class="[
                          idx === 0 ? 'bg-[#CFE9DF]' : idx === 1 ? 'bg-[#A5D8C5]' : idx === 2 ? 'bg-[#79C5AB]' : 'bg-[#4CB08F]',
                        ]"
                        class="w-2.5 h-2.5 rounded-full"
                      />
                      <span class="text-muted">{{ phase.label }}</span>
                      <NuxtLink
                        v-if="isTtfbPhase(phase.id) && phase.duration > 600"
                        :to="{ path: '/tools/ttfb-checker', query: { url: result.url } }"
                        class="text-primary hover:underline font-medium"
                      >
                        Check TTFB
                      </NuxtLink>
                    </div>
                    <span class="font-mono font-medium tabular-nums">{{ formatMs(phase.duration) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Opportunities -->
          <div>
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-carbon-idea" class="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span class="text-sm font-semibold">Opportunities</span>
            </div>

            <div v-if="result.opportunities.length === 0" class="text-center py-8 rounded-xl border border-default bg-muted/40">
              <UIcon name="i-carbon-checkmark-outline" class="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
              <p class="text-sm text-muted">
                No major opportunities found.
              </p>
              <p class="text-xs text-muted mt-1">
                Your LCP is well optimized!
              </p>
            </div>

            <div v-else class="space-y-2">
              <div
                v-for="(opp, idx) in result.opportunities"
                :key="opp.id"
                v-motion="{}"
                :initial="{ opacity: 0, x: -10 }"
                :animate="{ opacity: 1, x: 0 }"
                :transition="{ duration: 0.2, delay: idx * 0.05 }"
                class="p-3 rounded-lg border border-default hover:border-amber-500/40 transition-colors"
              >
                <div class="flex items-start gap-3">
                  <div
                    v-if="opp.savings?.ms"
                    class="shrink-0 px-2 py-1 rounded-md bg-amber-500/12 border border-amber-500/30"
                  >
                    <span class="text-sm font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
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
        </div>

        <ToolNextLinks
          :url="activeUrl"
          :strategy="strategy"
          current-tool-id="lcp"
          :links="nextToolLinks"
        />

        <ToolCliCommand
          :site="result.fetchedUrl"
          description="Check LCP across every route on your site locally or in CI."
        />
      </div>

      <!-- Feedback -->
      <div v-if="result || preview || error" class="px-4 sm:px-6 pb-6">
        <ToolFeedback
          tool-id="lcp"
          :ready="Boolean(result || preview)"
          :has-error="Boolean(error)"
          :context="{ url: activeUrl, strategy }"
        />
      </div>
      <ToolEmptyState v-if="!result && !preview && !loading && !error" icon="i-carbon-image" message="Enter a URL to find the LCP element" />
    </ToolCard>

    <!-- Educational Content -->
    <section v-if="!result && !preview" class="px-3 sm:px-6 lg:px-8">
      <div class="max-w-7xl mx-auto">
        <!-- LCP Phases Breakdown - Interactive Waterfall -->
        <div class="mb-12 relative overflow-hidden rounded-xl border border-default">
          <div class="p-5 sm:p-6">
            <!-- Header -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 class="text-lg sm:text-xl font-bold text-highlighted flex items-center gap-2">
                  <UIcon name="i-carbon-analytics" class="w-5 h-5 text-muted" aria-hidden="true" />
                  LCP Phases Breakdown
                </h2>
                <p class="text-sm text-muted mt-1">
                  Illustrative timeline showing how time splits across loading your largest element.
                </p>
              </div>

              <!-- Image/Text Toggle -->
              <div class="inline-flex p-1 rounded-lg bg-muted border border-default">
                <button
                  type="button"
                  class="flex items-center gap-2 min-h-11 sm:min-h-9 px-3 rounded-md text-sm font-medium transition-colors duration-200 cursor-pointer"
                  :class="lcpPhaseMode === 'image' ? 'bg-(--ui-segmented-active-bg) text-highlighted shadow-xs' : 'text-muted hover:text-highlighted'"
                  @click="lcpPhaseMode = 'image'"
                >
                  <UIcon name="i-carbon-image" class="w-4 h-4" />
                  <span>Image</span>
                </button>
                <button
                  type="button"
                  class="flex items-center gap-2 min-h-11 sm:min-h-9 px-3 rounded-md text-sm font-medium transition-colors duration-200 cursor-pointer"
                  :class="lcpPhaseMode === 'text' ? 'bg-(--ui-segmented-active-bg) text-highlighted shadow-xs' : 'text-muted hover:text-highlighted'"
                  @click="lcpPhaseMode = 'text'"
                >
                  <UIcon name="i-carbon-text-align-left" class="w-4 h-4" />
                  <span>Text</span>
                </button>
              </div>
            </div>

            <!-- Waterfall Timeline + Wireframe Visualization -->
            <div class="mb-6">
              <!-- Timeline header with play button -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <div class="flex items-center gap-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-2 min-h-11 sm:min-h-9 px-3.5 rounded-full text-sm font-medium transition-colors duration-200 cursor-pointer"
                    :class="isAnimating
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-not-allowed'
                      : 'bg-emerald-700 hover:bg-emerald-600 text-white'"
                    :disabled="isAnimating"
                    @click="playAnimation"
                  >
                    <UIcon :name="isAnimating ? 'i-carbon-renew' : 'i-carbon-play-filled-alt'" :class="isAnimating ? 'animate-spin motion-reduce:animate-none' : ''" class="w-4 h-4" />
                    <span>{{ isAnimating ? 'Playing...' : 'Play simulation' }}</span>
                  </button>
                  <span class="text-xs text-muted">Slowed 4× for clarity</span>
                </div>
                <span class="text-xs font-mono text-muted tabular-nums">Total: {{ totalDuration }}ms</span>
              </div>

              <!-- Two column: Timeline + Wireframe -->
              <div class="grid lg:grid-cols-[1fr_200px] gap-4">
                <!-- Left: Stacked waterfall bars -->
                <div class="relative h-14 sm:h-16 lg:h-auto lg:min-h-[180px] rounded-xl bg-muted/70 border border-default overflow-hidden">
                  <!-- Timeline labels -->
                  <div class="absolute inset-x-0 top-0 flex justify-between px-3 pt-1">
                    <span class="text-xs font-mono text-muted">0ms</span>
                    <span class="text-xs font-mono text-muted">LCP</span>
                  </div>

                  <!-- Phase bars - horizontal on mobile, vertical on desktop -->
                  <div class="absolute inset-x-3 bottom-2 top-6 flex lg:flex-col items-stretch gap-1">
                    <div
                      v-for="(phase, idx) in lcpPhases"
                      :key="phase.id"
                      class="relative rounded cursor-pointer transition-all duration-200 motion-reduce:transition-none flex items-center justify-center group"
                      :class="[
                        phaseHovered && phaseHovered !== phase.id ? 'opacity-40' : 'opacity-100',
                      ]"
                      :style="{
                        width: isAnimating && animationProgress[idx] !== undefined
                          ? `${phase.percentage * animationProgress[idx]}%`
                          : `${phase.percentage}%`,
                        height: '100%',
                        backgroundColor: phase.color,
                      }"
                      @mouseenter="phaseHovered = phase.id"
                      @mouseleave="phaseHovered = null"
                    >
                      <!-- Phase label inside bar -->
                      <span
                        v-if="phase.percentage >= 15 && (!isAnimating || (animationProgress[idx] !== undefined && animationProgress[idx] > 0.5))"
                        class="text-xs font-semibold text-[#07080A] whitespace-nowrap"
                      >
                        {{ phase.shortLabel }}
                      </span>

                      <!-- Duration tooltip on hover -->
                      <div class="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-inverted text-xs font-mono text-inverted opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                        {{ phase.duration }}ms
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Right: Wireframe Preview -->
                <div class="hidden lg:block">
                  <div class="relative h-[180px] rounded-lg border border-default bg-default overflow-hidden">
                    <!-- Machined viewport header -->
                    <div class="h-6 bg-elevated border-b border-default flex items-center px-2 gap-1.5">
                      <UIcon name="i-carbon-globe" class="size-3 text-muted shrink-0" aria-hidden="true" />
                      <span class="text-[10px] font-mono text-muted truncate">example.com</span>
                    </div>

                    <!-- Page content -->
                    <div class="p-2 space-y-2">
                      <!-- Header skeleton -->
                      <div
                        class="h-3 rounded transition-all duration-500 motion-reduce:transition-none"
                        :class="{
                          'bg-muted': currentAnimationPhase === null || currentAnimationPhase === 'ttfb',
                          'bg-accented': currentAnimationPhase && currentAnimationPhase !== 'ttfb' && currentAnimationPhase !== 'complete',
                          'bg-inverted': currentAnimationPhase === 'complete',
                        }"
                        :style="{ width: currentAnimationPhase === null || currentAnimationPhase === 'ttfb' ? '0%' : '60%' }"
                      />

                      <!-- Hero image placeholder (LCP element) -->
                      <div
                        class="h-16 rounded transition-all duration-500 motion-reduce:transition-none relative overflow-hidden"
                        :class="{
                          'bg-muted': currentAnimationPhase === null || currentAnimationPhase === 'ttfb',
                          'bg-accented': currentAnimationPhase === 'loadDelay',
                          'bg-gradient-to-r from-muted via-accented to-muted': currentAnimationPhase === 'loadDuration',
                          'bg-emerald-500/15': currentAnimationPhase === 'renderDelay',
                          'bg-emerald-500/20 border border-emerald-500/40': currentAnimationPhase === 'complete',
                        }"
                      >
                        <!-- Loading shimmer during loadDuration -->
                        <div
                          v-if="currentAnimationPhase === 'loadDuration'"
                          class="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer"
                        />
                        <!-- Rendered image when complete -->
                        <div
                          v-if="currentAnimationPhase === 'complete'"
                          class="absolute inset-0 flex items-center justify-center"
                        >
                          <UIcon name="i-carbon-image" class="w-7 h-7 text-emerald-700 dark:text-emerald-400" />
                        </div>
                        <!-- Phase indicator -->
                        <div
                          v-if="currentAnimationPhase && currentAnimationPhase !== 'complete'"
                          class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-highlighted"
                        >
                          {{ currentAnimationPhase === 'ttfb' ? 'Waiting...' : currentAnimationPhase === 'loadDelay' ? 'Discovering...' : currentAnimationPhase === 'loadDuration' ? 'Loading...' : 'Rendering...' }}
                        </div>
                      </div>

                      <!-- Text lines - skeleton to rendered -->
                      <div class="space-y-1.5">
                        <div
                          class="h-2 rounded transition-all duration-500 motion-reduce:transition-none"
                          :class="{
                            'bg-muted': currentAnimationPhase === null || currentAnimationPhase === 'ttfb',
                            'bg-accented': currentAnimationPhase && currentAnimationPhase !== 'ttfb' && currentAnimationPhase !== 'complete',
                            'bg-inverted/80': currentAnimationPhase === 'complete',
                          }"
                          :style="{ width: currentAnimationPhase === null || currentAnimationPhase === 'ttfb' ? '0%' : '100%' }"
                        />
                        <div
                          class="h-2 rounded transition-all duration-500 motion-reduce:transition-none"
                          :class="{
                            'bg-muted': currentAnimationPhase === null || currentAnimationPhase === 'ttfb',
                            'bg-accented': currentAnimationPhase && currentAnimationPhase !== 'ttfb' && currentAnimationPhase !== 'complete',
                            'bg-inverted/60': currentAnimationPhase === 'complete',
                          }"
                          :style="{ width: currentAnimationPhase === null || currentAnimationPhase === 'ttfb' ? '0%' : '80%' }"
                        />
                        <div
                          class="h-2 rounded transition-all duration-500 motion-reduce:transition-none"
                          :class="{
                            'bg-muted': currentAnimationPhase === null || currentAnimationPhase === 'ttfb',
                            'bg-accented': currentAnimationPhase && currentAnimationPhase !== 'ttfb' && currentAnimationPhase !== 'complete',
                            'bg-inverted/40': currentAnimationPhase === 'complete',
                          }"
                          :style="{ width: currentAnimationPhase === null || currentAnimationPhase === 'ttfb' ? '0%' : '90%' }"
                        />
                      </div>
                    </div>

                    <!-- Current phase label -->
                    <div class="absolute bottom-0 inset-x-0 bg-muted px-2 py-1">
                      <p class="text-[10px] text-center font-mono font-medium text-muted truncate">
                        {{ currentAnimationPhase === null ? 'Click Play to start'
                          : currentAnimationPhase === 'ttfb' ? 'Waiting for server...'
                            : currentAnimationPhase === 'loadDelay' ? 'Discovering LCP element...'
                              : currentAnimationPhase === 'loadDuration' ? 'Downloading image...'
                                : currentAnimationPhase === 'renderDelay' ? 'Painting frame...'
                                  : 'LCP complete' }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Legend -->
              <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-3">
                <div
                  v-for="phase in lcpPhases"
                  :key="phase.id"
                  class="flex items-center gap-1.5 cursor-pointer transition-opacity"
                  :class="phaseHovered && phaseHovered !== phase.id ? 'opacity-40' : 'opacity-100'"
                  @mouseenter="phaseHovered = phase.id"
                  @mouseleave="phaseHovered = null"
                >
                  <span
                    class="w-3 h-3 rounded"
                    :style="{ backgroundColor: phase.color }"
                  />
                  <span class="text-xs text-muted">{{ phase.shortLabel }}</span>
                  <span class="text-xs font-mono text-muted tabular-nums">{{ phase.duration }}ms</span>
                </div>
              </div>
            </div>

            <!-- Phase Cards Grid -->
            <div class="grid sm:grid-cols-2 gap-3">
              <div
                v-for="phase in lcpPhases"
                :key="phase.id"
                class="group relative rounded-xl border transition-colors duration-200 bg-default border-default"
                :class="phaseHovered === phase.id ? 'border-emerald-500' : ''"
                @mouseenter="phaseHovered = phase.id"
                @mouseleave="phaseHovered = null"
              >
                <div class="p-4">
                  <!-- Phase header -->
                  <div class="flex items-start justify-between mb-3">
                    <div class="flex items-center gap-2.5">
                      <span
                        class="w-2.5 h-2.5 rounded-full shrink-0"
                        :style="{ backgroundColor: phase.color }"
                      />
                      <div>
                        <h3 class="text-sm font-semibold text-highlighted">
                          {{ phase.label }}
                        </h3>
                        <p class="text-xs text-muted">
                          Phase {{ lcpPhases.indexOf(phase) + 1 }} of {{ lcpPhases.length }}
                        </p>
                      </div>
                    </div>
                    <div class="text-right">
                      <span class="text-lg font-bold font-mono tabular-nums text-primary">{{ phase.duration }}ms</span>
                      <p class="text-xs font-mono text-muted">
                        {{ phase.percentage }}%
                      </p>
                    </div>
                  </div>

                  <!-- Description -->
                  <p class="text-xs text-muted mb-3 leading-relaxed">
                    {{ phase.description }}
                  </p>

                  <!-- Optimization tips -->
                  <div class="space-y-1.5">
                    <p class="text-xs font-medium text-muted">
                      How to optimize
                    </p>
                    <ul class="space-y-1">
                      <li
                        v-for="(tip, tipIdx) in phase.tips.slice(0, 2)"
                        :key="tipIdx"
                        class="flex items-start gap-1.5 text-xs text-muted"
                      >
                        <UIcon name="i-carbon-checkmark-outline" class="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
                        <span>{{ tip }}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <!-- Text LCP note -->
            <Transition
              enter-active-class="transition-all duration-300"
              enter-from-class="opacity-0 translate-y-2"
              enter-to-class="opacity-100 translate-y-0"
              leave-active-class="transition-all duration-200"
              leave-from-class="opacity-100 translate-y-0"
              leave-to-class="opacity-0 translate-y-2"
            >
              <div
                v-if="lcpPhaseMode === 'text'"
                class="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25"
              >
                <div class="flex items-start gap-3">
                  <UIcon name="i-carbon-information" class="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p class="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                      Text LCP has fewer phases
                    </p>
                    <p class="text-xs text-muted mt-1">
                      When your LCP is text, there's no image to load. <strong class="text-highlighted">Render Delay</strong> becomes the main bottleneck, usually from JavaScript blocking the main thread or web fonts loading.
                    </p>
                  </div>
                </div>
              </div>
            </Transition>

            <!-- Source attribution -->
            <p class="text-xs text-muted text-center mt-6">
              Based on <a href="https://www.debugbear.com/docs/lcp-by-phase" target="_blank" class="text-primary hover:underline">DebugBear</a> and <a href="https://web.dev/articles/optimize-lcp" target="_blank" class="text-primary hover:underline">web.dev</a>
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-7xl mx-auto">
        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- CTA Section -->
        <div class="relative rounded-2xl bg-elevated border border-default p-6 sm:p-8 overflow-hidden mt-12">
          <div class="relative flex flex-col items-center text-center sm:text-left sm:flex-row sm:justify-between gap-4">
            <div>
              <h3 class="text-base sm:text-lg font-bold text-highlighted mb-1">
                Check LCP Across Your Entire Site
              </h3>
              <p class="text-xs sm:text-sm text-muted max-w-md">
                Your homepage might be fast, but what about product pages, blog posts, and landing pages?
              </p>
            </div>
            <div class="flex flex-wrap gap-2 justify-center sm:justify-end">
              <UButton to="/v1/guide/getting-started/installation" color="neutral" size="sm">
                Try v1 beta
              </UButton>
              <UButton to="/learn-lighthouse/lcp" variant="outline" color="neutral" size="sm">
                LCP Deep Dive
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </section>

    <ToolFloatingLoader :show="loading && showFloatingLoader" :message="loadingMessage" :started-at="startedAt" color="emerald" />
  </div>
</template>

<style scoped>
@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

.animate-shimmer {
  animation: shimmer 1s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .animate-shimmer {
    animation: none;
  }
}
</style>
