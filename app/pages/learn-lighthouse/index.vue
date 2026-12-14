<script setup lang="ts">
definePageMeta({
  layout: 'learn',
})

useSeoMeta({
  title: 'Learn Lighthouse & Web Vitals: Performance Guides',
  description: 'Free guides to improve Lighthouse scores and Core Web Vitals. Fix LCP, CLS, INP, accessibility, and SEO audits with actionable tutorials and tools.',
})

defineOgImage('DocsSatori', {
  title: 'Learn Google Lighthouse',
  description: 'Master Core Web Vitals with actionable guides',
  headline: 'Learn',
})

const metrics = [
  {
    title: 'Largest Contentful Paint (LCP)',
    description: 'Improve loading performance. Only 59% of mobile sites pass.',
    icon: 'i-heroicons-photo',
    to: '/learn-lighthouse/lcp',
    stat: '59%',
    statLabel: 'mobile pass rate',
  },
  {
    title: 'Cumulative Layout Shift (CLS)',
    description: 'Eliminate layout shifts. 79% of mobile sites pass.',
    icon: 'i-heroicons-arrows-pointing-in',
    to: '/learn-lighthouse/cls',
    stat: '79%',
    statLabel: 'mobile pass rate',
  },
  {
    title: 'Interaction to Next Paint (INP)',
    description: 'Make interactions responsive. Replaced FID in March 2024.',
    icon: 'i-heroicons-cursor-arrow-ripple',
    to: '/learn-lighthouse/inp',
    stat: 'New',
    statLabel: 'replaced FID',
  },
]

const guides = [
  {
    title: 'Core Web Vitals Overview',
    description: 'What they measure, why they matter, and how to test them.',
    icon: 'i-heroicons-chart-bar',
    to: '/learn-lighthouse/core-web-vitals',
  },
  {
    title: 'Bulk Lighthouse Testing',
    description: 'Test every page, not just the homepage.',
    icon: 'i-heroicons-document-magnifying-glass',
    to: '/learn-lighthouse/bulk-lighthouse-testing',
  },
  {
    title: 'Lighthouse CLI',
    description: 'Run Lighthouse from your terminal and save JSON, HTML, or CSV reports.',
    icon: 'i-heroicons-command-line',
    to: '/learn-lighthouse/lighthouse-cli',
  },
  {
    title: 'Lighthouse CI',
    description: 'Automate audits in your CI/CD pipeline with @lhci/cli.',
    icon: 'i-heroicons-command-line',
    to: '/learn-lighthouse/lighthouse-ci',
  },
  {
    title: 'PageSpeed Insights API',
    description: 'Fetch Lighthouse data programmatically with Node.js or Python.',
    icon: 'i-heroicons-code-bracket',
    to: '/learn-lighthouse/pagespeed-insights-api',
  },
  {
    title: 'PSI vs Lighthouse',
    description: 'Why scores differ between PageSpeed Insights and local Lighthouse.',
    icon: 'i-heroicons-scale',
    to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse',
  },
  {
    title: 'Lighthouse with Playwright',
    description: 'Run audits on authenticated pages and SPAs.',
    icon: 'i-heroicons-play',
    to: '/learn-lighthouse/playwright',
  },
]

const categories = [
  {
    title: 'SEO Audits',
    description: 'All 8 Lighthouse SEO checks explained with fixes.',
    icon: 'i-heroicons-magnifying-glass',
    to: '/learn-lighthouse/seo',
  },
  {
    title: 'Accessibility',
    description: '16 audit guides covering ARIA, contrast, and screen readers.',
    icon: 'i-heroicons-eye',
    to: '/learn-lighthouse/accessibility',
  },
  {
    title: 'Best Practices',
    description: 'HTTPS, console errors, deprecated APIs, and more.',
    icon: 'i-heroicons-shield-check',
    to: '/learn-lighthouse/best-practices',
  },
]

const tools = [
  {
    title: 'Bulk PageSpeed Test',
    description: 'Test multiple URLs at once with the PageSpeed Insights API.',
    icon: 'i-heroicons-bolt',
    to: '/tools/bulk-pagespeed',
  },
  {
    title: 'Core Web Vitals Checker',
    description: 'Check if a page passes all three Core Web Vitals.',
    icon: 'i-heroicons-check-badge',
    to: '/tools/cwv-checker',
  },
  {
    title: 'CWV Comparison',
    description: 'Compare Core Web Vitals across 2-4 sites side-by-side.',
    icon: 'i-heroicons-scale',
    to: '/tools/cwv-compare',
  },
]
</script>

<template>
  <div class="py-8">
    <UPageHeader
      title="Learn Google Lighthouse"
      description="Guides and tutorials for improving Core Web Vitals and Lighthouse performance."
      :ui="{ title: 'text-3xl', description: 'text-lg max-w-2xl' }"
    />

    <div class="mt-12">
      <h2 class="text-xl font-semibold mb-6">
        Core Web Vitals
      </h2>
      <p class="text-muted mb-8">
        Core Web Vitals are <a href="https://developers.google.com/search/docs/appearance/core-web-vitals" target="_blank" class="text-default underline underline-offset-2">Google's ranking factor</a> for measuring user experience. Only <a href="https://almanac.httparchive.org/en/2024/performance" target="_blank" class="text-default underline underline-offset-2">48% of mobile sites</a> currently pass all three metrics.
      </p>

      <div class="grid md:grid-cols-3 gap-6">
        <NuxtLink
          v-for="metric in metrics"
          :key="metric.title"
          :to="metric.to"
          class="group relative overflow-hidden rounded-xl border border-default bg-elevated p-6 hover:border-primary/50 transition-colors"
        >
          <div class="flex items-start justify-between mb-4">
            <div class="p-2 rounded-lg bg-primary/10 text-primary">
              <UIcon :name="metric.icon" class="size-6" />
            </div>
            <div class="text-right">
              <div class="text-2xl font-bold text-highlighted tabular-nums">
                {{ metric.stat }}
              </div>
              <div class="text-xs text-dimmed">
                {{ metric.statLabel }}
              </div>
            </div>
          </div>
          <h3 class="font-semibold mb-2 group-hover:text-primary transition-colors">
            {{ metric.title }}
          </h3>
          <p class="text-sm text-muted">
            {{ metric.description }}
          </p>
        </NuxtLink>
      </div>
    </div>

    <div class="mt-16">
      <h2 class="text-xl font-semibold mb-6">
        Guides
      </h2>

      <div class="grid md:grid-cols-2 gap-6">
        <NuxtLink
          v-for="guide in guides"
          :key="guide.title"
          :to="guide.to"
          class="group flex items-start gap-4 p-6 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <div class="p-2 rounded-lg bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary transition-colors">
            <UIcon :name="guide.icon" class="size-5" />
          </div>
          <div>
            <h3 class="font-semibold mb-1 group-hover:text-primary transition-colors">
              {{ guide.title }}
            </h3>
            <p class="text-sm text-muted">
              {{ guide.description }}
            </p>
          </div>
        </NuxtLink>
      </div>
    </div>

    <div class="mt-16">
      <h2 class="text-xl font-semibold mb-6">
        Audit Categories
      </h2>

      <div class="grid md:grid-cols-3 gap-6">
        <NuxtLink
          v-for="cat in categories"
          :key="cat.title"
          :to="cat.to"
          class="group flex items-start gap-4 p-6 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <div class="p-2 rounded-lg bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary transition-colors">
            <UIcon :name="cat.icon" class="size-5" />
          </div>
          <div>
            <h3 class="font-semibold mb-1 group-hover:text-primary transition-colors">
              {{ cat.title }}
            </h3>
            <p class="text-sm text-muted">
              {{ cat.description }}
            </p>
          </div>
        </NuxtLink>
      </div>
    </div>

    <div class="mt-16">
      <h2 class="text-xl font-semibold mb-6">
        Free Tools
      </h2>

      <div class="grid md:grid-cols-3 gap-6">
        <NuxtLink
          v-for="tool in tools"
          :key="tool.title"
          :to="tool.to"
          class="group flex items-start gap-4 p-6 rounded-xl border border-default bg-elevated hover:border-primary/50 transition-colors"
        >
          <div class="p-2 rounded-lg bg-default text-muted group-hover:bg-primary/10 group-hover:text-primary transition-colors">
            <UIcon :name="tool.icon" class="size-5" />
          </div>
          <div>
            <h3 class="font-semibold mb-1 group-hover:text-primary transition-colors">
              {{ tool.title }}
            </h3>
            <p class="text-sm text-muted">
              {{ tool.description }}
            </p>
          </div>
        </NuxtLink>
      </div>
    </div>

    <div class="mt-16 p-8 rounded-xl bg-elevated border border-default">
      <div class="flex flex-col md:flex-row items-start md:items-center gap-6">
        <div class="flex-1">
          <h3 class="text-lg font-semibold mb-2">
            Test Your Entire Site
          </h3>
          <p class="text-muted">
            Most tools only test one page at a time. Unlighthouse scans your entire site and shows scores for every page.
          </p>
        </div>
        <UButton
          to="/v1/guide/getting-started/installation"
          color="neutral"
          size="lg"
          trailing-icon="i-carbon-arrow-right"
          class="whitespace-nowrap"
        >
          Try v1 beta
        </UButton>
      </div>
    </div>
  </div>
</template>
