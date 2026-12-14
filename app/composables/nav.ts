import { toolCatalog } from '~~/shared/tool-catalog'

const navToolLabels: Partial<Record<typeof toolCatalog[number]['id'], string>> = {
  'bulk-pagespeed': 'Bulk PageSpeed',
  'cwv-check': 'CWV Checker',
  'cwv-history': 'CWV History',
  'cwv-compare': 'CWV Compare',
  'ttfb-checker': 'TTFB Checker',
  'lighthouse-score-calculator': 'Performance Score Calculator',
  'lighthouse-report-viewer': 'Report Viewer',
  'lcp': 'LCP Finder',
  'pagespeed-insights': 'PSI Performance',
  'har-viewer': 'HAR Viewer',
  'json-size': 'JSON Size',
  'page-size': 'Page Size',
}

// Left side: Simple "Get Started" link (docs submenu handles pillars)
export const productMenu = computed(() => [
  {
    label: 'Get Started',
    title: 'Get Started',
    icon: 'i-ph:book-open-duotone',
    to: '/guide/getting-started/installation',
  },
  {
    label: 'Releases',
    title: 'Releases',
    icon: 'i-ph:tag-duotone',
    to: '/releases',
  },
])

// Right side: General tools and learning resources
export const resourcesMenu = computed(() => [
  {
    label: 'Learn',
    title: 'Learn',
    icon: 'i-heroicons-academic-cap',
    to: '/learn-lighthouse',
    children: [
      {
        label: 'Core Web Vitals',
        title: 'Core Web Vitals',
        icon: 'i-carbon-chart-pie',
        to: '/learn-lighthouse/core-web-vitals',
      },
      {
        label: 'LCP',
        title: 'LCP',
        icon: 'i-carbon-image',
        to: '/learn-lighthouse/lcp',
      },
      {
        label: 'CLS',
        title: 'CLS',
        icon: 'i-carbon-maximize',
        to: '/learn-lighthouse/cls',
      },
      {
        label: 'INP',
        title: 'INP',
        icon: 'i-carbon-cursor-1',
        to: '/learn-lighthouse/inp',
      },
      {
        label: 'Accessibility',
        title: 'Accessibility',
        icon: 'i-carbon-view',
        to: '/learn-lighthouse/accessibility',
      },
      {
        label: 'SEO',
        title: 'SEO',
        icon: 'i-carbon-search',
        to: '/learn-lighthouse/seo',
      },
      {
        label: 'Best Practices',
        title: 'Best Practices',
        icon: 'i-carbon-checkmark-outline',
        to: '/learn-lighthouse/best-practices',
      },
      {
        label: 'Lighthouse CLI',
        title: 'Lighthouse CLI',
        icon: 'i-carbon-terminal',
        to: '/learn-lighthouse/lighthouse-cli',
      },
      {
        label: 'Lighthouse CI',
        title: 'Lighthouse CI',
        icon: 'i-carbon-flow',
        to: '/learn-lighthouse/lighthouse-ci',
      },
      {
        label: 'Playwright',
        title: 'Lighthouse with Playwright',
        icon: 'i-carbon-bot',
        to: '/learn-lighthouse/playwright',
      },
      {
        label: 'PageSpeed Insights API',
        title: 'PageSpeed Insights API',
        icon: 'i-carbon-code',
        to: '/learn-lighthouse/pagespeed-insights-api',
      },
      {
        label: 'Bulk Testing',
        title: 'Bulk Lighthouse Testing',
        icon: 'i-carbon-grid',
        to: '/learn-lighthouse/bulk-lighthouse-testing',
      },
      {
        label: 'LHCI vs Unlighthouse',
        title: 'Lighthouse CI vs Unlighthouse',
        icon: 'i-carbon-compare',
        to: '/learn-lighthouse/lhci-vs-unlighthouse',
      },
      {
        label: 'PSI vs Lighthouse',
        title: 'PageSpeed Insights vs Lighthouse',
        icon: 'i-carbon-compare',
        to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse',
      },
      {
        label: 'GTmetrix Alternatives',
        title: 'GTmetrix Alternatives',
        icon: 'i-carbon-arrows-horizontal',
        to: '/learn-lighthouse/gtmetrix-alternatives',
      },
      {
        label: 'PSI Alternatives',
        title: 'PageSpeed Insights Alternatives',
        icon: 'i-carbon-switcher',
        to: '/learn-lighthouse/pagespeed-insights-alternatives',
      },
      {
        label: 'AI Agents & MCP',
        title: 'AI Agents & MCP',
        icon: 'i-carbon-bot',
        to: '/learn-lighthouse/ai-agent-lighthouse-mcp',
      },
    ],
  },
  {
    label: 'Tools',
    title: 'Tools',
    icon: 'i-heroicons-wrench-screwdriver',
    to: '/tools',
    children: toolCatalog.map(tool => ({
      label: navToolLabels[tool.id] || tool.title,
      title: tool.title,
      icon: tool.icon,
      to: tool.to,
    })),
  },
])

// Combined for mobile
export const menu = computed(() => [
  ...productMenu.value,
  ...resourcesMenu.value,
])
