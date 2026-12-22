// Core Web Vitals thresholds from web.dev
export const metricDefinitions = {
  lcp: {
    name: 'Largest Contentful Paint',
    abbr: 'LCP',
    unit: 'ms',
    good: 2500,
    poor: 4000,
    description: 'Measures loading performance. A good LCP should occur within 2.5 seconds.',
    learnMoreUrl: '/glossary/lcp',
    toolUrl: '/tools/lcp-finder',
  },
  cls: {
    name: 'Cumulative Layout Shift',
    abbr: 'CLS',
    unit: '',
    good: 0.1,
    poor: 0.25,
    description: 'Measures visual stability. A good CLS should be less than 0.1.',
    learnMoreUrl: '/learn-lighthouse/cls',
    toolUrl: '/tools/cls-debugger',
  },
  inp: {
    name: 'Interaction to Next Paint',
    abbr: 'INP',
    unit: 'ms',
    good: 200,
    poor: 500,
    description: 'Measures responsiveness. A good INP should be less than 200ms.',
    learnMoreUrl: '/glossary/inp',
    toolUrl: '/tools/inp-analyzer',
  },
  fcp: {
    name: 'First Contentful Paint',
    abbr: 'FCP',
    unit: 'ms',
    good: 1800,
    poor: 3000,
    description: 'Measures when first content appears. A good FCP should be under 1.8 seconds.',
    learnMoreUrl: '/glossary/fcp',
  },
  tbt: {
    name: 'Total Blocking Time',
    abbr: 'TBT',
    unit: 'ms',
    good: 200,
    poor: 600,
    description: 'Measures total time blocked by long tasks. A good TBT should be under 200ms.',
    learnMoreUrl: '/glossary/tbt',
  },
  si: {
    name: 'Speed Index',
    abbr: 'SI',
    unit: 'ms',
    good: 3400,
    poor: 5800,
    description: 'Measures how quickly content is visually displayed. A good SI should be under 3.4s.',
    learnMoreUrl: '/glossary/speed-index',
  },
  ttfb: {
    name: 'Time to First Byte',
    abbr: 'TTFB',
    unit: 'ms',
    good: 800,
    poor: 1800,
    description: 'Measures server response time. A good TTFB should be under 800ms.',
    learnMoreUrl: '/glossary/ttfb',
    toolUrl: '/tools/ttfb-checker',
  },
} as const

export type MetricKey = keyof typeof metricDefinitions
export type CruxRating = 'good' | 'needs-improvement' | 'poor'

export const cwvMetrics: MetricKey[] = ['lcp', 'cls', 'inp']
export const allMetrics: MetricKey[] = [
  'lcp',
  'cls',
  'inp',
  'fcp',
  'tbt',
  'si',
  'ttfb',
]

export function getMetricRating(metric: MetricKey, value: number): CruxRating {
  const def = metricDefinitions[metric]
  if (value <= def.good)
    return 'good'
  if (value <= def.poor)
    return 'needs-improvement'
  return 'poor'
}

export function formatCruxRatingLabel(rating: string | undefined): string {
  if (rating === 'good')
    return 'Good'
  if (rating === 'needs-improvement')
    return 'Needs improvement'
  if (rating === 'poor')
    return 'Poor'
  return 'Unknown'
}

export function formatCruxMetricValue(metric: MetricKey, value: number | undefined): string {
  if (value === undefined || value === null)
    return '-'
  if (metric === 'cls')
    return value.toFixed(2)
  if (value >= 1000)
    return `${(value / 1000).toFixed(1)}s`
  return `${Math.round(value)}ms`
}

export function getCruxRatingColor(rating: CruxRating): string {
  switch (rating) {
    case 'good':
      return 'text-emerald-700 dark:text-emerald-400'
    case 'needs-improvement':
      return 'text-amber-700 dark:text-amber-400'
    case 'poor':
      return 'text-rose-700 dark:text-rose-400'
    default:
      return 'text-muted'
  }
}

export function getCruxRatingBgColor(rating: CruxRating): string {
  switch (rating) {
    case 'good':
      return 'bg-emerald-500'
    case 'needs-improvement':
      return 'bg-amber-500'
    case 'poor':
      return 'bg-rose-500'
    default:
      return 'bg-zinc-500'
  }
}

export function getCruxRatingIcon(rating: CruxRating): string {
  switch (rating) {
    case 'good':
      return 'i-carbon-checkmark-outline'
    case 'needs-improvement':
      return 'i-carbon-warning'
    case 'poor':
      return 'i-carbon-close-outline'
    default:
      return 'i-carbon-help'
  }
}

export function calculateTrendPercentage(current: number | undefined, previous: number | undefined): number | null {
  if (!previous || previous === 0 || !current)
    return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

// Lighthouse-style rating color maps (bg, border, text, badge) for tool pages
export const ratingColors = {
  'unknown': {
    bg: 'bg-muted/60',
    border: 'border-default',
    text: 'text-muted',
    badge: 'bg-zinc-400',
  },
  'good': {
    bg: 'bg-emerald-500/8',
    border: 'border-emerald-500/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    badge: 'bg-emerald-500',
  },
  'needs-improvement': {
    bg: 'bg-amber-500/8',
    border: 'border-amber-500/30',
    text: 'text-amber-700 dark:text-amber-400',
    badge: 'bg-amber-500',
  },
  'poor': {
    bg: 'bg-rose-500/8',
    border: 'border-rose-500/30',
    text: 'text-rose-700 dark:text-rose-400',
    badge: 'bg-rose-500',
  },
} as const

export function getRatingIcon(rating: string) {
  if (rating === 'good')
    return 'i-carbon-checkmark-filled'
  if (rating === 'needs-improvement')
    return 'i-carbon-warning-filled'
  if (rating === 'unknown')
    return 'i-carbon-help'
  return 'i-carbon-close-filled'
}

export function getScoreColor(score: number | null) {
  if (score === null)
    return 'text-muted'
  if (score >= 90)
    return 'text-emerald-700 dark:text-emerald-400'
  if (score >= 50)
    return 'text-amber-700 dark:text-amber-400'
  return 'text-rose-700 dark:text-rose-400'
}

export function getScoreBg(score: number | null) {
  if (score === null)
    return 'bg-accented'
  if (score >= 90)
    return 'bg-emerald-500'
  if (score >= 50)
    return 'bg-amber-500'
  return 'bg-rose-500'
}

export function getScoreRing(score: number | null) {
  if (score === null)
    return 'ring-zinc-300 dark:ring-zinc-700'
  if (score >= 90)
    return 'ring-emerald-500/30'
  if (score >= 50)
    return 'ring-amber-500/30'
  return 'ring-rose-500/30'
}

export function getRatingColor(rating: string | undefined) {
  if (!rating)
    return 'text-muted'
  if (rating === 'good')
    return 'text-emerald-700 dark:text-emerald-400'
  if (rating === 'needs-improvement')
    return 'text-amber-700 dark:text-amber-400'
  return 'text-rose-700 dark:text-rose-400'
}

export function getRatingDot(rating: string | undefined) {
  if (!rating)
    return 'bg-zinc-400'
  if (rating === 'good')
    return 'bg-emerald-500'
  if (rating === 'needs-improvement')
    return 'bg-amber-500'
  return 'bg-rose-500'
}
