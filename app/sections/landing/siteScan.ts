export type ScoreCategoryId = 'agentic-browsing' | 'accessibility' | 'performance' | 'best-practices' | 'seo'

export interface ScoreCategory {
  id: ScoreCategoryId
  label: string
  inText: string
  meaning: string
  color: string
}

export interface ScannedPage {
  path: string
  scores: Record<ScoreCategoryId, number>
}

export const PASSING_SCORE = 90

// Same order as the five sparks of the logo, from left to right.
export const SCORE_CATEGORIES: readonly ScoreCategory[] = [
  {
    id: 'agentic-browsing',
    label: 'Agentic browsing',
    inText: 'agentic browsing',
    meaning: 'Can AI agents read and use the page?',
    color: 'var(--ul-spark-anchor)',
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    inText: 'accessibility',
    meaning: 'Can people use the page with a keyboard or screen reader?',
    color: 'var(--ul-spark-cyan)',
  },
  {
    id: 'performance',
    label: 'Performance',
    inText: 'performance',
    meaning: 'Does the page load quickly? Scores vary between runs.',
    color: 'var(--ul-spark-emerald)',
  },
  {
    id: 'best-practices',
    label: 'Best practices',
    inText: 'best practices',
    meaning: 'Does the page follow current web and security standards?',
    color: 'var(--ul-spark-amber)',
  },
  {
    id: 'seo',
    label: 'SEO',
    inText: 'SEO',
    meaning: 'Can search engines crawl and understand the page?',
    color: 'var(--ul-spark-coral)',
  },
]

// Copied from the demo.unlighthouse.dev payload: page~performance~accessibility~seo. Omitted scores are 100.
export const SITE_SCAN = {
  scannedOn: '14 December 2026',
  seconds: 18,
  overallScore: 97,
  chromePages: 3,
  staticMedianMs: 13,
} as const

const SCANNED_SECTIONS: readonly (readonly [prefix: string, pages: string])[] = [
  ['', '~85~97~100 api-doc~83 glossary~98 integration-deprecations~94 learn-lighthouse~99~96~100 releases~97 tools~98'],
  ['/api-doc', 'config~82'],
  ['/glossary', 'cls~94 fcp~94 inp~94 lcp~94 speed-index~94 tbt~94 ttfb~94 tti~94'],
  ['/guide/getting-started', 'how-it-works~94 installation~94 integrations~94'],
  ['/guide/guides', 'authentication~93 chrome-dependency~94 common-errors~94 config~93 debugging~93 device~94 docker~94 dynamic-sampling~94 generating-static-reports~92 lighthouse~94 puppeteer~94 route-definitions~94 url-discovery~94'],
  ['/guide/recipes', 'client~94 improving-accuracy~94 large-sites~94 spa~94'],
  ['/integrations', 'ci~93 cli~94 nuxt~94 vite~94 webpack~94'],
  ['/learn-lighthouse', 'accessibility~94 ai-agent-lighthouse-mcp~94 best-practices~94 bulk-lighthouse-testing~93 cls~94 core-web-vitals~94 gtmetrix-alternatives~94 inp~94 lcp~94 lhci-vs-unlighthouse~94 lighthouse-ci~94 lighthouse-cli~94 pagespeed-insights-alternatives~94 pagespeed-insights-api~94 pagespeed-insights-vs-lighthouse~93 playwright~87~97~100 seo~94'],
  ['/learn-lighthouse/accessibility', 'aria-hidden-focus~94 aria-required-attr~94 aria-valid-attr~94 button-name~94 bypass~94 color-contrast~94 document-title~93 frame-title~94 heading-order~93 html-has-lang~93 image-alt~94 label~93 link-name~94 meta-viewport~94 tabindex~94 target-size~94'],
  ['/learn-lighthouse/best-practices', 'bf-cache~94 charset~94 deprecations~94 doctype~94 errors-in-console~94 geolocation-on-start~94 image-aspect-ratio~93 image-size-responsive~93 inspector-issues~93 is-on-https~94 notification-on-start~93 paste-preventing-inputs~94 redirects-http~94'],
  ['/learn-lighthouse/cls', 'ads-embeds-iframes~92 animations-transitions~92 dynamic-content-injection~90 layout-shifts~92 unsized-images~93 web-fonts-causing-foit~94'],
  ['/learn-lighthouse/inp', 'dom-size~91 event-handler-delays~92 heavy-dom-operations~93 hydration-issues~92 long-running-javascript~92 third-party-scripts~93 total-blocking-time~92'],
  ['/learn-lighthouse/lcp', 'best-practices-2026~92 client-side-rendering~94 large-images~87 lazy-loading-above-fold~94 lcp-lazy-loaded~83 prioritize-lcp-image~82 redirects~83 render-blocking-resources~83 resource-load-delay~83 slow-server-response~83 total-byte-weight~83 unminified-javascript~83 unused-javascript~87'],
  ['/learn-lighthouse/lighthouse-ci', 'budgets~85 configuration~86 github-actions~87 gitlab-ci~87 server~87 troubleshooting~87'],
  ['/learn-lighthouse/pagespeed-insights-api', 'bulk-testing~87 get-api-key~94 node-example~87 python-example~87 rate-limits~87'],
  ['/learn-lighthouse/playwright', 'authentication~87 ci-cd~87 troubleshooting~82'],
  ['/learn-lighthouse/seo', 'canonical~83 crawlable-anchors~83 hreflang~83 http-status-code~83 is-crawlable~83 link-text~84 meta-description~83 robots-txt~94'],
  ['/tools', 'basic-auth-generator~98 bulk-core-web-vitals~94 bulk-pagespeed~94 cls-debugger~94 cwv-checker~94 cwv-compare~94 cwv-history~94 har-viewer~94 http-status-checker~94 http3-checker~94 inp-analyzer~94 json-size~98 lcp-finder~94 lighthouse-report-viewer~94 lighthouse-score-calculator~94 page-size~94 pagespeed-insights-performance~94 redirect-checker~94 ttfb-checker~94'],
  ['/v1/api-doc', 'config~94~100~66'],
  ['/v1', 'architecture~93 self-host-cloudflare~94'],
  ['/v1/guide/getting-started', 'how-it-works~94~100~66 installation~94~100~66 integrations~94~100~66'],
  ['/v1/guide/guides', 'authentication~83~100~66 chrome-dependency~94~100~66 common-errors~94~100~66 config~94~100~66 debugging~94~100~66 device~94~100~66 docker~94~100~66 dynamic-sampling~94~100~66 generating-static-reports~94~100~66 lighthouse~84~100~66 migrating-to-v1~83 puppeteer~94~100~66 route-definitions~94~100~66 url-discovery~94~100~66'],
  ['/v1/guide/recipes', 'client~94~100~66 improving-accuracy~94~100~66 large-sites~94~100~66 spa~94~100~66'],
  ['/v1/integrations', 'ci~94~100~66 cli~94~100~66 mcp~94 self-hosted~83'],
]

export const SCANNED_PAGES: readonly ScannedPage[] = SCANNED_SECTIONS.flatMap(([prefix, pages]) =>
  pages.split(' ').map((page) => {
    const [slug = '', performance, accessibility = '100', seo = '100'] = page.split('~')
    return {
      path: `${prefix}/${slug}`,
      scores: {
        'agentic-browsing': 100,
        'accessibility': Number(accessibility),
        'performance': Number(performance),
        'best-practices': 100,
        'seo': Number(seo),
      },
    }
  }))

export function pagesBelow(category: ScoreCategoryId, score: number): number {
  return SCANNED_PAGES.filter(page => page.scores[category] < score).length
}

/** Indexes into `SCANNED_PAGES`, lowest score first. Pages with the same score keep their order. */
export function lowestPages(category: ScoreCategoryId, count: number): number[] {
  return SCANNED_PAGES
    .map((page, index) => ({ index, score: page.scores[category] }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, count)
    .map(({ index }) => index)
}
