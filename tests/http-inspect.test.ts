import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import {
  detectCdn,
  extractAllResponseHeaders,
  extractCanonicalFromHtml,
  extractCanonicalFromLinkHeader,
  inspectHsts,
  inspectHttpStatusTarget,
  parseAltSvc,
  parseDnsHttpsJson,
  parseHstsMaxAge,
  parseUrlLines,
  resolveUserAgentPreset,
  traceRedirectChain,
} from '../layers/tools/server/utils/http-inspect.ts'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('/public-transport'))
      return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})
const { assertPublicUrl } = await import('../server/utils/public-fetch.ts')

test('parses Alt-Svc with HTTP/3 protocols, ports, max-age, and persist flags', () => {
  const parsed = parseAltSvc('h3=":443"; ma=86400, h3-29="quic.example.com:8443"; ma=3600; persist=1, h2=":443"; ma=600')

  assert.equal(parsed.supportsHttp3, true)
  assert.equal(parsed.isClear, false)
  assert.deepEqual(parsed.h3Protocols, ['h3', 'h3-29'])
  assert.equal(parsed.primaryMaxAge, 86400)
  assert.deepEqual(parsed.entries, [
    {
      protocol: 'h3',
      authority: ':443',
      host: null,
      port: 443,
      maxAge: 86400,
      persist: false,
    },
    {
      protocol: 'h3-29',
      authority: 'quic.example.com:8443',
      host: 'quic.example.com',
      port: 8443,
      maxAge: 3600,
      persist: true,
    },
    {
      protocol: 'h2',
      authority: ':443',
      host: null,
      port: 443,
      maxAge: 600,
      persist: false,
    },
  ])
})

test('handles Alt-Svc clear, h2-only, and missing headers without claiming HTTP/3 support', () => {
  assert.equal(parseAltSvc('clear').isClear, true)
  assert.equal(parseAltSvc('clear').supportsHttp3, false)
  assert.equal(parseAltSvc('h2=":443"; ma=86400').supportsHttp3, false)
  assert.equal(parseAltSvc(null).supportsHttp3, false)
})

test('traces multi-hop redirects, measures wasted redirect latency, and detects HTTP to HTTPS upgrade', async () => {
  const responses: Record<string, { status: number, statusText: string, headers: Record<string, string>, durationMs: number, htmlCanonical?: string | null }> = {
    'http://example.com/': {
      status: 301,
      statusText: 'Moved Permanently',
      headers: { location: 'https://example.com/' },
      durationMs: 42,
    },
    'https://example.com/': {
      status: 302,
      statusText: 'Found',
      headers: { 'location': '/home', 'strict-transport-security': 'max-age=31536000' },
      durationMs: 38,
    },
    'https://example.com/home': {
      status: 200,
      statusText: 'OK',
      headers: { 'x-robots-tag': 'index, follow' },
      durationMs: 95,
      htmlCanonical: 'https://example.com/home',
    },
  }

  const trace = await traceRedirectChain('http://example.com/', {
    validateUrl: assertPublicUrl,
    fetchHop: async (url) => {
      const fixture = responses[url.toString()]!
      return {
        status: fixture.status,
        statusText: fixture.statusText,
        headers: new Headers(fixture.headers),
        durationMs: fixture.durationMs,
        htmlCanonical: fixture.htmlCanonical,
      }
    },
  })

  assert.equal(trace.redirectCount, 2)
  assert.equal(trace.wastedRedirectMs, 80)
  assert.equal(trace.totalDurationMs, 175)
  assert.equal(trace.finalUrl, 'https://example.com/home')
  assert.equal(trace.finalStatus, 200)
  assert.equal(trace.hasHttpToHttpsUpgrade, true)
  assert.equal(trace.hasHttpsDowngrade, false)
  assert.equal(trace.hasTemporaryRedirect, true)
  assert.equal(trace.loopDetected, false)
  assert.equal(trace.hops[2]?.headers.canonical, 'https://example.com/home')
  assert.equal(trace.hops[2]?.headers.xRobotsTag, 'index, follow')
})

test('stops and reports redirect loops without exceeding hop budget', async () => {
  let requests = 0
  const trace = await traceRedirectChain('https://example.com/a', {
    validateUrl: assertPublicUrl,
    fetchHop: async (url) => {
      requests++
      const next = url.pathname === '/a'
        ? '/b'
        : '/a'
      return {
        status: 302,
        statusText: 'Found',
        headers: new Headers({ location: next }),
        durationMs: 10,
      }
    },
  })

  assert.equal(requests, 2)
  assert.equal(trace.loopDetected, true)
  assert.equal(trace.loopTarget, 'https://example.com/a')
  assert.equal(trace.hops.length, 2)
})

test('blocks SSRF redirect targets before contacting private or loopback hosts', async () => {
  const contacted: string[] = []
  const trace = await traceRedirectChain('https://public.example/', {
    validateUrl: assertPublicUrl,
    fetchHop: async (url) => {
      contacted.push(url.toString())
      return {
        status: 302,
        statusText: 'Found',
        headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
        durationMs: 15,
      }
    },
  })

  assert.deepEqual(contacted, ['https://public.example/'])
  assert.ok(trace.blockedHop)
  assert.equal(trace.blockedHop.url, 'http://169.254.169.254/latest/meta-data/')
  assert.match(trace.blockedHop.reason, /Blocked private IPv4/)
})

test('enforces maxHops and sets maxHopsReached on deep chains', async () => {
  let step = 0
  const trace = await traceRedirectChain('https://example.com/0', {
    maxHops: 3,
    validateUrl: assertPublicUrl,
    fetchHop: async () => {
      step++
      return {
        status: 301,
        statusText: 'Moved Permanently',
        headers: new Headers({ location: `/${step}` }),
        durationMs: 5,
      }
    },
  })

  assert.equal(trace.maxHopsReached, true)
  assert.equal(trace.hops.length, 4)
})

test('parses multiline URL lists while preserving path/query case and deduping case-insensitive hosts', () => {
  const urls = parseUrlLines(`
    http://example.com
    example.org/pricing
    HTTP://EXAMPLE.COM
    https://example.org/Docs?Key=A
    https://example.org/docs?Key=A
    https://example.org/Docs?Key=a
    https://EXAMPLE.ORG/Docs?Key=A
  `, 10)

  assert.deepEqual(urls, [
    'http://example.com',
    'https://example.org/pricing',
    'https://example.org/Docs?Key=A',
    'https://example.org/docs?Key=A',
    'https://example.org/Docs?Key=a',
  ])
})

test('detects CDNs, canonical URLs, and HSTS policies from headers and HTML', () => {
  assert.equal(detectCdn(new Headers({ 'cf-ray': 'abc-SYD', 'server': 'cloudflare' })).provider, 'Cloudflare')
  assert.equal(detectCdn(new Headers({ 'x-vercel-id': 'syd1::123' })).provider, 'Vercel')
  assert.equal(detectCdn(new Headers({ 'x-amz-cf-id': 'cf123' })).provider, 'Amazon CloudFront')

  assert.equal(
    extractCanonicalFromLinkHeader('<https://example.com/canonical>; rel="canonical"'),
    'https://example.com/canonical',
  )
  assert.equal(
    extractCanonicalFromLinkHeader('</app.css>; rel="preload"; as="style", <https://example.com/canon>; title="a, b"; rel="alternate canonical"'),
    'https://example.com/canon',
  )
  assert.equal(
    extractCanonicalFromLinkHeader('</app.css>; rel="preload"; as="style", <https://cdn.example.com>; rel="preconnect"'),
    null,
  )
  assert.equal(
    extractCanonicalFromLinkHeader('<https://example.com/nope>; rel="not-canonical"'),
    null,
  )
  assert.equal(
    extractCanonicalFromHtml('<head><link rel="not-canonical" href="/wrong"><link rel="canonical" href="https://example.com/page"></head>'),
    'https://example.com/page',
  )

  assert.equal(parseHstsMaxAge('max-age=63072000; includeSubDomains; preload'), 63072000)
  assert.equal(parseHstsMaxAge('max-age="86400"'), 86400)
  assert.equal(parseHstsMaxAge('foo-max-age=86400'), null)
  assert.equal(parseHstsMaxAge('max-age=0'), 0)

  assert.deepEqual(inspectHsts('max-age=0; includeSubDomains', true), {
    raw: 'max-age=0; includeSubDomains',
    maxAge: 0,
    status: 'disabled',
    enabled: false,
  })
  assert.deepEqual(inspectHsts('max-age=31536000', false), {
    raw: 'max-age=31536000',
    maxAge: 31536000,
    status: 'ignored-http',
    enabled: false,
  })
  assert.deepEqual(inspectHsts('includeSubDomains', true), {
    raw: 'includeSubDomains',
    maxAge: null,
    status: 'invalid',
    enabled: false,
  })
  assert.deepEqual(inspectHsts('max-age=31536000; includeSubDomains', true), {
    raw: 'max-age=31536000; includeSubDomains',
    maxAge: 31536000,
    status: 'enabled',
    enabled: true,
  })
})

test('parses pathological Link headers in linear time without catastrophic backtracking', () => {
  const adversarial = '<https://example.com/a>; foo=bar '.repeat(4_000)
  const startedAt = performance.now()
  const result = extractCanonicalFromLinkHeader(adversarial)
  const elapsedMs = performance.now() - startedAt

  assert.equal(result, null)
  assert.ok(elapsedMs < 100, `Expected linear-time Link parse under 100ms, got ${elapsedMs.toFixed(1)}ms`)
})

test('accepts valid public URLs with query strings and non-default public ports via assertPublicUrl', () => {
  assert.equal(assertPublicUrl('https://example.com?utm_source=test').toString(), 'https://example.com/?utm_source=test')
  assert.equal(assertPublicUrl('https://example.com:8443/docs?page=2').toString(), 'https://example.com:8443/docs?page=2')
  assert.throws(
    () => assertPublicUrl('http://127.0.0.1:8080/'),
    (err: { statusCode?: number }) => err.statusCode === 422,
  )
  assert.throws(
    () => assertPublicUrl('http://localhost:3000/'),
    (err: { statusCode?: number }) => err.statusCode === 422,
  )
})

test('marks HTTP status checks that hit the redirect cap as truncated errors instead of completed checks', async () => {
  let hop = 0
  const row = await inspectHttpStatusTarget('https://example.com/start', {
    followRedirects: true,
    maxRedirects: 2,
    validateUrl: assertPublicUrl,
    fetchUrl: async () => {
      hop++
      return new Response(null, {
        status: 302,
        statusText: 'Found',
        headers: {
          'location': `/step-${hop}`,
          'strict-transport-security': 'max-age=0',
        },
      })
    },
  })

  assert.equal(row.redirectCount, 2)
  assert.equal(row.redirectLimitReached, true)
  assert.match(row.error ?? '', /Redirect limit exceeded/)
  assert.equal(row.headers?.hstsEnabled, false)
  assert.ok(row.allHeaders.some(h => h.name === 'strict-transport-security'))
})

test('parses Cloudflare DoH HTTPS (type 65) records for ALPN and HTTP/3 support', () => {
  const unquoted = parseDnsHttpsJson({
    Status: 0,
    Answer: [
      {
        name: 'cloudflare.com',
        type: 65,
        TTL: 168,
        data: '1 . alpn=h3,h2 ipv4hint=104.16.132.229',
      },
    ],
  })
  assert.deepEqual(unquoted, {
    checked: true,
    hasHttpsRecord: true,
    advertisesH3: true,
    alpn: ['h3', 'h2'],
  })

  const quoted = parseDnsHttpsJson({
    Answer: [
      {
        type: 65,
        data: '1 . alpn="h3-29,h3,h2" port=443',
      },
    ],
  })
  assert.equal(quoted.advertisesH3, true)
  assert.deepEqual(quoted.alpn, ['h3-29', 'h3', 'h2'])

  const h2Only = parseDnsHttpsJson({
    Answer: [
      {
        type: 65,
        data: '1 . alpn="h2,http/1.1"',
      },
    ],
  })
  assert.equal(h2Only.hasHttpsRecord, true)
  assert.equal(h2Only.advertisesH3, false)
  assert.deepEqual(h2Only.alpn, ['h2', 'http/1.1'])

  // RFC 3597 wire hex: priority=1 (0001), root target (00), key=1 alpn (0001), len=6 (0006), \x02h3\x02h2 (026833026832)
  const wireHex = parseDnsHttpsJson({
    Answer: [
      {
        type: 65,
        data: '\\# 13 00010000010006026833026832',
      },
    ],
  })
  assert.equal(wireHex.hasHttpsRecord, true)
  assert.equal(wireHex.advertisesH3, true)
  assert.deepEqual(wireHex.alpn, ['h3', 'h2'])

  const missing = parseDnsHttpsJson({
    Status: 0,
    Answer: [
      { type: 1, data: '93.184.216.34' },
    ],
  })
  assert.deepEqual(missing, {
    checked: true,
    hasHttpsRecord: false,
    advertisesH3: false,
    alpn: [],
  })
})

test('resolves HTTP status user-agent presets and redacts set-cookie while capping allHeaders', () => {
  assert.equal(resolveUserAgentPreset('googlebot').preset, 'googlebot')
  assert.match(resolveUserAgentPreset('googlebot').userAgent, /Googlebot/)
  assert.equal(resolveUserAgentPreset('chrome').preset, 'chrome')
  assert.match(resolveUserAgentPreset('chrome').userAgent, /Chrome/)
  assert.equal(resolveUserAgentPreset('curl').preset, 'curl')
  assert.match(resolveUserAgentPreset('curl').userAgent, /^curl\//)
  assert.equal(resolveUserAgentPreset('unknown').preset, 'default')

  const headers = new Headers()
  headers.set('set-cookie', 'session=super-secret; HttpOnly')
  for (let i = 0; i < 50; i++)
    headers.set(`x-custom-${i}`, `val-${i}`)

  const extracted = extractAllResponseHeaders(headers)
  assert.equal(extracted.length, 40)
  const cookieHeader = extracted.find(h => h.name === 'set-cookie')
  assert.deepEqual(cookieHeader, { name: 'set-cookie', value: '[redacted]' })
})
