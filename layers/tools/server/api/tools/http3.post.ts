import type { DetectedCdn, DnsHttpsInspection, HstsInspection, ParsedAltSvc } from '../../utils/http-inspect'
import { isIP } from 'node:net'
import { createError, defineEventHandler } from 'h3'
import { trackToolRequest } from '#server/utils/analytics'
import { assertPublicUrl, publicFetch } from '#server/utils/public-fetch'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { detectCdn, inspectHsts, normalizeInspectUrl, parseAltSvc, parseDnsHttpsJson } from '../../utils/http-inspect'
import { parseSingleUrlInput, readJsonBodyCapped } from '../../utils/request-body'

export interface Http3CheckResponse {
  requestedUrl: string
  finalUrl: string
  status: number
  statusText: string
  durationMs: number
  redirectCount: number
  altSvc: ParsedAltSvc
  https: {
    requestedProtocol: string
    finalProtocol: string
    isHttps: boolean
    redirectedToHttps: boolean
    hsts: string | null
    hstsMaxAge: number | null
    hstsEnabled: boolean
    hstsStatus: HstsInspection['status']
  }
  compression: {
    contentEncoding: string | null
    vary: string | null
    supportsBrotli: boolean
    supportsZstd: boolean
    supportsGzip: boolean
  }
  cdn: DetectedCdn
  dnsHttps: DnsHttpsInspection
}

const USER_AGENT = 'UnlighthouseHttp3Checker/1.0 (+https://unlighthouse.dev/tools/http3-checker)'
const MAX_BODY_BYTES = 4 * 1024
const MAX_REDIRECTS = 5
const TIMEOUT_MS = 8_000
const DOH_TIMEOUT_MS = 2_500
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

const UNCHECKED_DNS_HTTPS: DnsHttpsInspection = {
  checked: false,
  hasHttpsRecord: false,
  advertisesH3: false,
  alpn: [],
}

async function lookupDnsHttpsRecord(hostname: string): Promise<DnsHttpsInspection> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (!cleanHost || isIP(cleanHost))
    return UNCHECKED_DNS_HTTPS

  try {
    const dohUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(cleanHost)}&type=HTTPS`
    const response = await fetch(dohUrl, {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(DOH_TIMEOUT_MS),
    })
    if (!response.ok)
      return UNCHECKED_DNS_HTTPS
    const payload = await response.json()
    return parseDnsHttpsJson(payload)
  }
  catch {
    return UNCHECKED_DNS_HTTPS
  }
}

export default defineEventHandler(async (event): Promise<Http3CheckResponse> => {
  await checkFreeToolRateLimit(event)

  const body = await readJsonBodyCapped(event, MAX_BODY_BYTES)
  const rawUrl = parseSingleUrlInput(body, 'Enter a URL to check.')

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
    tool: 'http3-checker',
    url: initialUrl.hostname,
  }, async () => {
    const startedAt = Date.now()
    let current = initialUrl
    let redirectCount = 0
    let redirectedToHttps = false
    let finalResponse: Response | null = null

    try {
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const response = await publicFetch(current.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'user-agent': USER_AGENT,
            'accept-encoding': 'br, zstd, gzip',
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })

        const location = response.headers.get('location')
        const isRedirect = REDIRECT_STATUSES.has(response.status) && Boolean(location)
        await response.body?.cancel().catch(() => {
          // Cancel failure on an already-closed stream does not affect header inspection.
        })

        if (!isRedirect) {
          finalResponse = response
          break
        }

        if (hop === MAX_REDIRECTS) {
          throw createError({
            statusCode: 422,
            message: `Redirect limit exceeded (stopped after ${MAX_REDIRECTS} redirects). Use Redirect Checker to trace the full chain.`,
          })
        }

        const nextUrl = assertPublicUrl(new URL(location!, current).toString())
        if (current.protocol === 'http:' && nextUrl.protocol === 'https:')
          redirectedToHttps = true
        current = nextUrl
        redirectCount++
      }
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

    if (!finalResponse)
      throw createError({ statusCode: 502, message: 'No response received from the target host.' })

    const headers = finalResponse.headers
    const altSvc = parseAltSvc(headers.get('alt-svc'))
    const contentEncoding = headers.get('content-encoding')
    const encodingLower = (contentEncoding || '').toLowerCase()
    const isHttps = current.protocol === 'https:'
    const hstsInfo = inspectHsts(headers.get('strict-transport-security'), isHttps)
    const dnsHttps = await lookupDnsHttpsRecord(current.hostname)

    return {
      requestedUrl: initialUrl.toString(),
      finalUrl: current.toString(),
      status: finalResponse.status,
      statusText: finalResponse.statusText,
      durationMs: Math.max(0, Date.now() - startedAt),
      redirectCount,
      altSvc,
      https: {
        requestedProtocol: initialUrl.protocol,
        finalProtocol: current.protocol,
        isHttps,
        redirectedToHttps,
        hsts: hstsInfo.raw,
        hstsMaxAge: hstsInfo.maxAge,
        hstsEnabled: hstsInfo.enabled,
        hstsStatus: hstsInfo.status,
      },
      compression: {
        contentEncoding,
        vary: headers.get('vary'),
        supportsBrotli: encodingLower.includes('br'),
        supportsZstd: encodingLower.includes('zstd'),
        supportsGzip: encodingLower.includes('gzip'),
      },
      cdn: detectCdn(headers),
      dnsHttps,
    }
  })
})
