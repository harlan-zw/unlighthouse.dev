<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const { data: terms } = await useAsyncData('glossary-terms', () =>
  queryCollection('glossary')
    .order('title', 'ASC')
    .all())

useSeoMeta({
  title: 'Web Performance Glossary',
  description: 'Definitions and explanations of Core Web Vitals, Performance metrics, and Lighthouse terminology.',
})

defineOgImage('DocsSatori', {
  title: 'Web Performance Glossary',
  description: 'Core Web Vitals and Lighthouse Performance metrics',
  headline: 'Glossary',
})

const slugOrder = [
  'lcp',
  'cls',
  'inp',
  'fcp',
  'tbt',
  'speed-index',
  'ttfb',
  'tti',
] as const

// CLS is defined in its guide. The old glossary Page redirects there.
const guideTerm = {
  path: '/learn-lighthouse/cls',
  title: 'What is cumulative layout shift (CLS)?',
  description: 'CLS measures visual stability. Learn what it is, thresholds, and how to prevent layout shifts.',
  navigation: { title: 'CLS' },
}

const metaBySlug: Record<string, { code: string, scope: string }> = {
  'lcp': { code: 'LCP', scope: 'Core Web Vital · Field + Lab' },
  'cls': { code: 'CLS', scope: 'Core Web Vital · Field + Lab' },
  'inp': { code: 'INP', scope: 'Core Web Vital · Field' },
  'fcp': { code: 'FCP', scope: 'Performance metric · Lab' },
  'tbt': { code: 'TBT', scope: 'Performance metric · Lab' },
  'speed-index': { code: 'SI', scope: 'Performance metric · Lab' },
  'ttfb': { code: 'TTFB', scope: 'Diagnostic · Server' },
  'tti': { code: 'TTI', scope: 'Deprecated' },
}

const orderedTerms = computed(() => {
  const list = terms.value || []
  return [guideTerm, ...list]
    .sort((a, b) => {
      const sa = a.path?.split('/').pop() || ''
      const sb = b.path?.split('/').pop() || ''
      const ia = slugOrder.indexOf(sa as any)
      const ib = slugOrder.indexOf(sb as any)
      return (ia === -1
        ? 99
        : ia) - (ib === -1
        ? 99
        : ib)
    })
    .map((term) => {
      const slug = term.path?.split('/').pop() || ''
      const meta = metaBySlug[slug]
      const title = (term.navigation && typeof term.navigation === 'object' && 'title' in term.navigation)
        ? String(term.navigation.title)
        : term.title
      return {
        ...term,
        slug,
        displayTitle: title,
        code: meta?.code || slug.toUpperCase(),
        scope: meta?.scope || 'Metric',
      }
    })
})

const scanCmd = 'npx unlighthouse@beta --site https://example.com'
const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer)
    clearTimeout(copyTimer)
})

async function copyCommand() {
  if (copyTimer)
    clearTimeout(copyTimer)
  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(scanCmd)
    copyStatus.value = 'copied'
  }
  catch {
    copyStatus.value = 'failed'
  }
  copyTimer = setTimeout(() => {
    copyStatus.value = 'idle'
  }, 2000)
}
</script>

<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
    <header class="mb-10">
      <div class="flex flex-wrap items-baseline justify-between gap-4">
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-highlighted">
          Web Performance Glossary
        </h1>
        <span class="font-mono text-xs text-muted tabular-nums">
          {{ orderedTerms.length }} metrics
        </span>
      </div>
      <p class="mt-3 text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
        Definitions for Core Web Vitals, Lighthouse Performance score metrics, and server timing diagnostics.
      </p>
    </header>

    <!-- Unified Ruled Optical Lexicon -->
    <section aria-label="Glossary terms" class="mb-14">
      <ul class="border-y border-default divide-y divide-default">
        <li v-for="term in orderedTerms" :key="term.path">
          <NuxtLink
            :to="term.path"
            class="group grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-5 px-4 sm:px-5 min-h-11 hover:bg-elevated/70 transition-colors items-baseline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <div class="sm:col-span-4 flex flex-wrap sm:flex-col items-baseline sm:items-start gap-2 sm:gap-1">
              <span class="font-mono text-base font-bold text-highlighted group-hover:text-primary transition-colors">
                {{ term.displayTitle }}
              </span>
              <span class="font-mono text-xs text-muted">
                {{ term.scope }}
              </span>
            </div>

            <p class="sm:col-span-7 text-sm sm:text-base text-muted leading-relaxed">
              {{ term.description }}
            </p>

            <div class="hidden sm:flex sm:col-span-1 justify-end">
              <UIcon
                name="i-carbon-arrow-right"
                class="size-4 text-muted group-hover:text-highlighted group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- Real Copyable Warm Obsidian Command Bar -->
    <section class="rounded-2xl bg-[#0D1016] text-[#F2EFE8] border border-white/12 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div class="space-y-1.5 max-w-lg">
        <h2 class="text-xl font-bold text-[#F2EFE8]">
          Measure these metrics across every route
        </h2>
        <p class="text-sm text-[#A3A8B2] leading-relaxed">
          Run Unlighthouse locally to inspect every page in one dashboard.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-3 min-h-11 max-w-full px-4 py-2 rounded-full bg-[#07080A] text-[#F2EFE8] border border-white/15 font-mono text-xs sm:text-sm cursor-pointer hover:border-white/30 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400"
          @click="copyCommand"
        >
          <span class="sr-only">Copy command: </span>
          <span class="text-[#34D399] select-none" aria-hidden="true">$</span>
          <span class="truncate">{{ scanCmd }}</span>
          <span class="shrink-0 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold">
            {{ copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Failed' : 'Copy' }}
          </span>
        </button>

        <NuxtLink
          to="/v1/guide/getting-started/installation"
          class="inline-flex items-center justify-center gap-1.5 min-h-11 px-5 py-2 rounded-full bg-[#F2EFE8] text-[#111316] text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          <span>Try v1 beta</span>
          <UIcon name="i-carbon-arrow-right" class="size-3.5" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
