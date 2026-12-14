import type { RiplhPreviewResponse } from '~~/shared/riplh-preview'
import { createError } from 'h3'
import { createAuditor, isHtmlContentType } from 'riplh'
import { MAX_REDIRECT_HOPS, readBodyCapped, redirectHop } from '~~/shared/page-weight'
import { extractRiplhPreview } from '~~/shared/riplh-preview'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'

const MAX_RIPLH_HTML_BYTES = 2 * 1024 * 1024
const DOCUMENT_TIMEOUT_MS = 6_000
const AUDIT_TIMEOUT_MS = 8_000
const SUBRESOURCE_TIMEOUT_MS = 4_000
const USER_AGENT = 'Mozilla/5.0 (compatible; UnlighthouseBot/1.0; +https://unlighthouse.dev/tools/pagespeed-insights-performance)'

export type RiplhAuditor = ReturnType<typeof createAuditor>

function resolveFetchTarget(input: RequestInfo | URL): string {
  if (typeof input === 'string')
    return input
  if (input instanceof URL)
    return input.toString()
  return input.url
}

export function createBatchRiplhAuditor(): RiplhAuditor {
  return createAuditor({
    fetch: (input, init) => publicFetch(resolveFetchTarget(input), init),
    timeoutMs: SUBRESOURCE_TIMEOUT_MS,
    maxStylesheets: 6,
    maxScripts: 8,
    maxImages: 8,
  })
}

function headersToRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {}
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value
  })
  return out
}

async function prefetchPublicHtml(rawUrl: string) {
  let currentUrl: URL
  try {
    currentUrl = assertPublicUrl(rawUrl)
  }
  catch (error) {
    const message = error instanceof Error
      ? error.message
      : 'URL must use a public http or https host.'
    throw createError({ statusCode: 422, message })
  }

  const redirectChain: string[] = [
    currentUrl.toString(),
  ]
  let landed: { response: Response, finalUrl: string, ttfbMs: number } | null = null

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const hopStart = performance.now()
    const response = await publicFetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'user-agent': USER_AGENT,
        'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(DOCUMENT_TIMEOUT_MS),
    }).catch(() => {
      // Upstream fetch failure is reported as a single 502 below without leaking target details.
      return null
    })

    if (!response)
      break

    const hopTtfbMs = Math.max(0, Math.round(performance.now() - hopStart))
    const next = redirectHop(response, currentUrl.toString())
    if (next._tag === 'not-redirect') {
      landed = {
        response,
        finalUrl: currentUrl.toString(),
        ttfbMs: hopTtfbMs,
      }
      break
    }

    await response.body?.cancel().catch(() => {
      // Cancel failure on an already-closed redirect stream does not affect follow-up hops.
    })

    if (next._tag === 'blocked' || hop === MAX_REDIRECT_HOPS)
      break

    try {
      currentUrl = assertPublicUrl(next.url)
    }
    catch {
      break
    }
    redirectChain.push(currentUrl.toString())
  }

  if (!landed || !landed.response.ok) {
    await landed?.response.body?.cancel().catch(() => {
      // Cancel failure on an already-closed error stream is safe to ignore.
    })
    throw createError({ statusCode: 502, message: 'The measured site did not load' })
  }

  const contentType = landed.response.headers.get('content-type')
  if (contentType && !isHtmlContentType(contentType)) {
    await landed.response.body?.cancel().catch(() => {
      // Cancel failure on an already-closed non-HTML response stream is safe to ignore.
    })
    throw createError({ statusCode: 422, message: 'URL did not return an HTML document' })
  }

  const body = await readBodyCapped(landed.response, MAX_RIPLH_HTML_BYTES).catch(() => {
    // Mid-stream read errors map to the single 502 response below.
    return null
  })
  if (!body)
    throw createError({ statusCode: 502, message: 'The measured site did not load' })
  if (body._tag === 'over-cap')
    throw createError({ statusCode: 413, message: 'This page is too large for the fast measurement' })

  return {
    html: new TextDecoder().decode(body.bytes),
    finalUrl: landed.finalUrl,
    statusCode: landed.response.status,
    headers: headersToRecord(landed.response.headers),
    redirectChain,
    ttfbMs: landed.ttfbMs,
  }
}

export async function runRiplhPreview(
  url: string,
  strategy: 'mobile' | 'desktop',
  auditor?: RiplhAuditor,
): Promise<RiplhPreviewResponse> {
  const prefetched = await prefetchPublicHtml(url)
  const ownsAuditor = !auditor
  const activeAuditor = auditor ?? createBatchRiplhAuditor()

  try {
    const output = await activeAuditor.auditUrl(prefetched.finalUrl, {
      prefetchedDocument: {
        html: prefetched.html,
        finalUrl: prefetched.finalUrl,
        statusCode: prefetched.statusCode,
        headers: prefetched.headers,
        redirectChain: prefetched.redirectChain,
        ttfbMs: prefetched.ttfbMs,
      },
      robotsTxt: null,
      llmsTxt: null,
      signal: AbortSignal.timeout(AUDIT_TIMEOUT_MS),
      options: {
        formFactor: strategy,
        includeAgentic: false,
        includeAxe: false,
        includeSemantic: false,
        onlyCategories: ['performance'],
      },
    })

    return extractRiplhPreview(output, url, strategy, prefetched.html)
  }
  catch {
    throw createError({ statusCode: 502, message: 'The measured site did not load' })
  }
  finally {
    if (ownsAuditor) {
      await activeAuditor.close().catch(() => {
        // Closing a static auditor is best-effort cleanup.
      })
    }
  }
}
