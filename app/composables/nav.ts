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
  'har-viewer': 'HAR Analyzer',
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
        icon: 'i-heroicons-chart-pie',
        to: '/learn-lighthouse/core-web-vitals',
      },
      {
        label: 'LCP',
        title: 'LCP',
        icon: 'i-heroicons-photo',
        to: '/learn-lighthouse/lcp',
      },
      {
        label: 'CLS',
        title: 'CLS',
        icon: 'i-heroicons-arrows-pointing-out',
        to: '/learn-lighthouse/cls',
      },
      {
        label: 'INP',
        title: 'INP',
        icon: 'i-heroicons-cursor-arrow-rays',
        to: '/learn-lighthouse/inp',
      },
      {
        label: 'Accessibility',
        title: 'Accessibility',
        icon: 'i-heroicons-eye',
        to: '/learn-lighthouse/accessibility',
      },
      {
        label: 'SEO',
        title: 'SEO',
        icon: 'i-heroicons-magnifying-glass',
        to: '/learn-lighthouse/seo',
      },
      {
        label: 'Best Practices',
        title: 'Best Practices',
        icon: 'i-heroicons-shield-check',
        to: '/learn-lighthouse/best-practices',
      },
      {
        label: 'Lighthouse CI',
        title: 'Lighthouse CI',
        icon: 'i-heroicons-play-circle',
        to: '/learn-lighthouse/lighthouse-ci',
      },
      {
        label: 'LHCI vs Unlighthouse',
        title: 'Lighthouse CI vs Unlighthouse',
        icon: 'i-heroicons-scale',
        to: '/learn-lighthouse/lhci-vs-unlighthouse',
      },
      {
        label: 'PSI API',
        title: 'PageSpeed Insights API',
        icon: 'i-heroicons-code-bracket',
        to: '/learn-lighthouse/pagespeed-insights-api',
      },
      {
        label: 'PSI vs Lighthouse',
        title: 'PageSpeed Insights vs Lighthouse',
        icon: 'i-heroicons-scale',
        to: '/learn-lighthouse/pagespeed-insights-vs-lighthouse',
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
