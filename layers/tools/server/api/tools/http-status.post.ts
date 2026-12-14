import { createError, defineEventHandler, readBody } from 'h3'
import { trackToolUsage } from '#server/utils/analytics'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { parseUrlLines } from '../../utils/http-inspect'

export interface HttpStatusHeaders {
  cacheControl: string | null
  contentEncoding: string | null
  contentType: string | null
  xRobotsTag: string | null
  server: string | null
  strictTransportSecurity: string | null
  contentSecurityPolicy: string | null
  xFrameOptions: string | null
  xContentTypeOptions: string | null
}

export interface HttpStatusRow {
  url: string
  finalUrl: string | null
  initialStatus: number | null
  finalStatus: number | null
  statusText: string | null
  redirectCount: number
  durationMs: number | null
  headers: HttpStatusHeaders | null
  error?: string
}

export interface HttpStatusResponse {
  followRedirects: boolean
  results: HttpStatusRow[]
  summary: {
    total: number
    ok2xx: number
    redirect3xx: number
    client4xx: number
    server5xx: number
    errorCount: number
    avgDurationMs: number | null
  }
}

const USER_AGENT = 'UnlighthouseStatusChecker/1.0 (+https://unlighthouse.dev/tools/http-status-checker)'
const MAX_URLS = 10
const MAX_REDIRECTS = 5
const CONCURRENCY = 5
const REQUEST_TIMEOUT_MS = 8_000
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

async function checkSingleUrl(rawUrl: string, followRedirects: boolean): Promise<HttpStatusRow> {
  let current: URL
  try {
    current = assertPublicUrl(rawUrl)
  }
  catch (err) {
    return {
      url: rawUrl,
      finalUrl: null,
      initialStatus: null,
      finalStatus: null,
      statusText: null,
      redirectCount: 0,
      durationMs: null,
      headers: null,
      error: err instanceof Error
        ? err.message
        : 'Invalid or non-public URL.',
    }
  }

  const startedAt = Date.now()
  let initialStatus: number | null = null
  let redirectCount = 0

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await publicFetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'user-agent': USER_AGENT,
          'accept-encoding': 'br, zstd, gzip',
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })

      if (initialStatus === null)
        initialStatus = response.status

      const location = response.headers.get('location')
      const isRedirect = REDIRECT_STATUSES.has(response.status) && Boolean(location)
      await response.body?.cancel().catch(() => {
        // Cancel failure on an already-closed stream does not affect header inspection.
      })

      if (!isRedirect || !followRedirects || hop === MAX_REDIRECTS) {
        return {
          url: rawUrl,
          finalUrl: current.toString(),
          initialStatus,
          finalStatus: response.status,
          statusText: response.statusText || null,
          redirectCount,
          durationMs: Math.max(0, Date.now() - startedAt),
          headers: {
            cacheControl: response.headers.get('cache-control'),
            contentEncoding: response.headers.get('content-encoding'),
            contentType: response.headers.get('content-type'),
            xRobotsTag: response.headers.get('x-robots-tag'),
            server: response.headers.get('server'),
            strictTransportSecurity: response.headers.get('strict-transport-security'),
            contentSecurityPolicy: response.headers.get('content-security-policy'),
            xFrameOptions: response.headers.get('x-frame-options'),
            xContentTypeOptions: response.headers.get('x-content-type-options'),
          },
        }
      }

      redirectCount++
      current = assertPublicUrl(new URL(location!, current).toString())
    }
  }
  catch (err) {
    const candidate = err as { statusCode?: number, message?: string }
    return {
      url: rawUrl,
      finalUrl: current.toString(),
      initialStatus,
      finalStatus: null,
      statusText: null,
      redirectCount,
      durationMs: Math.max(0, Date.now() - startedAt),
      headers: null,
      error: candidate.statusCode === 422
        ? (candidate.message || 'Blocked private redirect target.')
        : 'Request failed or timed out.',
    }
  }

  return {
    url: rawUrl,
    finalUrl: current.toString(),
    initialStatus,
    finalStatus: null,
    statusText: null,
    redirectCount,
    durationMs: Math.max(0, Date.now() - startedAt),
    headers: null,
    error: 'Redirect limit exceeded.',
  }
}

export default defineEventHandler(async (event): Promise<HttpStatusResponse> => {
  await checkFreeToolRateLimit(event)

  const body = await readBody<{
    urls?: string[]
    followRedirects?: boolean
  }>(event) ?? {}

  if (!Array.isArray(body.urls))
    throw createError({ statusCode: 400, message: 'Provide an array of URLs.' })

  const urls = parseUrlLines(body.urls, MAX_URLS)
  if (urls.length === 0)
    throw createError({ statusCode: 400, message: 'Enter at least one URL.' })

  const followRedirects = body.followRedirects !== false
  await trackToolUsage(event, 'http-status-checker', 'use', { resultCount: urls.length })

  const results: HttpStatusRow[] = Array.from({ length: urls.length })
  let cursor = 0

  async function worker() {
    while (cursor < urls.length) {
      const idx = cursor++
      results[idx] = await checkSingleUrl(urls[idx]!, followRedirects)
    }
  }

  await Promise.all(Array.from({
    length: Math.min(CONCURRENCY, urls.length),
  }, () => worker()))

  const timedRows = results.filter(r => r.finalStatus !== null && r.durationMs !== null)
  const avgDurationMs = timedRows.length > 0
    ? Math.round(timedRows.reduce((sum, r) => sum + (r.durationMs || 0), 0) / timedRows.length)
    : null

  return {
    followRedirects,
    results,
    summary: {
      total: results.length,
      ok2xx: results.filter(r => r.finalStatus !== null && r.finalStatus >= 200 && r.finalStatus < 300).length,
      redirect3xx: results.filter(r => r.finalStatus !== null && r.finalStatus >= 300 && r.finalStatus < 400).length,
      client4xx: results.filter(r => r.finalStatus !== null && r.finalStatus >= 400 && r.finalStatus < 500).length,
      server5xx: results.filter(r => r.finalStatus !== null && r.finalStatus >= 500).length,
      errorCount: results.filter(r => Boolean(r.error)).length,
      avgDurationMs,
    },
  }
})
