<script setup lang="ts">
import { docsVersion, versionedDocPath } from '~~/utils/docs-version'

const route = useRoute()
const version = computed(() => docsVersion(route.path))

const docsLinks = computed(() => [
  { label: 'Getting Started', icon: 'i-carbon-bookmark', to: '/guide/getting-started/how-it-works' },
  { label: 'Installation', icon: 'i-carbon-download', to: '/guide/getting-started/installation' },
  { label: 'Configuration', icon: 'i-carbon-settings', to: '/guide/guides/config' },
].map(link => ({
  ...link,
  to: versionedDocPath(link.to, version.value),
})))

const integrationsLinks = computed(() => (version.value === 'beta'
  ? [
      { label: 'CLI', icon: 'i-carbon-terminal', to: '/integrations/cli' },
      { label: 'CI/CD', icon: 'i-carbon-flow', to: '/integrations/ci' },
      { label: 'MCP', icon: 'i-carbon-bot', to: '/integrations/mcp' },
    ]
  : [
      { label: 'CLI', icon: 'i-carbon-terminal', to: '/integrations/cli' },
      { label: 'CI/CD', icon: 'i-carbon-flow', to: '/integrations/ci' },
      { label: 'Nuxt', icon: 'i-logos-nuxt-icon', to: '/integrations/nuxt' },
      { label: 'Vite', icon: 'i-logos-vitejs', to: '/integrations/vite' },
      { label: 'Webpack', icon: 'i-logos-webpack', to: '/integrations/webpack' },
    ]).map(link => ({
  ...link,
  to: versionedDocPath(link.to, version.value),
})))

const learnLinks = [
  { label: 'Core Web Vitals', icon: 'i-heroicons-chart-pie', to: '/learn-lighthouse/core-web-vitals' },
  { label: 'LCP Fixes', icon: 'i-heroicons-photo', to: '/learn-lighthouse/lcp' },
  { label: 'CLS Fixes', icon: 'i-heroicons-arrows-pointing-out', to: '/learn-lighthouse/cls' },
  { label: 'INP Fixes', icon: 'i-heroicons-cursor-arrow-rays', to: '/learn-lighthouse/inp' },
  { label: 'Lighthouse CI', icon: 'i-heroicons-play-circle', to: '/learn-lighthouse/lighthouse-ci' },
  { label: 'Playwright', icon: 'i-simple-icons-playwright', to: '/learn-lighthouse/playwright' },
  { label: 'Accessibility', icon: 'i-heroicons-eye', to: '/learn-lighthouse/accessibility' },
  { label: 'SEO', icon: 'i-heroicons-magnifying-glass', to: '/learn-lighthouse/seo' },
  { label: 'Best Practices', icon: 'i-heroicons-check-badge', to: '/learn-lighthouse/best-practices' },
  { label: 'PageSpeed API', icon: 'i-heroicons-code-bracket', to: '/learn-lighthouse/pagespeed-insights-api' },
  { label: 'PSI vs Lighthouse', icon: 'i-heroicons-scale', to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse' },
]

const toolsLinks = [
  { label: 'Bulk PageSpeed', icon: 'i-heroicons-squares-2x2', to: '/tools/bulk-pagespeed' },
  { label: 'CWV Checker', icon: 'i-heroicons-chart-pie', to: '/tools/cwv-checker' },
  { label: 'CWV History', icon: 'i-heroicons-chart-bar', to: '/tools/cwv-history' },
  { label: 'Performance Score Calculator', icon: 'i-heroicons-calculator', to: '/tools/lighthouse-score-calculator' },
  { label: 'LCP Finder', icon: 'i-heroicons-photo', to: '/tools/lcp-finder' },
  { label: 'INP Analyzer', icon: 'i-heroicons-cursor-arrow-rays', to: '/tools/inp-analyzer' },
  { label: 'CLS Debugger', icon: 'i-heroicons-arrows-pointing-out', to: '/tools/cls-debugger' },
  { label: 'PSI Performance', icon: 'i-heroicons-chart-bar', to: '/tools/pagespeed-insights-performance' },
  { label: 'Report Viewer', icon: 'i-heroicons-document-chart-bar', to: '/tools/lighthouse-report-viewer' },
  { label: 'HAR Viewer', icon: 'i-heroicons-document-magnifying-glass', to: '/tools/har-viewer' },
  { label: 'JSON Size Analyzer', icon: 'i-heroicons-code-bracket-square', to: '/tools/json-size' },
  { label: 'Page Size Checker', icon: 'i-heroicons-scale', to: '/tools/page-size' },
]

const copyrightYear = useState('footer-copyright-year', () => new Date().getFullYear())
</script>

<template>
  <footer class="relative z-10 antialiased font-sans bg-elevated text-sm text-toned border-t border-default">
    <div>
      <UContainer class="py-8">
        <div class="flex lg:flex-row flex-col items-center gap-3 mb-10">
          <div class="flex flex-wrap items-center justify-center gap-3">
            <UButton
              aria-label="Unlighthouse on GitHub"
              to="https://github.com/harlan-zw/unlighthouse"
              target="_blank"
              color="neutral"
              variant="ghost"
              class="transition opacity-85"
              icon="i-carbon-logo-github"
            >
              GitHub
            </UButton>
            <UButton
              aria-label="Harlan's Discord"
              to="https://discord.com/invite/275MBUBvgP"
              target="_blank"
              color="neutral"
              variant="ghost"
              class="transition opacity-85"
              icon="i-carbon-logo-discord"
            >
              Discord
            </UButton>
            <ColorModeButton verbose />
            <ULink target="_blank" external href="/llms.txt" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
              <UIcon name="i-carbon-document" class="w-4 h-4" />
              /llms.txt
            </ULink>
            <ULink target="_blank" rel="noopener" external href="https://skilld.dev/gh/harlan-zw/unlighthouse" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
              <UIcon name="i-carbon-bot" class="w-4 h-4" />
              Agent Skill
            </ULink>
          </div>
        </div>
        <div class="md:pb-10 grid xl:grid-cols-4 lg:gap-16 gap-10">
          <!-- Docs Section -->
          <section class="max-w-[350px]">
            <h3 class="font-bold mb-5 flex items-center gap-1">
              <Logo :size="24" />
            </h3>
            <div class="mb-7">
              <nav aria-label="Documentation">
                <ul class="space-y-4">
                  <li v-for="(link, key) in docsLinks" :key="key">
                    <ULink :to="link.to" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
                      <UIcon v-if="link.icon" :name="link.icon" class="w-4 h-4" />
                      {{ link.label }}
                    </ULink>
                  </li>
                </ul>
              </nav>
            </div>
            <div>
              <div class="text-sm text-toned mb-5 font-semibold">
                Integrations
              </div>
              <nav aria-label="Integrations">
                <ul class="grid grid-cols-2 gap-4">
                  <li v-for="(link, key) in integrationsLinks" :key="key">
                    <ULink :to="link.to" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
                      <UIcon v-if="link.icon" :name="link.icon" class="w-4 h-4" />
                      {{ link.label }}
                    </ULink>
                  </li>
                </ul>
              </nav>
            </div>
          </section>

          <!-- Learn Lighthouse Section -->
          <section class="max-w-[350px] xl:col-span-2">
            <h3 class="mb-5">
              <NuxtLink to="/learn-lighthouse" title="Learn Lighthouse" class="flex items-center gap-1.5 font-bold text-lg text-highlighted">
                <UIcon name="i-ph-books-duotone" class="w-6 h-6 text-primary" />
                Learn Lighthouse
              </NuxtLink>
            </h3>
            <nav aria-label="Learn Lighthouse">
              <ul class="grid grid-cols-2 gap-x-6 gap-y-4">
                <li v-for="(link, key) in learnLinks" :key="key">
                  <ULink :to="link.to" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
                    <UIcon v-if="link.icon" :name="link.icon" class="w-4 h-4" />
                    {{ link.label }}
                  </ULink>
                </li>
              </ul>
            </nav>
          </section>

          <!-- Tools & Resources Section -->
          <section class="max-w-[250px]">
            <h3 class="mb-5">
              <NuxtLink to="/tools" title="Tools" class="flex items-center gap-1.5 font-bold text-lg text-highlighted">
                <UIcon name="i-carbon-tool-box" class="w-6 h-6 text-primary" />
                Tools
              </NuxtLink>
            </h3>
            <nav aria-label="Performance tools">
              <ul class="space-y-4">
                <li v-for="(link, key) in toolsLinks" :key="key">
                  <ULink :to="link.to" class="flex min-h-6 min-w-6 items-center gap-1 hover:underline transition">
                    <UIcon v-if="link.icon" :name="link.icon" class="w-4 h-4" />
                    {{ link.label }}
                  </ULink>
                </li>
              </ul>
            </nav>
          </section>
        </div>
      </UContainer>
    </div>
    <div class="border-t border-default">
      <UContainer>
        <div class="py-8 text-muted">
          <!-- eslint-disable-next-line harlanzw/link-lowercase -->
          Copyright © 2023-{{ copyrightYear }} Harlan Wilton · <a href="https://github.com/harlan-zw/unlighthouse/blob/main/LICENSE.md" class="hover:text-highlighted transition-colors">MIT License</a> · <a href="https://gscdump.com" target="_blank" rel="noopener" class="hover:text-highlighted transition-colors">gscdump</a> · <a href="https://skilld.dev" target="_blank" rel="noopener" class="hover:text-highlighted transition-colors">skilld</a>
        </div>
      </UContainer>
    </div>
  </footer>
</template>
