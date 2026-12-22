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
  'lcp': 'Lab · Field',
  'cls': 'Lab · Field',
  'inp': 'Lab · Field',
  'cwv-check': 'CrUX · Lab',
  'bulk-core-web-vitals': 'CrUX · up to 10',
  'cwv-history': 'CrUX · 25wk',
  'cwv-compare': 'CrUX · 2-4 sites',
  'ttfb-checker': 'CrUX · HTTP',
  'pagespeed-insights': 'Lab',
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
      carbonIcon: carbonIconById[tool.id] || 'i-carbon-tool-box',
      scope: scopeTagById[tool.id] || '',
    })),
}))

const filter = ref('')
const filterTerms = computed(() => filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean))
const visibleGroups = computed(() => toolGroups
  .map(group => ({
    ...group,
    tools: group.tools.filter((tool) => {
      const haystack = `${tool.title} ${tool.description} ${tool.scope} ${group.title}`.toLowerCase()
      return filterTerms.value.every(term => haystack.includes(term))
    }),
  }))
  .filter(group => group.tools.length))
const visibleCount = computed(() => visibleGroups.value.reduce((total, group) => total + group.tools.length, 0))
</script>

<template>
  <div class="min-h-screen">
    <!-- Header -->
    <section class="pt-8 pb-8 px-4 sm:px-6">
      <div class="max-w-[77rem] mx-auto">
        <div class="flex flex-wrap items-baseline justify-between gap-4">
          <h1 class="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.04em] text-highlighted">
            Performance Tools
          </h1>
          <span class="text-sm text-muted tabular-nums">
            {{ toolCatalog.length }} tools · no signup
          </span>
        </div>
        <p class="mt-3 text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
          Inspect Chrome UX Report (CrUX) field data, run Lighthouse lab diagnostics, and analyze HAR or JSON payloads in your browser.
        </p>
        <UInput
          v-model="filter"
          type="search"
          size="lg"
          icon="i-carbon-search"
          aria-label="Filter tools"
          placeholder="Filter tools, e.g. LCP, redirect, bulk"
          class="mt-6 w-full max-w-md"
          :ui="{ base: 'min-h-11' }"
          @keydown.stop
        />
        <p role="status" class="sr-only">
          {{ filterTerms.length ? `${visibleCount} of ${toolCatalog.length} tools shown` : '' }}
        </p>
      </div>
    </section>

    <!-- Ruled Hairline Instrument Directory -->
    <section class="px-4 sm:px-6 pb-20">
      <div class="max-w-[77rem] mx-auto space-y-8">
        <div v-if="!visibleGroups.length" class="border-y border-default py-10 text-center">
          <p class="text-sm text-muted">
            No tool matches “{{ filter.trim() }}”.
          </p>
          <UButton color="neutral" variant="outline" class="mt-4 min-h-11" @click="filter = ''">
            Show all {{ toolCatalog.length }} tools
          </UButton>
        </div>
        <div v-for="group in visibleGroups" :key="group.title">
          <div class="flex items-baseline justify-between gap-4 mb-4">
            <h2 class="flex items-center gap-2 text-lg sm:text-xl font-bold tracking-tight text-highlighted">
              <span>{{ group.title }}</span>
            </h2>
          </div>

          <ul class="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 -mx-4">
            <li
              v-for="tool in group.tools"
              :key="tool.to"
            >
              <NuxtLink
                :to="tool.to"
                class="group flex items-start justify-between gap-4 rounded-xl p-4 min-h-11 hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <div class="flex items-start gap-3.5 min-w-0">
                  <UIcon
                    :name="tool.carbonIcon"
                    class="size-5 shrink-0 text-muted group-hover:text-highlighted mt-0.5 transition-colors"
                    aria-hidden="true"
                  />
                  <div class="min-w-0">
                    <span class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                      {{ tool.title }}
                    </span>
                    <p class="mt-1 text-sm text-muted leading-relaxed">
                      {{ tool.description }}
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-2.5 shrink-0 mt-0.5">
                  <span v-if="tool.scope" class="text-xs text-muted whitespace-nowrap">
                    {{ tool.scope }}
                  </span>
                </div>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
