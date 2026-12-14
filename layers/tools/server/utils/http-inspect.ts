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

export interface HstsInspection {
  raw: string | null
  maxAge: number | null
  status: 'enabled' | 'disabled' | 'ignored-http' | 'invalid' | 'missing'
  enabled: boolean
}

export interface DnsHttpsInspection {
  checked: boolean
  hasHttpsRecord: boolean
  advertisesH3: boolean
  alpn: string[]
}

export interface HttpHeaderEntry {
  name: string
  value: string
}

export type HttpStatusUserAgentPreset = 'default' | 'googlebot' | 'chrome' | 'curl'

const USER_AGENT_PRESETS: Record<HttpStatusUserAgentPreset, string> = {
  default: 'UnlighthouseStatusChecker/1.0 (+https://unlighthouse.dev/tools/http-status-checker)',
  googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  curl: 'curl/8.7.1',
}

export function resolveUserAgentPreset(input: unknown): { preset: HttpStatusUserAgentPreset, userAgent: string } {
  const key = typeof input === 'string'
    ? input.trim().toLowerCase()
    : ''
  if (key === 'googlebot' || key === 'chrome' || key === 'curl' || key === 'default')
    return { preset: key, userAgent: USER_AGENT_PRESETS[key] }
  return { preset: 'default', userAgent: USER_AGENT_PRESETS.default }
}

const MAX_ALL_HEADERS = 40
const REDACTED_HEADERS = new Set(['set-cookie'])

export function extractAllResponseHeaders(headers: Headers, max = MAX_ALL_HEADERS): HttpHeaderEntry[] {
  const entries: HttpHeaderEntry[] = []
  headers.forEach((value, name) => {
    if (entries.length >= max)
      return
    const lower = name.toLowerCase()
    entries.push({
      name: lower,
      value: REDACTED_HEADERS.has(lower)
        ? '[redacted]'
        : value,
    })
  })
  return entries
}

const ALPN_PARAM_RE = /\balpn=(?:"([^"]+)"|(\S+))/gi

function extractAlpnFromWireHex(data: string): string[] {
  // RFC 3597 unknown-RR wire format: `\# <len> <hex...>`
  const match = /^\\#\s+\d+\s+([0-9a-f][0-9a-f\s]*)$/i.exec(data.trim())
  if (!match)
    return []
  const hex = match[1]!.replace(/\s+/g, '')
  if (hex.length < 6 || hex.length % 2 !== 0)
    return []

  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)

  // Skip 2-byte SvcPriority and wire-encoded TargetName labels
  let offset = 2
  while (offset < bytes.length) {
    const labelLen = bytes[offset++]!
    if (labelLen === 0)
      break
    offset += labelLen
  }

  // Parse SvcParams (2-byte key, 2-byte length, value). Key 1 = alpn.
  const alpn: string[] = []
  while (offset + 4 <= bytes.length) {
    const key = (bytes[offset]! << 8) | bytes[offset + 1]!
    const valLen = (bytes[offset + 2]! << 8) | bytes[offset + 3]!
    offset += 4
    if (offset + valLen > bytes.length)
      break
    if (key === 1) {
      let cursor = offset
      const end = offset + valLen
      while (cursor < end) {
        const protoLen = bytes[cursor++]!
        if (protoLen === 0 || cursor + protoLen > end)
          break
        const proto = new TextDecoder().decode(bytes.subarray(cursor, cursor + protoLen)).trim()
        if (proto)
          alpn.push(proto)
        cursor += protoLen
      }
    }
    offset += valLen
  }
  return alpn
}

/** Parse Cloudflare DoH JSON (`type=HTTPS`, RR type 65) answers for ALPN and HTTP/3 advertisement. */
export function parseDnsHttpsJson(payload: unknown): DnsHttpsInspection {
  const answers = (payload && typeof payload === 'object' && Array.isArray((payload as { Answer?: unknown }).Answer))
    ? (payload as { Answer: unknown[] }).Answer
    : []

  const httpsData: string[] = []
  for (const item of answers) {
    if (!item || typeof item !== 'object')
      continue
    const record = item as { type?: unknown, data?: unknown }
    if (record.type === 65 && typeof record.data === 'string' && record.data.trim())
      httpsData.push(record.data)
  }

  const seen = new Set<string>()
  const alpn: string[] = []

  const addProtocol = (proto: string) => {
    const cleaned = proto.trim().replace(/^"|"$/g, '')
    if (!cleaned || seen.has(cleaned))
      return
    seen.add(cleaned)
    alpn.push(cleaned)
  }

  for (const data of httpsData) {
    let matchedText = false
    for (const match of data.matchAll(ALPN_PARAM_RE)) {
      matchedText = true
      const rawList = match[1] ?? match[2] ?? ''
      for (const token of rawList.split(','))
        addProtocol(token)
    }
    if (!matchedText && data.trimStart().startsWith('\\#')) {
      for (const token of extractAlpnFromWireHex(data))
        addProtocol(token)
    }
  }

  return {
    checked: true,
    hasHttpsRecord: httpsData.length > 0,
    advertisesH3: alpn.some(proto => HTTP3_PROTOCOL_RE.test(proto)),
    alpn,
  }
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])
const TEMPORARY_REDIRECT_STATUSES = new Set([302, 307])
const HTTP3_PROTOCOL_RE = /^h3[-a-z0-9]*$/i
const MAX_LINK_HEADER_LENGTH = 8_192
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

/** Canonicalize scheme and hostname for deduping while preserving case-sensitive path and query strings. */
function canonicalUrlDedupeKey(normalized: string): string {
  try {
    return new URL(normalized).toString()
  }
  catch {
    return normalized.replace(/^(https?:\/\/[^/?#]+)/i, match => match.toLowerCase())
  }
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
    const key = canonicalUrlDedupeKey(normalized)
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

function hasCanonicalRelToken(relValue: string): boolean {
  for (const token of relValue.trim().split(/\s+/)) {
    if (token.toLowerCase() === 'canonical')
      return true
  }
  return false
}

/**
 * Extract canonical URL from an RFC 8288 HTTP `Link` header in a single linear pass.
 * Caps scanned header length to prevent CPU exhaustion on pathological headers.
 */
export function extractCanonicalFromLinkHeader(linkHeader: string | null): string | null {
  if (!linkHeader)
    return null

  const input = linkHeader.length > MAX_LINK_HEADER_LENGTH
    ? linkHeader.slice(0, MAX_LINK_HEADER_LENGTH)
    : linkHeader

  let i = 0
  const len = input.length

  while (i < len) {
    // Skip leading whitespace and stray commas between entries.
    while (i < len && (input[i] === ' ' || input[i] === '\t' || input[i] === ','))
      i++
    if (i >= len)
      break

    // Each RFC 8288 link-value must start with `<URI-Reference>`.
    let uri = ''
    if (input[i] === '<') {
      const closeIdx = input.indexOf('>', i + 1)
      if (closeIdx === -1)
        break
      uri = input.slice(i + 1, closeIdx).trim()
      i = closeIdx + 1
    }
    else {
      // Skip malformed entry until next unquoted comma.
      let inQuotes = false
      while (i < len) {
        const ch = input[i]!
        if (ch === '"' && input[i - 1] !== '\\')
          inQuotes = !inQuotes
        else if (ch === ',' && !inQuotes)
          break
        i++
      }
      continue
    }

    // Parse `;`-separated link-params until an unquoted comma or end of header.
    let isCanonical = false
    while (i < len) {
      while (i < len && (input[i] === ' ' || input[i] === '\t'))
        i++
      if (i >= len || input[i] === ',') {
        if (i < len && input[i] === ',')
          i++
        break
      }
      if (input[i] !== ';') {
        // Unexpected token; advance to next `;` or `,` outside quotes.
        let inQuotes = false
        while (i < len) {
          const ch = input[i]!
          if (ch === '"' && input[i - 1] !== '\\')
            inQuotes = !inQuotes
          else if (!inQuotes && (ch === ';' || ch === ','))
            break
          i++
        }
        continue
      }

      i++ // consume ';'
      while (i < len && (input[i] === ' ' || input[i] === '\t'))
        i++

      const nameStart = i
      while (i < len && input[i] !== '=' && input[i] !== ';' && input[i] !== ',')
        i++
      const paramName = input.slice(nameStart, i).trim().toLowerCase()

      let paramVal = ''
      if (i < len && input[i] === '=') {
        i++ // consume '='
        while (i < len && (input[i] === ' ' || input[i] === '\t'))
          i++
        if (i < len && input[i] === '"') {
          i++ // consume opening quote
          let value = ''
          while (i < len) {
            const ch = input[i]!
            if (ch === '\\' && i + 1 < len) {
              value += input[i + 1]!
              i += 2
              continue
            }
            if (ch === '"') {
              i++ // consume closing quote
              break
            }
            value += ch
            i++
          }
          paramVal = value
        }
        else {
          const valStart = i
          while (i < len && input[i] !== ';' && input[i] !== ',')
            i++
          paramVal = input.slice(valStart, i).trim()
        }
      }

      if (paramName === 'rel' && hasCanonicalRelToken(paramVal))
        isCanonical = true
    }

    if (isCanonical && uri)
      return uri
  }

  return null
}

/** Extract `<link rel="canonical" href="...">` from an HTML head snippet. */
export function extractCanonicalFromHtml(html: string): string | null {
  for (const match of html.matchAll(HTML_CANONICAL_LINK_RE)) {
    const tag = match[0]
    const relMatch = tag.match(HTML_REL_RE)
    const rel = relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? ''
    if (!hasCanonicalRelToken(rel))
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

/** Parse `max-age=<seconds>` from an RFC 6797 HSTS header. */
export function parseHstsMaxAge(hsts: string | null): number | null {
  if (!hsts)
    return null
  for (const directive of hsts.split(';')) {
    const trimmed = directive.trim()
    if (!trimmed)
      continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1)
      continue
    const key = trimmed.slice(0, eqIdx).trim().toLowerCase()
    if (key !== 'max-age')
      continue
    const rawValue = trimmed.slice(eqIdx + 1).trim().replace(/^"|"$/g, '')
    if (!/^\d+$/.test(rawValue))
      return null
    const seconds = Number.parseInt(rawValue, 10)
    return Number.isSafeInteger(seconds) && seconds >= 0
      ? seconds
      : null
  }
  return null
}

/**
 * Evaluate whether an HSTS header enforces HTTPS under RFC 6797.
 * Browsers ignore HSTS over plain HTTP and treat `max-age=0` as an explicit disable.
 */
export function inspectHsts(hsts: string | null, isHttps: boolean): HstsInspection {
  const raw = hsts?.trim() || null
  if (!raw) {
    return {
      raw: null,
      maxAge: null,
      status: 'missing',
      enabled: false,
    }
  }
  const maxAge = parseHstsMaxAge(raw)
  if (!isHttps) {
    return {
      raw,
      maxAge,
      status: 'ignored-http',
      enabled: false,
    }
  }
  if (maxAge === null) {
    return {
      raw,
      maxAge: null,
      status: 'invalid',
      enabled: false,
    }
  }
  if (maxAge === 0) {
    return {
      raw,
      maxAge: 0,
      status: 'disabled',
      enabled: false,
    }
  }
  return {
    raw,
    maxAge,
    status: 'enabled',
    enabled: true,
  }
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

export interface HttpStatusHeaders {
  cacheControl: string | null
  contentEncoding: string | null
  contentType: string | null
  xRobotsTag: string | null
  server: string | null
  strictTransportSecurity: string | null
  hstsEnabled: boolean
  isHttps: boolean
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
  redirectLimitReached?: boolean
  durationMs: number | null
  headers: HttpStatusHeaders | null
  allHeaders: HttpHeaderEntry[]
  error?: string
}

export interface InspectHttpStatusOptions {
  followRedirects: boolean
  maxRedirects?: number
  validateUrl: (rawUrl: string) => URL
  fetchUrl: (url: URL) => Promise<Response>
  now?: () => number
}

function extractStatusHeaders(headers: Headers, isHttps: boolean): HttpStatusHeaders {
  const hstsInfo = inspectHsts(headers.get('strict-transport-security'), isHttps)
  return {
    cacheControl: headers.get('cache-control'),
    contentEncoding: headers.get('content-encoding'),
    contentType: headers.get('content-type'),
    xRobotsTag: headers.get('x-robots-tag'),
    server: headers.get('server'),
    strictTransportSecurity: hstsInfo.raw,
    hstsEnabled: hstsInfo.enabled,
    isHttps,
    contentSecurityPolicy: headers.get('content-security-policy'),
    xFrameOptions: headers.get('x-frame-options'),
    xContentTypeOptions: headers.get('x-content-type-options'),
  }
}

/**
 * Inspect HTTP status and headers for a single URL, explicitly flagging
 * truncated redirect chains when `maxRedirects` is hit while `followRedirects` is on.
 */
export async function inspectHttpStatusTarget(
  rawUrl: string,
  options: InspectHttpStatusOptions,
): Promise<HttpStatusRow> {
  const maxRedirects = options.maxRedirects ?? 5
  const now = options.now ?? Date.now

  let current: URL
  try {
    current = options.validateUrl(rawUrl)
  }
  catch (err) {
    return {
      url: rawUrl,
      finalUrl: null,
      initialStatus: null,
      finalStatus: null,
      statusText: null,
      redirectCount: 0,
      redirectLimitReached: false,
      durationMs: null,
      headers: null,
      allHeaders: [],
      error: err instanceof Error
        ? err.message
        : 'Invalid or non-public URL.',
    }
  }

  const startedAt = now()
  let initialStatus: number | null = null
  let redirectCount = 0

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const response = await options.fetchUrl(current)
      if (initialStatus === null)
        initialStatus = response.status

      const location = response.headers.get('location')
      const isRedirect = REDIRECT_STATUSES.has(response.status) && Boolean(location)
      await response.body?.cancel().catch(() => {
        // Cancel failure on an already-closed stream does not affect header inspection.
      })

      if (!isRedirect || !options.followRedirects) {
        return {
          url: rawUrl,
          finalUrl: current.toString(),
          initialStatus,
          finalStatus: response.status,
          statusText: response.statusText || null,
          redirectCount,
          redirectLimitReached: false,
          durationMs: Math.max(0, now() - startedAt),
          headers: extractStatusHeaders(response.headers, current.protocol === 'https:'),
          allHeaders: extractAllResponseHeaders(response.headers),
        }
      }

      if (hop === maxRedirects) {
        return {
          url: rawUrl,
          finalUrl: current.toString(),
          initialStatus,
          finalStatus: response.status,
          statusText: response.statusText || null,
          redirectCount,
          redirectLimitReached: true,
          durationMs: Math.max(0, now() - startedAt),
          headers: extractStatusHeaders(response.headers, current.protocol === 'https:'),
          allHeaders: extractAllResponseHeaders(response.headers),
          error: `Redirect limit exceeded (stopped after ${maxRedirects} redirects).`,
        }
      }

      redirectCount++
      current = options.validateUrl(new URL(location!, current).toString())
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
      redirectLimitReached: false,
      durationMs: Math.max(0, now() - startedAt),
      headers: null,
      allHeaders: [],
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
    redirectLimitReached: true,
    durationMs: Math.max(0, now() - startedAt),
    headers: null,
    allHeaders: [],
    error: `Redirect limit exceeded (stopped after ${maxRedirects} redirects).`,
  }
}
