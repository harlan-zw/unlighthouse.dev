import type { HttpHeaderEntry, HttpStatusHeaders, HttpStatusRow, HttpStatusUserAgentPreset } from '../../utils/http-inspect'
import { defineEventHandler } from 'h3'
import { trackToolUsage } from '#server/utils/analytics'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { inspectHttpStatusTarget, resolveUserAgentPreset } from '../../utils/http-inspect'
import { parseBulkUrlInput, readJsonBodyCapped } from '../../utils/request-body'

export type { HttpHeaderEntry, HttpStatusHeaders, HttpStatusRow, HttpStatusUserAgentPreset }

export interface HttpStatusResponse {
  followRedirects: boolean
  userAgent: HttpStatusUserAgentPreset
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

const MAX_BODY_BYTES = 32 * 1024
const MAX_URLS = 10
const MAX_REDIRECTS = 5
const CONCURRENCY = 5
const REQUEST_TIMEOUT_MS = 8_000

export default defineEventHandler(async (event): Promise<HttpStatusResponse> => {
  await checkFreeToolRateLimit(event)

  const body = await readJsonBodyCapped(event, MAX_BODY_BYTES)
  const urls = parseBulkUrlInput(body, MAX_URLS)

  const followRedirects = body.followRedirects !== false
  const { preset: userAgentPreset, userAgent } = resolveUserAgentPreset(body.userAgent)
  await trackToolUsage(event, 'http-status-checker', 'use', { resultCount: urls.length })

  const results: HttpStatusRow[] = Array.from({ length: urls.length })
  let cursor = 0

  async function worker() {
    while (cursor < urls.length) {
      const idx = cursor++
      results[idx] = await inspectHttpStatusTarget(urls[idx]!, {
        followRedirects,
        maxRedirects: MAX_REDIRECTS,
        validateUrl: assertPublicUrl,
        fetchUrl: target => publicFetch(target.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'user-agent': userAgent,
            'accept-encoding': 'br, zstd, gzip',
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }),
      })
    }
  }

  await Promise.all(Array.from({
    length: Math.min(CONCURRENCY, urls.length),
  }, () => worker()))

  const completedRows = results.filter(r => !r.error && r.finalStatus !== null)
  const timedRows = completedRows.filter(r => r.durationMs !== null)
  const avgDurationMs = timedRows.length > 0
    ? Math.round(timedRows.reduce((sum, r) => sum + (r.durationMs || 0), 0) / timedRows.length)
    : null

  return {
    followRedirects,
    userAgent: userAgentPreset,
    results,
    summary: {
      total: results.length,
      ok2xx: completedRows.filter(r => r.finalStatus! >= 200 && r.finalStatus! < 300).length,
      redirect3xx: completedRows.filter(r => r.finalStatus! >= 300 && r.finalStatus! < 400).length,
      client4xx: completedRows.filter(r => r.finalStatus! >= 400 && r.finalStatus! < 500).length,
      server5xx: completedRows.filter(r => r.finalStatus! >= 500).length,
      errorCount: results.filter(r => Boolean(r.error)).length,
      avgDurationMs,
    },
  }
})
