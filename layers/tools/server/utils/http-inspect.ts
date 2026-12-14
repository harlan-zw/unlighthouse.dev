export interface AltSvcEntry {
  protocol: string
  authority: string
  host: string | null
  port: number | null
  maxAge: number | null
  persist: boolean
}

export interface ParsedAltSvc {
  raw: string | null
  isClear: boolean
  entries: AltSvcEntry[]
  supportsHttp3: boolean
  h3Protocols: string[]
  primaryMaxAge: number | null
}

export interface DetectedCdn {
  provider: string | null
  server: string | null
  rayId: string | null
}

export interface RedirectHopRecord {
  index: number
  url: string
  status: number
  statusText: string
  durationMs: number
  location: string | null
  resolvedLocation: string | null
  isRedirect: boolean
  isHttpToHttps: boolean
  isHttpsDowngrade: boolean
  headers: {
    xRobotsTag: string | null
    canonical: string | null
    strictTransportSecurity: string | null
    cacheControl: string | null
    server: string | null
  }
}

export interface RedirectTraceResult {
  requestedUrl: string
  finalUrl: string
  finalStatus: number | null
  hops: RedirectHopRecord[]
  redirectCount: number
  totalDurationMs: number
  wastedRedirectMs: number
  loopDetected: boolean
  loopTarget: string | null
  maxHopsReached: boolean
  hasHttpToHttpsUpgrade: boolean
  hasHttpsDowngrade: boolean
  hasTemporaryRedirect: boolean
  blockedHop: { url: string, reason: string } | null
}

export interface HopResponse {
  status: number
  statusText: string
  headers: Headers
  durationMs: number
  htmlCanonical?: string | null
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])
const TEMPORARY_REDIRECT_STATUSES = new Set([302, 307])
const HTTP3_PROTOCOL_RE = /^h3[-a-z0-9]*$/i
const LINK_CANONICAL_RE = /<([^>]+)>\s*;[^,]*\brel\s*=\s*(?:"[^"]*\bcanonical\b[^"]*"|canonical\b)/i
const HTML_CANONICAL_LINK_RE = /<link\b[^>]*>/gi
const HTML_REL_RE = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
const HTML_HREF_RE = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i

/** Preserve explicit http:// or https:// scheme so callers can inspect HTTP-to-HTTPS upgrades. */
export function normalizeInspectUrl(raw: string): string {
  const trimmed = raw.trim()
  if (/^https?:\/\//i.test(trimmed))
    return trimmed
  return `https://${trimmed}`
}

/** Split multiline URL text into unique, trimmed entries capped at `max`. */
export function parseUrlLines(input: string | string[], max = 10): string[] {
  const rawList = Array.isArray(input)
    ? input
    : input.split(/\r?\n/)
  const seen = new Set<string>()
  const out: string[] = []

  for (const item of rawList) {
    if (typeof item !== 'string')
      continue
    const trimmed = item.trim()
    if (!trimmed)
      continue
    const normalized = normalizeInspectUrl(trimmed)
    const key = normalized.toLowerCase()
    if (seen.has(key))
      continue
    seen.add(key)
    out.push(normalized)
    if (out.length >= max)
      break
  }

  return out
}

/** Parse an RFC 7838 `Alt-Svc` response header into protocol entries and HTTP/3 capability flags. */
export function parseAltSvc(header: string | null | undefined): ParsedAltSvc {
  const raw = header?.trim() || null
  if (!raw) {
    return {
      raw: null,
      isClear: false,
      entries: [],
      supportsHttp3: false,
      h3Protocols: [],
      primaryMaxAge: null,
    }
  }

  if (raw.toLowerCase() === 'clear') {
    return {
      raw,
      isClear: true,
      entries: [],
      supportsHttp3: false,
      h3Protocols: [],
      primaryMaxAge: null,
    }
  }

  const entries: AltSvcEntry[] = []
  // Split on commas outside double quotes.
  const segments: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if (ch === '"' && raw[i - 1] !== '\\')
      inQuotes = !inQuotes
    if (ch === ',' && !inQuotes) {
      segments.push(current.trim())
      current = ''
    }
    else {
      current += ch
    }
  }
  if (current.trim())
    segments.push(current.trim())

  for (const segment of segments) {
    const parts = segment.split(';').map(p => p.trim()).filter(Boolean)
    const first = parts[0]
    if (!first)
      continue

    const eqIdx = first.indexOf('=')
    if (eqIdx === -1)
      continue

    const protocol = first.slice(0, eqIdx).trim()
    const rawAuthority = first.slice(eqIdx + 1).trim().replace(/^"|"$/g, '')
    if (!protocol || !rawAuthority)
      continue

    const colonIdx = rawAuthority.lastIndexOf(':')
    let host: string | null = null
    let port: number | null = null
    if (colonIdx !== -1) {
      const hostPart = rawAuthority.slice(0, colonIdx).trim()
      const portPart = Number.parseInt(rawAuthority.slice(colonIdx + 1), 10)
      host = hostPart || null
      port = Number.isFinite(portPart) && portPart > 0 && portPart <= 65535
        ? portPart
        : null
    }
    else {
      host = rawAuthority
    }

    let maxAge: number | null = null
    let persist = false
    for (const param of parts.slice(1)) {
      const pEq = param.indexOf('=')
      if (pEq === -1)
        continue
      const key = param.slice(0, pEq).trim().toLowerCase()
      const val = param.slice(pEq + 1).trim().replace(/^"|"$/g, '')
      if (key === 'ma') {
        const parsed = Number.parseInt(val, 10)
        if (Number.isFinite(parsed) && parsed >= 0)
          maxAge = parsed
      }
      else if (key === 'persist') {
        persist = val === '1'
      }
    }

    entries.push({
      protocol,
      authority: rawAuthority,
      host,
      port,
      maxAge,
      persist,
    })
  }

  const h3Entries = entries.filter(entry => HTTP3_PROTOCOL_RE.test(entry.protocol))
  const h3Protocols = [
    ...new Set(h3Entries.map(entry => entry.protocol)),
  ]
  const primaryMaxAge = h3Entries.find(e => e.maxAge !== null)?.maxAge
    ?? entries.find(e => e.maxAge !== null)?.maxAge
    ?? null

  return {
    raw,
    isClear: false,
    entries,
    supportsHttp3: h3Protocols.length > 0,
    h3Protocols,
    primaryMaxAge,
  }
}

/** Extract canonical URL from an HTTP `Link` header, if present. */
export function extractCanonicalFromLinkHeader(linkHeader: string | null): string | null {
  if (!linkHeader)
    return null
  const match = linkHeader.match(LINK_CANONICAL_RE)
  return match?.[1]?.trim() || null
}

/** Extract `<link rel="canonical" href="...">` from an HTML head snippet. */
export function extractCanonicalFromHtml(html: string): string | null {
  for (const match of html.matchAll(HTML_CANONICAL_LINK_RE)) {
    const tag = match[0]
    const relMatch = tag.match(HTML_REL_RE)
    const rel = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').toLowerCase()
    if (!/\bcanonical\b/.test(rel))
      continue
    const hrefMatch = tag.match(HTML_HREF_RE)
    const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '').trim()
    if (href)
      return href
  }
  return null
}

/** Identify common CDN/edge providers from response headers. */
export function detectCdn(headers: Headers): DetectedCdn {
  const server = headers.get('server')
  const cfRay = headers.get('cf-ray')
  if (cfRay || server?.toLowerCase().includes('cloudflare'))
    return { provider: 'Cloudflare', server, rayId: cfRay }

  const vercelId = headers.get('x-vercel-id')
  if (vercelId || server?.toLowerCase() === 'vercel')
    return { provider: 'Vercel', server, rayId: vercelId }

  const fastly = headers.get('x-served-by') || headers.get('fastly-debug-digest')
  if (fastly?.toLowerCase().includes('cache-') || headers.get('fastly-debug-digest')) {
    return {
      provider: 'Fastly',
      server,
      rayId: headers.get('x-served-by'),
    }
  }

  const cfId = headers.get('x-amz-cf-id')
  if (cfId || server?.toLowerCase() === 'cloudfront')
    return { provider: 'Amazon CloudFront', server, rayId: cfId }

  const nfId = headers.get('x-nf-request-id')
  if (nfId || server?.toLowerCase() === 'netlify')
    return { provider: 'Netlify', server, rayId: nfId }

  const flyId = headers.get('fly-request-id')
  if (flyId)
    return { provider: 'Fly.io', server, rayId: flyId }

  const akamai = headers.get('akamai-grn') || headers.get('x-akamai-transformed')
  if (akamai || server?.toLowerCase().includes('akamai')) {
    return {
      provider: 'Akamai',
      server,
      rayId: headers.get('akamai-grn'),
    }
  }

  const via = headers.get('via')
  if (via?.toLowerCase().includes('google'))
    return { provider: 'Google Cloud CDN', server, rayId: null }

  return { provider: null, server, rayId: null }
}

/** Parse `max-age=<seconds>` from an HSTS header. */
export function parseHstsMaxAge(hsts: string | null): number | null {
  if (!hsts)
    return null
  const match = hsts.match(/\bmax-age\s*=\s*(\d+)/i)
  if (!match)
    return null
  const seconds = Number.parseInt(match[1]!, 10)
  return Number.isFinite(seconds)
    ? seconds
    : null
}

export interface TraceRedirectOptions {
  maxHops?: number
  validateUrl: (rawUrl: string) => URL
  fetchHop: (url: URL) => Promise<HopResponse>
}

/**
 * Trace an HTTP redirect chain hop by hop, enforcing `validateUrl` on every hop
 * and stopping on loops, blocked targets, or `maxHops`.
 */
export async function traceRedirectChain(
  initialUrl: string,
  options: TraceRedirectOptions,
): Promise<RedirectTraceResult> {
  const maxHops = options.maxHops ?? 10
  let currentUrl = options.validateUrl(initialUrl)
  const requestedUrl = currentUrl.toString()

  const visited = new Set<string>([requestedUrl])
  const hops: RedirectHopRecord[] = []
  let loopDetected = false
  let loopTarget: string | null = null
  let maxHopsReached = false
  let blockedHop: { url: string, reason: string } | null = null

  for (let index = 0; index <= maxHops; index++) {
    const response = await options.fetchHop(currentUrl)
    const location = response.headers.get('location')
    const isRedirect = REDIRECT_STATUSES.has(response.status) && Boolean(location)

    let resolvedLocation: string | null = null
    let isHttpToHttps = false
    let isHttpsDowngrade = false
    let nextValidatedUrl: URL | null = null

    if (isRedirect && location) {
      try {
        const resolved = new URL(location, currentUrl)
        resolvedLocation = resolved.toString()
        isHttpToHttps = currentUrl.protocol === 'http:' && resolved.protocol === 'https:'
        isHttpsDowngrade = currentUrl.protocol === 'https:' && resolved.protocol === 'http:'
        nextValidatedUrl = options.validateUrl(resolvedLocation)
      }
      catch (err) {
        const reason = err instanceof Error
          ? err.message
          : 'Blocked redirect target'
        blockedHop = { url: resolvedLocation || location, reason }
      }
    }

    const linkCanonical = extractCanonicalFromLinkHeader(response.headers.get('link'))
    const canonical = linkCanonical || response.htmlCanonical || null

    hops.push({
      index: index + 1,
      url: currentUrl.toString(),
      status: response.status,
      statusText: response.statusText,
      durationMs: response.durationMs,
      location,
      resolvedLocation,
      isRedirect,
      isHttpToHttps,
      isHttpsDowngrade,
      headers: {
        xRobotsTag: response.headers.get('x-robots-tag'),
        canonical,
        strictTransportSecurity: response.headers.get('strict-transport-security'),
        cacheControl: response.headers.get('cache-control'),
        server: response.headers.get('server'),
      },
    })

    if (!isRedirect || blockedHop)
      break

    if (!nextValidatedUrl)
      break

    const nextHref = nextValidatedUrl.toString()
    if (visited.has(nextHref)) {
      loopDetected = true
      loopTarget = nextHref
      break
    }

    if (index === maxHops) {
      maxHopsReached = true
      break
    }

    visited.add(nextHref)
    currentUrl = nextValidatedUrl
  }

  const lastHop = hops.at(-1)
  const redirectHops = hops.filter(h => h.isRedirect)
  const totalDurationMs = hops.reduce((sum, h) => sum + h.durationMs, 0)
  const wastedRedirectMs = redirectHops.reduce((sum, h) => sum + h.durationMs, 0)

  return {
    requestedUrl,
    finalUrl: lastHop?.url ?? requestedUrl,
    finalStatus: lastHop?.status ?? null,
    hops,
    redirectCount: redirectHops.length,
    totalDurationMs,
    wastedRedirectMs,
    loopDetected,
    loopTarget,
    maxHopsReached,
    hasHttpToHttpsUpgrade: redirectHops.some(h => h.isHttpToHttps),
    hasHttpsDowngrade: redirectHops.some(h => h.isHttpsDowngrade),
    hasTemporaryRedirect: redirectHops.some(h => TEMPORARY_REDIRECT_STATUSES.has(h.status)),
    blockedHop,
  }
}
