import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import {
  detectCdn,
  extractCanonicalFromHtml,
  extractCanonicalFromLinkHeader,
  parseAltSvc,
  parseHstsMaxAge,
  parseUrlLines,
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

test('parses multiline URL lists while preserving http:// schemes, deduping, and capping length', () => {
  const urls = parseUrlLines(`
    http://example.com
    example.org/pricing
    HTTP://EXAMPLE.COM
    https://a.example
    https://b.example
  `, 3)

  assert.deepEqual(urls, [
    'http://example.com',
    'https://example.org/pricing',
    'https://a.example',
  ])
})

test('detects CDNs, canonical URLs, and HSTS max-age from headers and HTML', () => {
  assert.equal(detectCdn(new Headers({ 'cf-ray': 'abc-SYD', 'server': 'cloudflare' })).provider, 'Cloudflare')
  assert.equal(detectCdn(new Headers({ 'x-vercel-id': 'syd1::123' })).provider, 'Vercel')
  assert.equal(detectCdn(new Headers({ 'x-amz-cf-id': 'cf123' })).provider, 'Amazon CloudFront')

  assert.equal(
    extractCanonicalFromLinkHeader('<https://example.com/canonical>; rel="canonical"'),
    'https://example.com/canonical',
  )
  assert.equal(
    extractCanonicalFromHtml('<head><link rel="stylesheet" href="/app.css"><link rel="canonical" href="https://example.com/page"></head>'),
    'https://example.com/page',
  )
  assert.equal(parseHstsMaxAge('max-age=63072000; includeSubDomains; preload'), 63072000)
})
