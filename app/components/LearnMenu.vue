<script setup lang="ts">
const learnCategories = [
  {
    label: 'Core Web Vitals',
    items: [
      { label: 'Overview', icon: 'i-carbon-chart-pie', to: '/learn-lighthouse/core-web-vitals' },
      { label: 'LCP', icon: 'i-carbon-image', to: '/learn-lighthouse/lcp' },
      { label: 'CLS', icon: 'i-carbon-maximize', to: '/learn-lighthouse/cls' },
      { label: 'INP', icon: 'i-carbon-cursor-1', to: '/learn-lighthouse/inp' },
    ],
  },
  {
    label: 'Lighthouse Audits',
    items: [
      { label: 'Accessibility', icon: 'i-carbon-view', to: '/learn-lighthouse/accessibility' },
      { label: 'SEO', icon: 'i-carbon-search', to: '/learn-lighthouse/seo' },
      { label: 'Best Practices', icon: 'i-carbon-checkmark-outline', to: '/learn-lighthouse/best-practices' },
    ],
  },
  {
    label: 'Automation',
    items: [
      { label: 'Lighthouse CLI', icon: 'i-carbon-terminal', to: '/learn-lighthouse/lighthouse-cli' },
      { label: 'Lighthouse CI', icon: 'i-carbon-flow', to: '/learn-lighthouse/lighthouse-ci' },
      { label: 'Playwright', icon: 'i-carbon-bot', to: '/learn-lighthouse/playwright' },
      { label: 'PageSpeed Insights API', icon: 'i-carbon-code', to: '/learn-lighthouse/pagespeed-insights-api' },
      { label: 'Bulk Testing', icon: 'i-carbon-grid', to: '/learn-lighthouse/bulk-lighthouse-testing' },
    ],
  },
  {
    label: 'Comparisons & Workflows',
    items: [
      { label: 'LHCI vs Unlighthouse', icon: 'i-carbon-compare', to: '/learn-lighthouse/lhci-vs-unlighthouse' },
      { label: 'PSI vs Lighthouse', icon: 'i-carbon-compare', to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse' },
      { label: 'GTmetrix Alternatives', icon: 'i-carbon-arrows-horizontal', to: '/learn-lighthouse/gtmetrix-alternatives' },
      { label: 'PSI Alternatives', icon: 'i-carbon-switcher', to: '/learn-lighthouse/pagespeed-insights-alternatives' },
      { label: 'AI Agents & MCP', icon: 'i-carbon-bot', to: '/learn-lighthouse/ai-agent-lighthouse-mcp' },
    ],
  },
]
</script>

<template>
  <div class="grid w-max grid-cols-[repeat(2,max-content)] lg:grid-cols-[repeat(4,max-content)] gap-0 p-0 max-w-[calc(100vw-2rem)]">
    <div
      v-for="(category, catIdx) in learnCategories"
      :key="category.label"
      class="relative"
      :class="catIdx < learnCategories.length - 1 ? 'lg:border-r border-default' : ''"
    >
      <div class="px-4 pt-3.5 pb-1.5">
        <span class="text-xs font-semibold text-muted">
          {{ category.label }}
        </span>
      </div>

      <div class="px-2 pb-3 space-y-0.5">
        <NuxtLink
          v-for="item in category.items"
          :key="item.to"
          :to="item.to"
          class="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted/70 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon
            :name="item.icon"
            class="size-4 shrink-0 text-muted group-hover:text-highlighted transition-colors"
            aria-hidden="true"
          />
          <span class="text-sm font-medium text-default group-hover:text-highlighted transition-colors whitespace-nowrap">
            {{ item.label }}
          </span>
        </NuxtLink>
      </div>
    </div>

    <div class="col-span-2 lg:col-span-4 border-t border-default bg-muted/40">
      <NuxtLink
        to="/learn-lighthouse"
        class="flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium text-muted hover:text-highlighted transition-colors group focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span>Browse all guides</span>
        <UIcon
          name="i-carbon-arrow-right"
          class="size-3.5 group-hover:translate-x-0.5 transition-transform"
          aria-hidden="true"
        />
      </NuxtLink>
    </div>
  </div>
</template>
