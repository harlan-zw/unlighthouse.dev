<script setup lang="ts">
import { docsVersion, versionedDocPath } from '~~/utils/docs-version'

const route = useRoute()
const version = computed(() => docsVersion(route.path))

const docsLinks = computed(() => [
  { label: 'Getting Started', to: '/guide/getting-started/how-it-works' },
  { label: 'Installation', to: '/guide/getting-started/installation' },
  { label: 'Configuration', to: '/guide/guides/config' },
  { label: 'Glossary', to: '/glossary', unversioned: true },
  { label: 'Releases', to: '/releases', unversioned: true },
].map(link => ({
  label: link.label,
  to: link.unversioned
    ? link.to
    : versionedDocPath(link.to, version.value),
})))

const integrationsLinks = computed(() => (version.value === 'beta'
  ? [
      { label: 'CLI', to: '/integrations/cli' },
      { label: 'CI/CD', to: '/integrations/ci' },
      { label: 'MCP', to: '/integrations/mcp' },
      { label: 'Self-Hosted', to: '/integrations/self-hosted' },
    ]
  : [
      { label: 'CLI', to: '/integrations/cli' },
      { label: 'CI/CD', to: '/integrations/ci' },
      { label: 'Nuxt', to: '/integrations/nuxt' },
      { label: 'Vite', to: '/integrations/vite' },
      { label: 'Webpack', to: '/integrations/webpack' },
    ]).map(link => ({
  label: link.label,
  to: versionedDocPath(link.to, version.value),
})))

const learnLinks = [
  { label: 'Core Web Vitals', to: '/learn-lighthouse/core-web-vitals' },
  { label: 'LCP Fixes', to: '/learn-lighthouse/lcp' },
  { label: 'CLS Fixes', to: '/learn-lighthouse/cls' },
  { label: 'INP Fixes', to: '/learn-lighthouse/inp' },
  { label: 'Lighthouse CLI', to: '/learn-lighthouse/lighthouse-cli' },
  { label: 'Lighthouse CI', to: '/learn-lighthouse/lighthouse-ci' },
  { label: 'Playwright', to: '/learn-lighthouse/playwright' },
  { label: 'Accessibility', to: '/learn-lighthouse/accessibility' },
  { label: 'SEO', to: '/learn-lighthouse/seo' },
  { label: 'Best Practices', to: '/learn-lighthouse/best-practices' },
  { label: 'PageSpeed Insights API', to: '/learn-lighthouse/pagespeed-insights-api' },
  { label: 'PageSpeed Insights vs Lighthouse', to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse' },
]

const toolsLinks = [
  { label: 'Bulk PageSpeed', to: '/tools/bulk-pagespeed' },
  { label: 'Core Web Vitals Checker', to: '/tools/cwv-checker' },
  { label: 'Core Web Vitals History', to: '/tools/cwv-history' },
  { label: 'Core Web Vitals Compare', to: '/tools/cwv-compare' },
  { label: 'Performance Score Calculator', to: '/tools/lighthouse-score-calculator' },
  { label: 'LCP Finder', to: '/tools/lcp-finder' },
  { label: 'INP Analyzer', to: '/tools/inp-analyzer' },
  { label: 'CLS Debugger', to: '/tools/cls-debugger' },
  { label: 'TTFB Checker', to: '/tools/ttfb-checker' },
  { label: 'PageSpeed Insights Performance', to: '/tools/pagespeed-insights-performance' },
  { label: 'Report Viewer', to: '/tools/lighthouse-report-viewer' },
  { label: 'HAR Viewer', to: '/tools/har-viewer' },
  { label: 'JSON Size Analyzer', to: '/tools/json-size' },
  { label: 'Page Size Checker', to: '/tools/page-size' },
]

const copyrightYear = useState('footer-copyright-year', () => new Date().getFullYear())
</script>

<template>
  <footer class="relative z-10 antialiased font-sans bg-elevated text-sm text-toned border-t border-default">
    <UContainer class="py-10">
      <!-- Utility links row -->
      <div class="flex flex-wrap items-center gap-2 pb-8 mb-8 border-b border-default">
        <a
          aria-label="Unlighthouse on GitHub"
          href="https://github.com/harlan-zw/unlighthouse"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg text-muted hover:text-highlighted hover:bg-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon name="i-carbon-logo-github" class="size-4" aria-hidden="true" />
          <span>GitHub</span>
        </a>
        <a
          aria-label="Harlan's Discord"
          href="https://discord.com/invite/275mbubvgp"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg text-muted hover:text-highlighted hover:bg-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon name="i-carbon-logo-discord" class="size-4" aria-hidden="true" />
          <span>Discord</span>
        </a>
        <ColorModeButton verbose />
        <a
          target="_blank"
          href="/llms.txt"
          class="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg font-mono text-xs text-muted hover:text-highlighted hover:bg-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon name="i-carbon-document" class="size-4" aria-hidden="true" />
          <span>/llms.txt</span>
        </a>
        <a
          target="_blank"
          rel="noopener"
          href="https://skilld.dev/gh/harlan-zw/unlighthouse"
          class="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg text-muted hover:text-highlighted hover:bg-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon name="i-carbon-bot" class="size-4" aria-hidden="true" />
          <span>Agent Skill</span>
        </a>
      </div>

      <!-- Plain-typography site index (zero decorative icons beside nav labels) -->
      <div class="pb-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-10">
        <!-- Docs & Integrations -->
        <section class="xl:col-span-3 space-y-6">
          <div>
            <h3 class="mb-4">
              <Logo :size="24" />
            </h3>
            <nav aria-label="Documentation">
              <ul class="space-y-1">
                <li v-for="link in docsLinks" :key="link.to">
                  <NuxtLink
                    :to="link.to"
                    class="inline-flex items-center min-h-11 sm:min-h-8 text-muted hover:text-highlighted hover:underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
                  >
                    {{ link.label }}
                  </NuxtLink>
                </li>
              </ul>
            </nav>
          </div>
          <div>
            <h4 class="text-xs font-semibold text-highlighted mb-3">
              Integrations
            </h4>
            <nav aria-label="Integrations">
              <ul class="grid grid-cols-2 gap-x-4 gap-y-1">
                <li v-for="link in integrationsLinks" :key="link.to">
                  <NuxtLink
                    :to="link.to"
                    class="inline-flex items-center min-h-11 sm:min-h-8 text-muted hover:text-highlighted hover:underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
                  >
                    {{ link.label }}
                  </NuxtLink>
                </li>
              </ul>
            </nav>
          </div>
        </section>

        <!-- Learn Lighthouse -->
        <section class="xl:col-span-4">
          <h3 class="mb-4">
            <NuxtLink
              to="/learn-lighthouse"
              class="inline-flex items-center min-h-11 sm:min-h-8 font-bold text-base text-highlighted hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Learn Lighthouse
            </NuxtLink>
          </h3>
          <nav aria-label="Learn Lighthouse">
            <ul class="grid grid-cols-2 gap-x-6 gap-y-1">
              <li v-for="link in learnLinks" :key="link.to">
                <NuxtLink
                  :to="link.to"
                  class="inline-flex items-center min-h-11 sm:min-h-8 text-muted hover:text-highlighted hover:underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
                >
                  {{ link.label }}
                </NuxtLink>
              </li>
            </ul>
          </nav>
        </section>

        <!-- Tools -->
        <section class="md:col-span-2 xl:col-span-5">
          <h3 class="mb-4">
            <NuxtLink
              to="/tools"
              class="inline-flex items-center min-h-11 sm:min-h-8 font-bold text-base text-highlighted hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Tools
            </NuxtLink>
          </h3>
          <nav aria-label="Performance tools">
            <ul class="grid grid-cols-2 gap-x-6 gap-y-1">
              <li v-for="link in toolsLinks" :key="link.to">
                <NuxtLink
                  :to="link.to"
                  class="inline-flex items-center min-h-11 sm:min-h-8 text-muted hover:text-highlighted hover:underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
                >
                  {{ link.label }}
                </NuxtLink>
              </li>
            </ul>
          </nav>
        </section>
      </div>
    </UContainer>

    <div class="border-t border-default">
      <UContainer>
        <div class="py-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-muted text-sm">
          <span>Copyright © 2023-{{ copyrightYear }} Harlan Wilton</span>
          <!-- eslint-disable-next-line harlanzw/link-lowercase -->
          <a href="https://github.com/harlan-zw/unlighthouse/blob/main/LICENSE.md" class="inline-flex items-center min-h-11 sm:min-h-8 hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded">MIT License</a>
          <a href="https://gscdump.com" target="_blank" rel="noopener" class="inline-flex items-center min-h-11 sm:min-h-8 hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded">gscdump</a>
          <a href="https://skilld.dev" target="_blank" rel="noopener" class="inline-flex items-center min-h-11 sm:min-h-8 hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded">skilld</a>
        </div>
      </UContainer>
    </div>
  </footer>
</template>
