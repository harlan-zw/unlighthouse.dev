import type { RedirectTraceResult } from '../../utils/http-inspect'
import { createError, defineEventHandler } from 'h3'
import { trackToolRequest } from '#server/utils/analytics'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { extractCanonicalFromHtml, extractCanonicalFromLinkHeader, normalizeInspectUrl, traceRedirectChain } from '../../utils/http-inspect'
import { parseSingleUrlInput, readJsonBodyCapped } from '../../utils/request-body'

const USER_AGENT = 'UnlighthouseRedirectChecker/1.0 (+https://unlighthouse.dev/tools/redirect-checker)'
const MAX_BODY_BYTES = 4 * 1024
const MAX_HOPS = 10
const HOP_TIMEOUT_MS = 8_000
const MAX_HTML_SNIPPET_BYTES = 32 * 1024

async function readHeadCanonical(response: Response): Promise<string | null> {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('text/html') || !response.body) {
    await response.body?.cancel().catch(() => {
      // Cancel failure on a non-HTML or already-closed stream does not affect header inspection.
    })
    return null
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let html = ''
  let bytesRead = 0

  try {
    while (bytesRead < MAX_HTML_SNIPPET_BYTES) {
      const { done, value } = await reader.read()
      if (done || !value)
        break
      bytesRead += value.byteLength
      html += decoder.decode(value, { stream: true })
      if (html.toLowerCase().includes('</head>'))
        break
    }
  }
  finally {
    await reader.cancel().catch(() => {
      // Cancel failure after reading the head snippet does not affect canonical extraction.
    })
  }

  return extractCanonicalFromHtml(html)
}

export default defineEventHandler(async (event): Promise<RedirectTraceResult> => {
  await checkFreeToolRateLimit(event)

  const body = await readJsonBodyCapped(event, MAX_BODY_BYTES)
  const rawUrl = parseSingleUrlInput(body, 'Enter a URL to inspect.')

  const normalized = normalizeInspectUrl(rawUrl)
  let initialUrl: URL
  try {
    initialUrl = assertPublicUrl(normalized)
  }
  catch (err) {
    const message = err instanceof Error
      ? err.message
      : 'URL must use a public http or https host.'
    throw createError({ statusCode: 422, message })
  }

  return trackToolRequest(event, {
    tool: 'redirect-checker',
    url: initialUrl.hostname,
  }, async () => {
    try {
      return await traceRedirectChain(normalized, {
        maxHops: MAX_HOPS,
        validateUrl: assertPublicUrl,
        fetchHop: async (targetUrl) => {
          const startedAt = Date.now()
          const response = await publicFetch(targetUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
              'user-agent': USER_AGENT,
              'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
          })
          const durationMs = Math.max(0, Date.now() - startedAt)
          const isRedirect = [301, 302, 303, 307, 308].includes(response.status) && Boolean(response.headers.get('location'))

          const linkCanonical = extractCanonicalFromLinkHeader(response.headers.get('link'))
          let htmlCanonical: string | null = null
          if (!isRedirect && !linkCanonical) {
            htmlCanonical = await readHeadCanonical(response)
          }
          else {
            await response.body?.cancel().catch(() => {
              // Cancel failure on a redirect or canonical link-header response does not affect hop tracing.
            })
          }

          return {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
            durationMs,
            htmlCanonical,
          }
        },
      })
    }
    catch (err) {
      const candidate = err as { statusCode?: number, message?: string }
      if (candidate.statusCode === 422)
        throw createError({ statusCode: 422, message: candidate.message || 'Blocked redirect destination.' })
      throw createError({
        statusCode: 502,
        message: 'Could not reach the URL within the timeout. Check the hostname and try again.',
      })
    }
  })
})
