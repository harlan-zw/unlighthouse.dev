<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-tool-box',
    ariaLabel: 'Tools',
  },
})

useSeoMeta({
  title: 'Free Lighthouse & Core Web Vitals Tools',
  description: 'Free Core Web Vitals checker, Lighthouse Performance Score Calculator, CLS debugger, LCP finder, HAR viewer, and more. No signup required.',
})

defineOgImage('NuxtSeoSatori', {
  title: 'Performance Tools',
  description: 'Core Web Vitals checkers, Lighthouse Performance Score Calculator, and payload analyzers.',
  theme: '#10B981',
})

const byId = Object.fromEntries(toolCatalog.map(tool => [tool.id, tool]))

const carbonIconById: Record<string, string> = {
  'lcp': 'i-carbon-image',
  'cls': 'i-carbon-maximize',
  'inp': 'i-carbon-cursor-1',
  'cwv-check': 'i-carbon-checkmark-outline',
  'bulk-core-web-vitals': 'i-carbon-grid',
  'cwv-history': 'i-carbon-chart-line',
  'cwv-compare': 'i-carbon-compare',
  'ttfb-checker': 'i-carbon-time',
  'pagespeed-insights': 'i-carbon-chart-bar',
  'bulk-pagespeed': 'i-carbon-grid',
  'redirect-checker': 'i-carbon-direction-fork',
  'http-status-checker': 'i-carbon-http',
  'http3-checker': 'i-carbon-network-4',
  'basic-auth-generator': 'i-carbon-password',
  'lighthouse-score-calculator': 'i-carbon-calculator',
  'lighthouse-report-viewer': 'i-carbon-report',
  'har-viewer': 'i-carbon-network-3',
  'page-size': 'i-carbon-meter',
  'json-size': 'i-carbon-json',
}

const scopeTagById: Record<string, string> = {
  'lcp': 'Lab',
  'cls': 'Lab',
  'inp': 'Lab · Field',
  'cwv-check': 'CrUX · Lab',
  'bulk-core-web-vitals': 'CrUX · up to 10',
  'cwv-history': 'CrUX · 25wk',
  'cwv-compare': 'CrUX · 2-4 sites',
  'ttfb-checker': 'Lab',
  'pagespeed-insights': 'Lab · Field',
  'bulk-pagespeed': 'Lab · up to 10',
  'redirect-checker': 'HTTP · up to 10 hops',
  'http-status-checker': 'HTTP · up to 10',
  'http3-checker': 'HTTP · Alt-Svc',
  'basic-auth-generator': 'Client-side',
  'lighthouse-score-calculator': 'Client-side',
  'lighthouse-report-viewer': 'Client-side',
  'har-viewer': 'Client-side',
  'page-size': 'Lab',
  'json-size': 'Client-side',
}

const titleOverrideById: Record<string, string> = {
  'cwv-check': 'Core Web Vitals Checker',
  'cwv-history': 'Core Web Vitals History',
  'cwv-compare': 'Core Web Vitals Compare',
  'lighthouse-score-calculator': 'Lighthouse Performance Score Calculator',
  'pagespeed-insights': 'PageSpeed Insights Performance',
}

const toolGroups = [
  {
    title: 'Core Web Vitals',
    ids: ['lcp', 'cls', 'inp', 'cwv-check'] as const,
  },
  {
    title: 'Field and origin analysis',
    ids: [
      'bulk-core-web-vitals',
      'cwv-history',
      'cwv-compare',
      'ttfb-checker',
      'pagespeed-insights',
      'bulk-pagespeed',
    ] as const,
  },
  {
    title: 'HTTP and staging',
    ids: [
      'redirect-checker',
      'http-status-checker',
      'http3-checker',
      'basic-auth-generator',
    ] as const,
  },
  {
    title: 'Lighthouse reports and payloads',
    ids: [
      'lighthouse-score-calculator',
      'lighthouse-report-viewer',
      'har-viewer',
      'page-size',
      'json-size',
    ] as const,
  },
].map(group => ({
  title: group.title,
  tools: group.ids
    .map(id => byId[id])
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map(tool => ({
      ...tool,
      displayTitle: titleOverrideById[tool.id] || tool.title,
      carbonIcon: carbonIconById[tool.id] || 'i-carbon-tool-box',
      scope: scopeTagById[tool.id] || '',
    })),
}))
</script>

<template>
  <div class="min-h-screen">
    <!-- Header -->
    <section class="pt-12 pb-8 lg:pt-16 lg:pb-12 px-4 sm:px-6 lg:px-8">
      <div class="max-w-5xl mx-auto">
        <div class="flex flex-wrap items-baseline justify-between gap-4">
          <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.08] text-highlighted">
            Performance Tools
          </h1>
          <span class="font-mono text-xs text-muted tabular-nums">
            {{ toolCatalog.length }} tools · no signup
          </span>
        </div>
        <p class="mt-3 text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
          Inspect Chrome UX Report (CrUX) field data, run Lighthouse lab diagnostics, and analyze HAR or JSON payloads in your browser.
        </p>
      </div>
    </section>

    <!-- Ruled Hairline Instrument Directory -->
    <section class="px-4 sm:px-6 lg:px-8 pb-20">
      <div class="max-w-5xl mx-auto space-y-12">
        <div v-for="group in toolGroups" :key="group.title">
          <div class="flex items-baseline justify-between gap-4 mb-4">
            <h2 class="text-lg sm:text-xl font-bold tracking-tight text-highlighted">
              {{ group.title }}
            </h2>
            <span class="font-mono text-xs text-muted tabular-nums">
              {{ group.tools.length }}
            </span>
          </div>

          <ul class="grid grid-cols-1 md:grid-cols-2 border-y border-default divide-y md:divide-y-0 divide-default">
            <li
              v-for="(tool, idx) in group.tools"
              :key="tool.to"
              class="border-default"
              :class="[
                idx >= 2 ? 'md:border-t' : '',
                idx % 2 === 1 ? 'md:border-l' : '',
              ]"
            >
              <NuxtLink
                :to="tool.to"
                class="group flex items-start justify-between gap-4 p-5 min-h-11 hover:bg-elevated/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <div class="flex items-start gap-3.5 min-w-0">
                  <UIcon
                    :name="tool.carbonIcon"
                    class="size-5 shrink-0 text-muted group-hover:text-highlighted mt-0.5 transition-colors"
                    aria-hidden="true"
                  />
                  <div class="min-w-0">
                    <span class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                      {{ tool.displayTitle }}
                    </span>
                    <p class="mt-1 text-sm text-muted leading-relaxed">
                      {{ tool.description }}
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-2.5 shrink-0 mt-0.5">
                  <span v-if="tool.scope" class="font-mono text-xs text-muted whitespace-nowrap">
                    {{ tool.scope }}
                  </span>
                  <UIcon
                    name="i-carbon-arrow-right"
                    class="size-4 shrink-0 text-muted group-hover:text-highlighted group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
