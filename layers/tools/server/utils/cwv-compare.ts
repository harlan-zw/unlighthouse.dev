export const CWV_COMPARE_METRICS = ['lcp', 'cls', 'inp', 'fcp', 'ttfb'] as const

export type CwvCompareMetric = typeof CWV_COMPARE_METRICS[number]

export const CWV_GOOD_THRESHOLDS: Record<CwvCompareMetric, number> = {
  lcp: 2500,
  cls: 0.1,
  inp: 200,
  fcp: 1800,
  ttfb: 800,
}

/** Penalty ratio applied when a site is missing a metric in overall tiebreaking. */
const MISSING_METRIC_RATIO_PENALTY = 10

export interface CwvComparableSite {
  url: string
  hasData: boolean
  cwvScore: number
  current: Partial<Record<CwvCompareMetric, { p75: number } | undefined>> | null
}

/**
 * Sum each available metric's ratio against its Good threshold (`value / goodThreshold`).
 * Lower is better, and every metric contributes on the same dimensionless scale so
 * millisecond metrics (LCP, FCP, TTFB) never drown out CLS.
 */
export function computeNormalizedCwvScore(current: CwvComparableSite['current']): number {
  return CWV_COMPARE_METRICS.reduce((sum, metric) => {
    const val = current?.[metric]?.p75
    if (typeof val !== 'number' || !Number.isFinite(val))
      return sum + MISSING_METRIC_RATIO_PENALTY
    return sum + (val / CWV_GOOD_THRESHOLDS[metric])
  }, 0)
}

export function pickCwvCompareWinners(comparisons: readonly CwvComparableSite[]): {
  lcp: string | null
  cls: string | null
  inp: string | null
  fcp: string | null
  ttfb: string | null
  overall: string | null
} {
  const winners = {
    lcp: null as string | null,
    cls: null as string | null,
    inp: null as string | null,
    fcp: null as string | null,
    ttfb: null as string | null,
    overall: null as string | null,
  }

  for (const metric of CWV_COMPARE_METRICS) {
    let bestValue = Number.POSITIVE_INFINITY
    let bestUrl: string | null = null

    for (const comp of comparisons) {
      const value = comp.current?.[metric]?.p75
      if (value !== undefined && value < bestValue) {
        bestValue = value
        bestUrl = comp.url
      }
    }

    winners[metric] = bestUrl
  }

  const withData = comparisons.filter(c => c.hasData)
  if (withData.length > 0) {
    const sorted = [...withData].sort((a, b) => {
      if (b.cwvScore !== a.cwvScore)
        return b.cwvScore - a.cwvScore
      return computeNormalizedCwvScore(a.current) - computeNormalizedCwvScore(b.current)
    })
    winners.overall = sorted[0]?.url || null
  }

  return winners
}
