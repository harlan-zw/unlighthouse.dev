import type { H3Event } from 'h3'
import type { RiplhPreviewNeedsBrowser } from '~~/shared/riplh-preview'
import type { PSIResult } from '#server/utils/psi'
import { createError, createEventStream, defineHandler, readBody } from 'h3'
import { trackToolUsage } from '#server/utils/analytics'
import { fetchPSI } from '#server/utils/psi'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { createBatchRiplhAuditor, runRiplhPreview } from '../../utils/riplh'
import { normalizeUrl } from '../../utils/url'

export interface BulkPSIResult {
  url: string
  status: 'queued' | 'processing' | 'success' | 'error'
  source?: 'riplh' | 'psi'
  performance: number | null
  lcp: MetricResult | null
  cls: MetricResult | null
  fcp: MetricResult | null
  tbt: MetricResult | null
  si: MetricResult | null
  ttfb?: MetricResult | null
  needsBrowser?: RiplhPreviewNeedsBrowser
  psiWarning?: string
  error?: string
}

interface MetricResult {
  value: number
  displayValue: string
  rating: 'good' | 'needs-improvement' | 'poor'
}

const MAX_URLS = 10
// PageSpeed Insights takes 20 to 40 seconds per URL, so a full batch at three
// at a time is roughly two minutes of waiting. Both thumbs-down this tool has
// collected were full batches; both thumbs-up were one and four URLs.
const CONCURRENCY = 5

function getMetricRating(score: number): 'good' | 'needs-improvement' | 'poor' {
  if (score >= 0.9)
    return 'good'
  if (score >= 0.5)
    return 'needs-improvement'
  return 'poor'
}

function extractMetric(audits: PSIResult['lighthouseResult']['audits'], id: string): MetricResult | null {
  const audit = audits[id]
  if (!audit || audit.score === null)
    return null

  return {
    value: audit.numericValue || 0,
    displayValue: audit.displayValue || '',
    rating: getMetricRating(audit.score),
  }
}

function getErrorMessage(error: unknown, url: string) {
  const err = error as {
    status?: number
    statusCode?: number
    statusMessage?: string
    message?: string
    data?: { error?: { message?: string }, message?: string }
  }
  const status = err.status || err.statusCode
  const message = err.data?.error?.message || err.data?.message || err.statusMessage || err.message

  if (status === 429)
    return 'PageSpeed Insights rate limit reached. Retry later or test fewer URLs.'
  if (status === 400 && message)
    return `PageSpeed Insights rejected this URL: ${message}`
  if (status && message)
    return `PageSpeed Insights returned ${status}: ${message}`
  if (message)
    return message
  return `Failed to analyze ${url}`
}

async function processSingleUrl(
  event: H3Event,
  url: string,
  strategy: 'mobile' | 'desktop',
  fallbackTtfb?: MetricResult | null,
): Promise<BulkPSIResult> {
  const result = await fetchPSI(event, url, strategy)
  if (!result) {
    throw createError({ statusCode: 500, message: `Failed to fetch results for ${url}` })
  }
  const audits = result.lighthouseResult.audits
  const performanceScore = result.lighthouseResult.categories.performance?.score

  return {
    url,
    status: 'success',
    source: 'psi',
    performance: performanceScore !== undefined
      ? Math.round(performanceScore * 100)
      : null,
    lcp: extractMetric(audits, 'largest-contentful-paint'),
    cls: extractMetric(audits, 'cumulative-layout-shift'),
    fcp: extractMetric(audits, 'first-contentful-paint'),
    tbt: extractMetric(audits, 'total-blocking-time'),
    si: extractMetric(audits, 'speed-index'),
    ttfb: extractMetric(audits, 'server-response-time') ?? fallbackTtfb ?? null,
  }
}

export default defineHandler(async (event) => {
  await checkFreeToolRateLimit(event)

  const body = await readBody<{
    urls: string[]
    device?: 'mobile' | 'desktop'
  }>(event)

  if (!body?.urls || !Array.isArray(body.urls)) {
    throw createError({ statusCode: 400, message: 'URLs array is required' })
  }

  // Normalize and dedupe URLs
  const urls = [
    ...new Set(
      body.urls
        .map(u => typeof u === 'string'
          ? u.trim()
          : '')
        .filter(u => u.length > 0)
        .slice(0, MAX_URLS)
        .map(normalizeUrl),
    ),
  ]

  if (urls.length === 0) {
    throw createError({ statusCode: 400, message: 'At least one valid URL is required' })
  }

  const strategy = body.device === 'desktop'
    ? 'desktop'
    : 'mobile'

  await trackToolUsage(event, 'bulk-pagespeed', 'use')

  const stream = createEventStream(event)
  const sendEvent = (data: unknown) => stream.push(JSON.stringify(data))

  // Initialize all URLs as queued
  const results: BulkPSIResult[] = urls.map(url => ({
    url,
    status: 'queued' as const,
    performance: null,
    lcp: null,
    cls: null,
    fcp: null,
    tbt: null,
    si: null,
    ttfb: null,
  }))
  const previews = Array.from<BulkPSIResult | null>({ length: urls.length }).fill(null)

  let closed = false
  const previewQueue = [...urls]
  const psiQueue = [...urls]
  stream.onClosed(() => {
    closed = true
    previewQueue.length = 0
    psiQueue.length = 0
  })

  const batchAuditor = createBatchRiplhAuditor()

  async function processNextPreview(): Promise<void> {
    if (closed || previewQueue.length === 0)
      return

    const url = previewQueue.shift()!
    const idx = urls.indexOf(url)

    const preview = await runRiplhPreview(url, strategy, batchAuditor).catch((error) => {
      // Stage 1 preview is best-effort; Stage 2 PSI still runs for every URL.
      console.warn(`[bulk-pagespeed] Fast riplh preview failed for ${url}`, error)
      return null
    })
    if (preview && !closed) {
      const previewRow: BulkPSIResult = {
        url,
        status: 'processing',
        source: 'riplh',
        performance: preview.performanceScore,
        lcp: preview.metrics.lcp
          ? {
              value: preview.metrics.lcp.value,
              displayValue: preview.metrics.lcp.displayValue,
              rating: preview.metrics.lcp.rating,
            }
          : null,
        cls: null,
        fcp: preview.metrics.fcp
          ? {
              value: preview.metrics.fcp.value,
              displayValue: preview.metrics.fcp.displayValue,
              rating: preview.metrics.fcp.rating,
            }
          : null,
        tbt: null,
        si: null,
        ttfb: preview.metrics.ttfb
          ? {
              value: preview.metrics.ttfb.value,
              displayValue: preview.metrics.ttfb.displayValue,
              rating: preview.metrics.ttfb.rating,
            }
          : null,
        needsBrowser: preview.needsBrowser,
      }
      previews[idx] = previewRow
      results[idx] = previewRow
      await sendEvent({ type: 'preview', index: idx, result: previewRow })
    }

    await processNextPreview()
  }

  async function processNextPsi(): Promise<void> {
    if (closed || psiQueue.length === 0)
      return

    const url = psiQueue.shift()!
    const idx = urls.indexOf(url)
    results[idx]!.status = 'processing'
    await sendEvent({
      type: 'status',
      url,
      status: 'processing',
      index: idx,
    })

    const previewFallback = previews[idx]
    const result = await processSingleUrl(event, url, strategy, previewFallback?.ttfb).catch((err): BulkPSIResult => {
      const message = getErrorMessage(err, url)
      if (previewFallback) {
        return {
          ...previewFallback,
          status: 'success',
          source: 'riplh',
          psiWarning: message,
        }
      }
      return {
        url,
        status: 'error',
        performance: null,
        lcp: null,
        cls: null,
        fcp: null,
        tbt: null,
        si: null,
        ttfb: null,
        error: message,
      }
    })

    results[idx] = result
    await sendEvent({ type: 'result', index: idx, result })

    await processNextPsi()
  }

  async function sendResults() {
    try {
      await sendEvent({ type: 'init', results, device: strategy })
      const initialBatch = Math.min(CONCURRENCY, urls.length)

      // Stage 1: fast SSR riplh pass so rows populate in 1 to 3 seconds
      await Promise.all(Array.from({ length: initialBatch }, () => processNextPreview()))

      // Stage 2: full Lighthouse PageSpeed Insights pass
      if (!closed)
        await Promise.all(Array.from({ length: initialBatch }, () => processNextPsi()))

      if (closed)
        return

      const successfulResults = results.filter(r => r.status === 'success' && r.performance !== null)
      const avgPerformance = successfulResults.length > 0
        ? Math.round(successfulResults.reduce((sum, r) => sum + (r.performance || 0), 0) / successfulResults.length)
        : 0

      const summary = {
        totalUrls: urls.length,
        successCount: successfulResults.length,
        errorCount: results.filter(r => r.status === 'error').length,
        avgPerformance,
        goodCount: successfulResults.filter(r => (r.performance || 0) >= 90).length,
        needsWorkCount: successfulResults.filter(r => (r.performance || 0) >= 50 && (r.performance || 0) < 90).length,
        poorCount: successfulResults.filter(r => (r.performance || 0) < 50).length,
      }
      await sendEvent({
        type: 'complete',
        results,
        summary,
        device: strategy,
        timestamp: Date.now(),
      })
    }
    finally {
      await batchAuditor.close().catch((error) => {
        // Closing the batch auditor runs in cleanup after the stream finishes.
        console.warn('[bulk-pagespeed] Failed to close riplh auditor', error)
      })
    }
  }

  event.waitUntil(sendResults().catch((error: unknown) => {
    console.error('Failed to send PageSpeed results.', error)
  }).finally(() => stream.close()))
  return stream
})
