import type { FieldAssessment, FieldSource } from '~~/shared/field-assessment'
import type { CrUXCurrentResult } from '../../utils/crux'
import type { MetricRating } from '../../utils/web-vitals'
import { defineEventHandler } from 'h3'
import { assessFieldCoreWebVitals } from '~~/shared/field-assessment'
import { trackToolUsage } from '#server/utils/analytics'
import { assertPublicUrl } from '#server/utils/public-fetch'
import { checkCruxLookupBudget, checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { fetchCrUXCurrent, normalizeCruxCurrent } from '../../utils/crux'
import { parseBulkUrlInput, readJsonBodyCapped } from '../../utils/request-body'
import { getRating } from '../../utils/web-vitals'

export interface BulkCwvMetric {
  p75: number
  displayValue: string
  rating: MetricRating
  histogram: { good: number, needsImprovement: number, poor: number }
}

export interface BulkCwvRow {
  url: string
  hasData: boolean
  scope: 'url' | 'origin' | null
  source: FieldSource | null
  lcp: BulkCwvMetric | null
  inp: BulkCwvMetric | null
  cls: BulkCwvMetric | null
  assessment: FieldAssessment
  error?: string
}

export interface BulkCwvResponse {
  formFactor: 'PHONE' | 'DESKTOP'
  device: 'mobile' | 'desktop'
  collectionPeriod: { start: string, end: string } | null
  results: BulkCwvRow[]
  summary: {
    total: number
    withData: number
    passedCount: number
    failedCount: number
    unavailableCount: number
    urlScopeCount: number
    originScopeCount: number
  }
}

const MAX_BODY_BYTES = 32 * 1024
const MAX_URLS = 10
const CONCURRENCY = 3

function formatBulkValue(metric: 'lcp' | 'inp' | 'cls', value: number): string {
  if (metric === 'cls')
    return value.toFixed(2)
  if (value >= 1000)
    return `${(value / 1000).toFixed(1)} s`
  return `${Math.round(value)} ms`
}

function toBulkMetric(
  metric: 'lcp' | 'inp' | 'cls',
  raw: { p75: number, good: number, needsImprovement: number, poor: number } | undefined,
): BulkCwvMetric | null {
  if (!raw)
    return null
  return {
    p75: raw.p75,
    displayValue: formatBulkValue(metric, raw.p75),
    rating: getRating(raw.p75, metric),
    histogram: {
      good: Math.round(raw.good * 100),
      needsImprovement: Math.round(raw.needsImprovement * 100),
      poor: Math.round(raw.poor * 100),
    },
  }
}

export default defineEventHandler(async (event): Promise<BulkCwvResponse> => {
  await checkFreeToolRateLimit(event)

  const body = await readJsonBodyCapped(event, MAX_BODY_BYTES)
  const urls = parseBulkUrlInput(body, MAX_URLS)

  const formFactor: 'PHONE' | 'DESKTOP' = body.formFactor === 'DESKTOP'
    ? 'DESKTOP'
    : 'PHONE'
  const device = formFactor === 'DESKTOP'
    ? 'desktop'
    : 'mobile'

  await trackToolUsage(event, 'bulk-core-web-vitals', 'use', { resultCount: urls.length })

  const results: BulkCwvRow[] = Array.from({ length: urls.length })
  const originCache = new Map<string, Promise<{ record: CrUXCurrentResult } | null>>()
  let cursor = 0
  let aborted = false

  function fetchOriginFallback(originUrl: string): Promise<{ record: CrUXCurrentResult } | null> {
    const existing = originCache.get(originUrl)
    if (existing)
      return existing
    const pending = (async () => {
      await checkCruxLookupBudget(event, 1)
      return fetchCrUXCurrent(event, originUrl, 'origin', formFactor)
    })()
    originCache.set(originUrl, pending)
    return pending
  }

  async function worker() {
    while (!aborted && cursor < urls.length) {
      const idx = cursor++
      const targetUrl = urls[idx]!

      let parsedUrl: URL
      try {
        parsedUrl = assertPublicUrl(targetUrl)
      }
      catch (err) {
        results[idx] = {
          url: targetUrl,
          hasData: false,
          scope: null,
          source: null,
          lcp: null,
          inp: null,
          cls: null,
          assessment: assessFieldCoreWebVitals({}),
          error: err instanceof Error
            ? err.message
            : 'Invalid or non-public URL.',
        }
        continue
      }

      const canonicalUrl = parsedUrl.toString()

      // Prefer URL-level CrUX field data and fall back to origin-level data.
      // Charge every upstream CrUX lookup against the shared and per-IP CrUX budgets.
      let record: { record: CrUXCurrentResult } | null
      try {
        await checkCruxLookupBudget(event, 1)
        record = await fetchCrUXCurrent(event, canonicalUrl, 'url', formFactor)
        if (!record)
          record = await fetchOriginFallback(parsedUrl.origin)
      }
      catch (err) {
        aborted = true
        throw err
      }

      if (!record?.record) {
        results[idx] = {
          url: canonicalUrl,
          hasData: false,
          scope: null,
          source: null,
          lcp: null,
          inp: null,
          cls: null,
          assessment: assessFieldCoreWebVitals({}),
        }
        continue
      }

      const normalized = normalizeCruxCurrent(record.record)
      const scope: 'url' | 'origin' = record.record.key.url
        ? 'url'
        : 'origin'
      const sourceUrl = record.record.key.url || record.record.key.origin || canonicalUrl
      const lcp = toBulkMetric('lcp', normalized.lcp)
      const inp = toBulkMetric('inp', normalized.inp)
      const cls = toBulkMetric('cls', normalized.cls)
      const assessment = assessFieldCoreWebVitals({
        lcp: lcp?.p75,
        cls: cls?.p75,
        inp: inp?.p75,
      })

      results[idx] = {
        url: canonicalUrl,
        hasData: Boolean(lcp || inp || cls),
        scope,
        source: {
          provider: 'CrUX',
          scope,
          url: sourceUrl,
          device,
          collectionPeriod: {
            _tag: 'Dates',
            start: normalized.collectionStart,
            end: normalized.collectionEnd,
          },
        },
        lcp,
        inp,
        cls,
        assessment,
      }
    }
  }

  await Promise.all(Array.from({
    length: Math.min(CONCURRENCY, urls.length),
  }, () => worker()))

  const firstWithPeriod = results.find(r => r.source?.collectionPeriod._tag === 'Dates')
  const collectionPeriod = firstWithPeriod?.source?.collectionPeriod._tag === 'Dates'
    ? {
        start: firstWithPeriod.source.collectionPeriod.start,
        end: firstWithPeriod.source.collectionPeriod.end,
      }
    : null

  return {
    formFactor,
    device,
    collectionPeriod,
    results,
    summary: {
      total: results.length,
      withData: results.filter(r => r.hasData).length,
      passedCount: results.filter(r => r.assessment._tag === 'Passed').length,
      failedCount: results.filter(r => r.assessment._tag === 'Failed').length,
      unavailableCount: results.filter(r => r.assessment._tag === 'Unavailable').length,
      urlScopeCount: results.filter(r => r.scope === 'url').length,
      originScopeCount: results.filter(r => r.scope === 'origin').length,
    },
  }
})
