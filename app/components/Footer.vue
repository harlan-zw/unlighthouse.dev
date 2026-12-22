<script setup lang="ts">
import { toolCatalog } from '~~/shared/tool-catalog'
import { docsVersion, versionedDocPath } from '~~/utils/docs-version'

const route = useRoute()
const version = computed(() => docsVersion(route.path))

const docsLinks = computed(() => [
  { label: 'Getting Started', to: '/guide/getting-started/how-it-works' },
  { label: 'Installation', to: '/guide/getting-started/installation' },
  { label: 'GitHub Action', to: '/github-action', unversioned: true },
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
  { label: 'Lighthouse CI vs Unlighthouse', to: '/learn-lighthouse/lhci-vs-unlighthouse' },
  { label: 'Playwright', to: '/learn-lighthouse/playwright' },
  { label: 'Accessibility', to: '/learn-lighthouse/accessibility' },
  { label: 'SEO', to: '/learn-lighthouse/seo' },
  { label: 'Best Practices', to: '/learn-lighthouse/best-practices' },
  { label: 'PageSpeed Insights API', to: '/learn-lighthouse/pagespeed-insights-api' },
  { label: 'PageSpeed Insights vs Lighthouse', to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse' },
]

const footerToolLabels: Partial<Record<typeof toolCatalog[number]['id'], string>> = {
  'lighthouse-score-calculator': 'Performance Score Calculator',
  'lighthouse-report-viewer': 'Report Viewer',
  'bulk-pagespeed': 'Bulk PageSpeed',
}

const toolsLinks = toolCatalog.map(tool => ({
  label: footerToolLabels[tool.id] || tool.title,
  to: tool.to,
}))

const columns = computed(() => [
  {
    title: 'Docs',
    to: versionedDocPath('/guide/getting-started/how-it-works', version.value),
    links: [
      ...docsLinks.value,
      ...integrationsLinks.value,
    ],
    class: 'lg:col-span-2',
    split: false,
  },
  {
    title: 'Learn Lighthouse',
    to: '/learn-lighthouse',
    links: learnLinks,
    class: 'lg:col-span-4',
    split: true,
  },
  {
    title: 'Tools',
    to: '/tools',
    links: toolsLinks,
    class: 'lg:col-span-4',
    split: true,
  },
])

const projectLinks = [
  { label: 'GitHub', to: 'https://github.com/harlan-zw/unlighthouse' },
  { label: 'Discord', to: 'https://discord.com/invite/275mbubvgp' },
  { label: 'Sponsor', to: 'https://github.com/sponsors/harlan-zw' },
  { label: 'Agent Skill', to: 'https://skilld.dev/gh/harlan-zw/unlighthouse' },
  { label: 'llms.txt', to: '/llms.txt' },
  { label: 'gscdump', to: 'https://gscdump.com/?utm_source=unlighthouse&utm_medium=footer' },
  { label: 'skilld', to: 'https://skilld.dev' },
]

const copyrightYear = useState('footer-copyright-year', () => new Date().getFullYear())

const linkClass = 'inline-flex items-center min-h-11 lg:min-h-9 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-primary'
</script>

<template>
  <footer class="relative z-10 mx-auto max-w-(--ui-container) px-4 sm:px-6">
    <div class="border-t border-accented pt-10 pb-4">
      <div class="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <div class="flex items-center justify-between lg:col-span-2 lg:block">
          <Logo :size="28" class="lg:-mt-3" />
          <ColorModeButton verbose class="lg:mt-1 -mx-2.5 min-h-11 lg:min-h-9" />
        </div>
        <nav v-for="column in columns" :key="column.title" :aria-label="column.title" :class="column.class">
          <h2 class="text-sm font-semibold">
            <NuxtLink :to="column.to" class="text-highlighted hover:underline underline-offset-4" :class="linkClass">
              {{ column.title }}
            </NuxtLink>
          </h2>
          <ul class="mt-1 columns-2 gap-x-8 text-sm" :class="{ 'lg:columns-1': !column.split }">
            <li v-for="link in column.links" :key="link.to" class="break-inside-avoid">
              <NuxtLink :to="link.to" class="py-1 leading-snug text-muted hover:text-highlighted" :class="linkClass">
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
        </nav>
      </div>

      <div class="mt-10 pt-3 border-t border-default flex flex-wrap items-center justify-between gap-x-8 text-sm text-muted">
        <p class="py-2">
          © 2023-{{ copyrightYear }} Harlan Wilton,
          <!-- eslint-disable-next-line harlanzw/link-lowercase -->
          <a href="https://github.com/harlan-zw/unlighthouse/blob/main/LICENSE.md" class="hover:text-highlighted" :class="linkClass">MIT License</a>
        </p>
        <ul class="flex flex-wrap items-center gap-x-5">
          <li v-for="link in projectLinks" :key="link.label">
            <NuxtLink :to="link.to" external target="_blank" class="hover:text-highlighted" :class="linkClass">
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>
