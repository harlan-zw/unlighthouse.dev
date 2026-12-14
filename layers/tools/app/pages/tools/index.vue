<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-wrench-screwdriver',
    ariaLabel: 'Tools',
  },
})

useSeoMeta({
  title: 'Free Lighthouse & Core Web Vitals Tools',
  description: 'Free bulk Core Web Vitals checker, Lighthouse score calculator, CLS debugger, LCP finder, and more. Test multiple pages at once with no signup.',
})

defineOgImage('NuxtSeoSatori', {
  title: 'Free Lighthouse & CWV Tools',
  description: 'Bulk testing, score calculators, and CWV analyzers',
  theme: '#10B981',
})

const byId = Object.fromEntries(toolCatalog.map(tool => [tool.id, tool]))

const toolGroups = [
  {
    eyebrow: 'Core Web Vitals',
    title: 'Diagnose LCP, INP, and CLS',
    ids: ['lcp', 'cls', 'inp', 'cwv-check'] as const,
  },
  {
    eyebrow: 'Field & Origin Analysis',
    title: 'Benchmark real Chrome user data',
    ids: [
      'cwv-history',
      'cwv-compare',
      'ttfb-checker',
      'pagespeed-insights',
      'bulk-pagespeed',
    ] as const,
  },
  {
    eyebrow: 'Lighthouse & Payloads',
    title: 'Inspect reports, waterfalls, and page weight',
    ids: [
      'lighthouse-score-calculator',
      'lighthouse-report-viewer',
      'har-viewer',
      'page-size',
      'json-size',
    ] as const,
  },
].map(group => ({
  ...group,
  tools: group.ids.map(id => byId[id]).filter((t): t is NonNullable<typeof t> => Boolean(t)),
}))

const iconTintClasses: Record<string, string> = {
  emerald: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  sky: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  rose: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
}
</script>

<template>
  <div class="min-h-screen">
    <!-- Hero -->
    <section class="relative pt-12 pb-8 lg:pt-16 lg:pb-12">
      <div class="max-w-5xl mx-auto px-6 text-center">
        <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-3">
          Free web performance suite
        </p>
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.1] text-highlighted mb-4">
          Performance
          <span class="text-primary">Tools</span>
        </h1>
        <p class="text-lg text-muted max-w-2xl mx-auto">
          Interactive tools to inspect Core Web Vitals, Lighthouse reports, and page weight. No signup required.
        </p>
      </div>
    </section>

    <!-- Categorized Tools Grid -->
    <section class="px-4 sm:px-6 lg:px-8 pb-20">
      <div class="max-w-5xl mx-auto space-y-12">
        <div v-for="group in toolGroups" :key="group.eyebrow">
          <div class="mb-5">
            <p class="font-mono text-xs font-semibold uppercase tracking-wider text-primary mb-1">
              {{ group.eyebrow }}
            </p>
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-highlighted">
              {{ group.title }}
            </h2>
          </div>

          <div class="grid sm:grid-cols-2 gap-4">
            <NuxtLink
              v-for="tool in group.tools"
              :key="tool.to"
              :to="tool.to"
              class="group relative flex flex-col justify-between p-5 rounded-2xl bg-elevated border border-default transition-all hover:shadow-md hover:border-primary/50"
            >
              <div>
                <div class="flex items-start justify-between gap-3 mb-3">
                  <div
                    class="p-2.5 rounded-xl transition-colors"
                    :class="iconTintClasses[tool.color] || iconTintClasses.emerald"
                  >
                    <UIcon :name="tool.icon" class="size-5" aria-hidden="true" />
                  </div>
                  <UIcon
                    name="i-carbon-arrow-right"
                    class="size-4 text-dimmed group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
                <h3 class="text-lg font-semibold mb-1.5 text-highlighted group-hover:text-primary transition-colors">
                  {{ tool.title }}
                </h3>
                <p class="text-sm text-muted leading-relaxed mb-4">
                  {{ tool.description }}
                </p>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="metric in tool.metrics"
                  :key="metric"
                  class="px-2.5 py-0.5 text-[11px] font-mono rounded-full bg-default text-muted border border-default"
                >
                  {{ metric }}
                </span>
              </div>
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
