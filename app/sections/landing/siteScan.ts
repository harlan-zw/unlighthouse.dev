import scan from './site-scan.json'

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

// `scripts/update-site-scan.ts` writes these figures from the demo report.
export const SITE_SCAN = {
  scannedOn: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(scan.scannedAt)),
  seconds: scan.seconds,
  overallScore: scan.overallScore,
  chromePages: scan.chromePages,
  staticMedianMs: scan.staticMedianMs,
}

export const SCANNED_PAGES: readonly ScannedPage[] = (scan.pages as [string, number, number, number, number, number][])
  .map(([path, agentic, accessibility, performance, bestPractices, seo]) => ({
    path,
    scores: {
      'agentic-browsing': agentic,
      accessibility,
      performance,
      'best-practices': bestPractices,
      seo,
    },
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
