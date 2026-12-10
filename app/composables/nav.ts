// Left side: Simple "Get Started" link (docs submenu handles pillars)
export const productMenu = computed(() => [
  {
    label: 'Get Started',
    title: 'Get Started',
    icon: 'i-ph:book-open-duotone',
    to: '/guide/getting-started/installation',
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
    children: [
      {
        label: 'Bulk PageSpeed',
        title: 'Bulk PageSpeed Test',
        icon: 'i-heroicons-squares-2x2',
        to: '/tools/bulk-pagespeed',
      },
      {
        label: 'CWV Checker',
        title: 'Core Web Vitals Checker',
        icon: 'i-heroicons-chart-pie',
        to: '/tools/cwv-checker',
      },
      {
        label: 'CWV History',
        title: 'Core Web Vitals History',
        icon: 'i-heroicons-chart-bar',
        to: '/tools/cwv-history',
      },
      {
        label: 'Performance Score Calculator',
        title: 'Performance Score Calculator',
        icon: 'i-heroicons-calculator',
        to: '/tools/lighthouse-score-calculator',
      },
      {
        label: 'LCP Finder',
        title: 'LCP Element Finder',
        icon: 'i-heroicons-photo',
        to: '/tools/lcp-finder',
      },
      {
        label: 'INP Analyzer',
        title: 'INP Analyzer',
        icon: 'i-heroicons-cursor-arrow-rays',
        to: '/tools/inp-analyzer',
      },
      {
        label: 'CLS Debugger',
        title: 'CLS Debugger',
        icon: 'i-heroicons-arrows-pointing-out',
        to: '/tools/cls-debugger',
      },
      {
        label: 'PSI Performance',
        title: 'PageSpeed Insights Performance',
        icon: 'i-heroicons-chart-bar',
        to: '/tools/pagespeed-insights-performance',
      },
      {
        label: 'Report Viewer',
        title: 'Lighthouse Report Viewer',
        icon: 'i-heroicons-document-chart-bar',
        to: '/tools/lighthouse-report-viewer',
      },
      {
        label: 'HAR Viewer',
        title: 'HAR File Viewer',
        icon: 'i-heroicons-document-magnifying-glass',
        to: '/tools/har-viewer',
      },
      {
        label: 'JSON Size',
        title: 'JSON Size Analyzer',
        icon: 'i-heroicons-code-bracket-square',
        to: '/tools/json-size',
      },
      {
        label: 'Page Size',
        title: 'Page Size Checker',
        icon: 'i-heroicons-scale',
        to: '/tools/page-size',
      },
    ],
  },
])

// Combined for mobile
export const menu = computed(() => [
  ...productMenu.value,
  ...resourcesMenu.value,
])
