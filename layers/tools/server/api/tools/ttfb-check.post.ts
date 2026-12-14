import type { FormFactor, NormalizedCrUXHistoryResult } from '../../utils/crux'
import { createError, defineEventHandler, readBody } from 'h3'
import { trackToolRequest } from '#server/utils/analytics'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { fetchCrUXCurrent, fetchCrUXHistory, normaliseCruxHistory, normalizeCruxCurrent } from '../../utils/crux'
import { isValidUrl, normalizeUrl } from '../../utils/url'

export interface TTFBProbeResult {
  status: number
  finalUrl: string
  redirectCount: number
  redirectMs: number
  ttfbMs: number
  totalMs: number
  cacheStatus: string | null
  cacheControl: string | null
  age: string | null
  serverTiming: string | null
  server: string | null
}

export interface TTFBCheckResponse {
  url: string
  mode: 'origin' | 'url'
  formFactor: FormFactor
  hasFieldData: boolean

  field: {
    ttfb: {
      p75: number
      displayValue: string
      rating: 'good' | 'needs-improvement' | 'poor'
      histogram: { good: number, needsImprovement: number, poor: number }
    }
    collectionPeriod: { start: string, end: string }
  } | null

  lab: {
    ttfb: {
      value: number
      displayValue: string
      score: number
    }
    serverResponseTime: {
      value: number
      displayValue: string
    }
  } | null

  probe: TTFBProbeResult | null

  history: NormalizedCrUXHistoryResult[] | null
}

const MAX_REDIRECTS = 5
const PROBE_TIMEOUT_MS = 6_000
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])
const USER_AGENT = 'UnlighthouseTTFBChecker/1.0 (+https://unlighthouse.dev/tools/ttfb-checker)'

function formatTTFB(ms: number): string {
  if (ms >= 1000)
    return `${(ms / 1000).toFixed(2)}s`
  return `${Math.round(ms)}ms`
}

function getTTFBRating(ms: number): 'good' | 'needs-improvement' | 'poor' {
  if (ms <= 800)
    return 'good'
  if (ms <= 1800)
    return 'needs-improvement'
  return 'poor'
}

function scoreTTFB(ms: number): number {
  if (ms <= 200)
    return 100
  if (ms <= 800)
    return Math.round(100 - ((ms - 200) / 600) * 10)
  if (ms <= 1800)
    return Math.round(89 - ((ms - 800) / 1000) * 39)
  return Math.max(0, Math.round(49 - ((ms - 1800) / 2200) * 49))
}

function extractCacheStatus(headers: Headers): string | null {
  return headers.get('cf-cache-status')
    || headers.get('x-vercel-cache')
    || headers.get('x-cache')
    || headers.get('x-cache-status')
    || null
}

async function probeLiveTtfb(rawUrl: string): Promise<TTFBProbeResult | null> {
  let current: URL
  try {
    current = assertPublicUrl(rawUrl)
  }
  catch {
    return null
  }

  let redirectCount = 0
  let redirectMs = 0
  const totalStart = performance.now()

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const hopStart = performance.now()
    const response = await publicFetch(current.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'user-agent': USER_AGENT,
        'accept-encoding': 'br, zstd, gzip',
      },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    }).catch(() => {
      // Live probe is best-effort; CrUX field data still renders when the target times out.
      return null
    })

    if (!response)
      return null

    const hopDuration = Math.max(0, Math.round(performance.now() - hopStart))
    const location = response.headers.get('location')
    const isRedirect = REDIRECT_STATUSES.has(response.status) && Boolean(location)

    await response.body?.cancel().catch(() => {
      // Cancel failure on an already-closed stream does not affect TTFB measurement.
    })

    if (!isRedirect) {
      const totalMs = Math.max(hopDuration, Math.round(performance.now() - totalStart))
      return {
        status: response.status,
        finalUrl: current.toString(),
        redirectCount,
        redirectMs,
        ttfbMs: hopDuration,
        totalMs,
        cacheStatus: extractCacheStatus(response.headers),
        cacheControl: response.headers.get('cache-control'),
        age: response.headers.get('age'),
        serverTiming: response.headers.get('server-timing'),
        server: response.headers.get('server'),
      }
    }

    if (hop === MAX_REDIRECTS)
      return null

    redirectCount++
    redirectMs += hopDuration

    try {
      current = assertPublicUrl(new URL(location!, current).toString())
    }
    catch {
      return null
    }
  }

  return null
}

export default defineEventHandler(async (event): Promise<TTFBCheckResponse> => {
  await checkFreeToolRateLimit(event)

  const body = await readBody<{
    url?: string
    mode?: 'origin' | 'url'
    formFactor?: FormFactor
    includeHistory?: boolean
    includeLab?: boolean
  }>(event) ?? {}

  const url = body.url?.trim()
  if (!url)
    throw createError({ statusCode: 400, message: 'URL is required' })

  const normalized = normalizeUrl(url)
  if (!isValidUrl(normalized))
    throw createError({ statusCode: 400, message: 'Invalid URL format' })

  const mode = body.mode || 'origin'
  const formFactor = body.formFactor || 'PHONE'
  const includeHistory = body.includeHistory !== false
  const includeLab = body.includeLab !== false

  // Fetch CrUX current data (fail-soft so live HTTP TTFB probe still answers if CrUX is unavailable)
  const cruxCurrentPromise = fetchCrUXCurrent(event, normalized, mode, formFactor).catch((error) => {
    console.warn('[ttfb-check] CrUX current data unavailable', error)
    return null
  })

  // Fetch CrUX history if requested
  const cruxHistoryPromise = includeHistory
    ? fetchCrUXHistory(event, normalized, mode, formFactor).catch((error) => {
        console.warn('[ttfb-check] CrUX history unavailable', error)
        return null
      })
    : Promise.resolve(null)

  // Measure live HTTP TTFB directly in parallel (avoids blocking on a ~18s PSI run)
  const probePromise = includeLab
    ? probeLiveTtfb(normalized).catch((error) => {
        console.warn('[ttfb-check] Live HTTP TTFB probe unavailable', error)
        return null
      })
    : Promise.resolve(null)

  const [cruxCurrent, cruxHistoryResult, probe] = await trackToolRequest(event, {
    tool: 'ttfb-checker',
    url: normalized,
    strategy: formFactor === 'DESKTOP'
      ? 'desktop'
      : 'mobile',
  }, () => Promise.all([
    cruxCurrentPromise,
    cruxHistoryPromise,
    probePromise,
  ]))

  // Process field data
  let field: TTFBCheckResponse['field'] = null
  if (cruxCurrent?.record) {
    const currentData = normalizeCruxCurrent(cruxCurrent.record)
    if (currentData.ttfb) {
      field = {
        ttfb: {
          p75: currentData.ttfb.p75,
          displayValue: formatTTFB(currentData.ttfb.p75),
          rating: getTTFBRating(currentData.ttfb.p75),
          histogram: {
            good: Math.round(currentData.ttfb.good * 100),
            needsImprovement: Math.round(currentData.ttfb.needsImprovement * 100),
            poor: Math.round(currentData.ttfb.poor * 100),
          },
        },
        collectionPeriod: {
          start: currentData.collectionStart,
          end: currentData.collectionEnd,
        },
      }
    }
  }

  // Process history data
  let history: NormalizedCrUXHistoryResult[] | null = null
  if (cruxHistoryResult?.record) {
    const historyData = normaliseCruxHistory(cruxHistoryResult.record)
    history = historyData.length > 0
      ? historyData
      : null
  }

  // Populate lab fields from the live HTTP probe so the existing UI contract stays compatible
  let lab: TTFBCheckResponse['lab'] = null
  if (probe) {
    const ttfbValue = probe.ttfbMs
    lab = {
      ttfb: {
        value: ttfbValue,
        displayValue: formatTTFB(ttfbValue),
        score: scoreTTFB(ttfbValue),
      },
      serverResponseTime: {
        value: probe.totalMs,
        displayValue: formatTTFB(probe.totalMs),
      },
    }
  }

  return {
    url: normalized,
    mode,
    formFactor,
    hasFieldData: field !== null,
    field,
    lab,
    probe,
    history,
  }
})
