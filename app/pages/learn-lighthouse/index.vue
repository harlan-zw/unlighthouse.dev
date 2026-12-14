<script setup lang="ts">
definePageMeta({
  layout: 'learn',
})

useSeoMeta({
  title: 'Learn Lighthouse & Core Web Vitals: Performance Guides',
  description: 'Free guides to improve Lighthouse Performance scores and Core Web Vitals. Fix LCP, CLS, INP, accessibility, and SEO audits with practical tutorials and tools.',
})

defineOgImage('DocsSatori', {
  title: 'Learn Google Lighthouse',
  description: 'Guides for Core Web Vitals, Lighthouse audits, and automated performance testing.',
  headline: 'Learn',
})

const metrics = [
  {
    code: 'LCP',
    title: 'Largest Contentful Paint',
    threshold: '≤ 2.5s',
    description: 'Measures when the largest visible image or text block renders in the viewport.',
    to: '/learn-lighthouse/lcp',
  },
  {
    code: 'CLS',
    title: 'Cumulative Layout Shift',
    threshold: '≤ 0.1',
    description: 'Measures unexpected visual layout movement during the page lifecycle.',
    to: '/learn-lighthouse/cls',
  },
  {
    code: 'INP',
    title: 'Interaction to Next Paint',
    threshold: '≤ 200ms',
    description: 'Measures responsiveness from user input to the next visual frame.',
    to: '/learn-lighthouse/inp',
  },
]

const guides = [
  {
    title: 'Core Web Vitals Overview',
    description: 'What each metric measures, field versus lab data, and how to diagnose failures.',
    icon: 'i-carbon-chart-bar',
    to: '/learn-lighthouse/core-web-vitals',
  },
  {
    title: 'Bulk Lighthouse Testing',
    description: 'Audit every route on your site instead of sampling a single homepage URL.',
    icon: 'i-carbon-grid',
    to: '/learn-lighthouse/bulk-lighthouse-testing',
  },
  {
    title: 'Lighthouse CLI',
    description: 'Run Lighthouse from the terminal and save JSON, HTML, or CSV reports.',
    icon: 'i-carbon-terminal',
    to: '/learn-lighthouse/lighthouse-cli',
  },
  {
    title: 'Lighthouse CI',
    description: 'Automate Lighthouse audits and score budgets in CI pipelines.',
    icon: 'i-carbon-flow',
    to: '/learn-lighthouse/lighthouse-ci',
  },
  {
    title: 'PageSpeed Insights API',
    description: 'Fetch Lighthouse lab diagnostics and Chrome UX Report (CrUX) field data programmatically.',
    icon: 'i-carbon-code',
    to: '/learn-lighthouse/pagespeed-insights-api',
  },
  {
    title: 'Lighthouse with Playwright',
    description: 'Run audits on authenticated pages, checkout flows, and single-page apps.',
    icon: 'i-carbon-bot',
    to: '/learn-lighthouse/playwright',
  },
]

const comparisons = [
  {
    title: 'LHCI vs Unlighthouse',
    description: 'Compare Google Lighthouse CI (@lhci/cli) and Unlighthouse for budgets, URL discovery, and CI speed.',
    icon: 'i-carbon-compare',
    to: '/learn-lighthouse/lhci-vs-unlighthouse',
  },
  {
    title: 'PageSpeed Insights vs Lighthouse',
    description: 'Separate lab scores from Chrome UX Report (CrUX) field data and see why scores differ.',
    icon: 'i-carbon-compare',
    to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse',
  },
  {
    title: 'GTmetrix Alternatives',
    description: 'Compare open-source, bulk, and waterfall tools including Unlighthouse, PSI, WebPageTest, DebugBear, and SpeedVitals.',
    icon: 'i-carbon-arrows-horizontal',
    to: '/learn-lighthouse/gtmetrix-alternatives',
  },
  {
    title: 'PageSpeed Insights Alternatives',
    description: 'Choose bulk auditing, crawling, and monitoring tools while keeping lab and CrUX field data separate.',
    icon: 'i-carbon-switcher',
    to: '/learn-lighthouse/pagespeed-insights-alternatives',
  },
  {
    title: 'Site-Wide Lighthouse Audits with MCP',
    description: 'Connect unlighthouse-mcp and Chrome DevTools MCP to Claude Code, Cursor, or any stdio AI agent.',
    icon: 'i-carbon-bot',
    to: '/learn-lighthouse/ai-agent-lighthouse-mcp',
  },
]

const categories = [
  {
    title: 'SEO Audits',
    description: 'Crawlability, canonical tags, metadata, and structured Lighthouse SEO checks.',
    icon: 'i-carbon-search',
    to: '/learn-lighthouse/seo',
  },
  {
    title: 'Accessibility',
    description: 'Audit guides covering ARIA labels, contrast ratios, focus order, and screen readers.',
    icon: 'i-carbon-view',
    to: '/learn-lighthouse/accessibility',
  },
  {
    title: 'Best Practices',
    description: 'HTTPS, console errors, browser compatibility, and deprecated API checks.',
    icon: 'i-carbon-checkmark-outline',
    to: '/learn-lighthouse/best-practices',
  },
]

const tools = [
  {
    title: 'Bulk PageSpeed Test',
    description: 'Test up to 10 public URLs at once for Lighthouse lab performance metrics.',
    icon: 'i-carbon-grid',
    to: '/tools/bulk-pagespeed',
  },
  {
    title: 'Core Web Vitals Checker',
    description: 'Inspect Chrome UX Report (CrUX) field metrics and Lighthouse lab results for a URL.',
    icon: 'i-carbon-checkmark-outline',
    to: '/tools/cwv-checker',
  },
  {
    title: 'Core Web Vitals Compare',
    description: 'Compare eligible Chrome user field metrics across 2 to 4 sites side by side.',
    icon: 'i-carbon-compare',
    to: '/tools/cwv-compare',
  },
]
</script>

<template>
  <div class="py-8 space-y-14">
    <header class="space-y-3">
      <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-highlighted">
        Learn Google Lighthouse
      </h1>
      <p class="text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
        Practical guides for diagnosing Core Web Vitals, Lighthouse audits, and automated performance testing.
      </p>
    </header>

    <!-- Lead 3-up Core Web Vitals threshold strip -->
    <section aria-labelledby="cwv-heading">
      <div class="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 id="cwv-heading" class="text-xl font-bold tracking-tight text-highlighted">
          Core Web Vitals
        </h2>
        <span class="font-mono text-xs text-muted">
          Good thresholds (p75 field data)
        </span>
      </div>

      <div class="grid md:grid-cols-3 border-y border-default divide-y md:divide-y-0 md:divide-x divide-default">
        <NuxtLink
          v-for="metric in metrics"
          :key="metric.code"
          :to="metric.to"
          class="group p-5 hover:bg-elevated/70 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          <div>
            <div class="flex items-baseline justify-between gap-2 mb-2">
              <span class="font-mono text-sm font-bold text-highlighted group-hover:text-primary transition-colors">
                {{ metric.code }}
              </span>
              <span class="font-mono text-sm font-semibold text-highlighted tabular-nums">
                {{ metric.threshold }}
              </span>
            </div>
            <h3 class="font-semibold text-highlighted mb-1">
              {{ metric.title }}
            </h3>
            <p class="text-sm text-muted leading-relaxed">
              {{ metric.description }}
            </p>
          </div>
          <span class="inline-flex items-center gap-1 font-mono text-xs text-muted group-hover:text-highlighted transition-colors">
            <span>Read guide</span>
            <UIcon name="i-carbon-arrow-right" class="size-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </span>
        </NuxtLink>
      </div>
    </section>

    <!-- Guides: 2-column hairline index -->
    <section aria-labelledby="guides-heading">
      <h2 id="guides-heading" class="text-xl font-bold tracking-tight text-highlighted mb-4">
        Guides
      </h2>

      <ul class="grid md:grid-cols-2 border-y border-default divide-y md:divide-y-0 divide-default">
        <li
          v-for="(guide, idx) in guides"
          :key="guide.to"
          class="border-default"
          :class="[
            idx >= 2 ? 'md:border-t' : '',
            idx % 2 === 1 ? 'md:border-l' : '',
          ]"
        >
          <NuxtLink
            :to="guide.to"
            class="group flex items-start justify-between gap-4 p-5 min-h-11 hover:bg-elevated/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <div class="flex items-start gap-3.5 min-w-0">
              <UIcon :name="guide.icon" class="size-5 text-muted group-hover:text-highlighted shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
              <div class="min-w-0">
                <h3 class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                  {{ guide.title }}
                </h3>
                <p class="mt-1 text-sm text-muted leading-relaxed">
                  {{ guide.description }}
                </p>
              </div>
            </div>
            <UIcon name="i-carbon-arrow-right" class="size-4 text-muted group-hover:text-highlighted group-hover:translate-x-0.5 shrink-0 mt-1 transition-all" aria-hidden="true" />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- Comparisons & Workflows: 2-column hairline index -->
    <section aria-labelledby="comparisons-heading">
      <h2 id="comparisons-heading" class="text-xl font-bold tracking-tight text-highlighted mb-4">
        Comparisons & Workflows
      </h2>

      <ul class="grid md:grid-cols-2 border-y border-default divide-y md:divide-y-0 divide-default">
        <li
          v-for="(item, idx) in comparisons"
          :key="item.to"
          class="border-default"
          :class="[
            idx >= 2 ? 'md:border-t' : '',
            idx % 2 === 1 ? 'md:border-l' : '',
          ]"
        >
          <NuxtLink
            :to="item.to"
            class="group flex items-start justify-between gap-4 p-5 min-h-11 hover:bg-elevated/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <div class="flex items-start gap-3.5 min-w-0">
              <UIcon :name="item.icon" class="size-5 text-muted group-hover:text-highlighted shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
              <div class="min-w-0">
                <h3 class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                  {{ item.title }}
                </h3>
                <p class="mt-1 text-sm text-muted leading-relaxed">
                  {{ item.description }}
                </p>
              </div>
            </div>
            <UIcon name="i-carbon-arrow-right" class="size-4 text-muted group-hover:text-highlighted group-hover:translate-x-0.5 shrink-0 mt-1 transition-all" aria-hidden="true" />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- Audit Categories -->
    <section aria-labelledby="categories-heading">
      <h2 id="categories-heading" class="text-xl font-bold tracking-tight text-highlighted mb-4">
        Audit Categories
      </h2>

      <ul class="grid md:grid-cols-3 border-y border-default divide-y md:divide-y-0 md:divide-x divide-default">
        <li v-for="cat in categories" :key="cat.to">
          <NuxtLink
            :to="cat.to"
            class="group flex items-start gap-3.5 p-5 min-h-11 hover:bg-elevated/70 transition-colors h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <UIcon :name="cat.icon" class="size-5 text-muted group-hover:text-highlighted shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
            <div class="min-w-0">
              <h3 class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                {{ cat.title }}
              </h3>
              <p class="mt-1 text-sm text-muted leading-relaxed">
                {{ cat.description }}
              </p>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- Tools -->
    <section aria-labelledby="tools-heading">
      <div class="flex items-baseline justify-between gap-4 mb-4">
        <h2 id="tools-heading" class="text-xl font-bold tracking-tight text-highlighted">
          Performance Tools
        </h2>
        <NuxtLink to="/tools" class="min-h-11 sm:min-h-8 inline-flex items-center font-mono text-xs text-muted hover:text-highlighted underline underline-offset-4 transition-colors">
          All tools →
        </NuxtLink>
      </div>

      <ul class="grid md:grid-cols-3 border-y border-default divide-y md:divide-y-0 md:divide-x divide-default">
        <li v-for="tool in tools" :key="tool.to">
          <NuxtLink
            :to="tool.to"
            class="group flex items-start gap-3.5 p-5 min-h-11 hover:bg-elevated/70 transition-colors h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <UIcon :name="tool.icon" class="size-5 text-muted group-hover:text-highlighted shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
            <div class="min-w-0">
              <h3 class="font-semibold text-highlighted group-hover:text-primary transition-colors">
                {{ tool.title }}
              </h3>
              <p class="mt-1 text-sm text-muted leading-relaxed">
                {{ tool.description }}
              </p>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
