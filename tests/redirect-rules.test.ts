import type { CanonicalVariantRow } from '../layers/tools/app/utils/redirect-rules.ts'
import type { RedirectTraceResult } from '../layers/tools/server/utils/http-inspect.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildRedirectFixSnippets,
  getRedirectMatrixRowStatusColor,
  hasRedirectMatrixRowError,
  shouldShowRedirectFixRules,
  summarizeRedirectMatrix,
} from '../layers/tools/app/utils/redirect-rules.ts'

function traceResult(overrides: Partial<RedirectTraceResult> = {}): RedirectTraceResult {
  return {
    requestedUrl: 'https://example.com/old',
    finalUrl: 'https://example.com/new',
    finalStatus: 200,
    hops: [],
    redirectCount: 2,
    totalDurationMs: 120,
    wastedRedirectMs: 80,
    loopDetected: false,
    loopTarget: null,
    maxHopsReached: false,
    hasHttpToHttpsUpgrade: false,
    hasHttpsDowngrade: false,
    hasTemporaryRedirect: false,
    blockedHop: null,
    ...overrides,
  }
}

test('buildRedirectFixSnippets guards Nuxt routeRules for all cross-origin redirects', () => {
  // Scheme change on same host
  const schemeOnly = buildRedirectFixSnippets(traceResult({
    requestedUrl: 'http://example.com/',
    finalUrl: 'https://example.com/',
    redirectCount: 2,
  }))
  assert.ok(schemeOnly)
  assert.ok(!schemeOnly.nuxt.includes('routeRules:'))
  assert.match(schemeOnly.nuxt, /CDN, reverse proxy, or Nitro server middleware/i)

  // Host change on same scheme (www -> apex)
  const hostOnly = buildRedirectFixSnippets(traceResult({
    requestedUrl: 'https://www.example.com/',
    finalUrl: 'https://example.com/',
    redirectCount: 2,
  }))
  assert.ok(hostOnly)
  assert.ok(!hostOnly.nuxt.includes('routeRules:'))
  assert.match(hostOnly.nuxt, /host or scheme/i)

  // Both host and scheme change with different path
  const crossHostAndPath = buildRedirectFixSnippets(traceResult({
    requestedUrl: 'http://www.example.com/old',
    finalUrl: 'https://example.com/new',
    redirectCount: 2,
  }))
  assert.ok(crossHostAndPath)
  assert.ok(!crossHostAndPath.nuxt.includes('routeRules:'))
  assert.match(crossHostAndPath.nuxt, /CDN, reverse proxy, or Nitro server middleware/i)

  // Same-origin path redirect emits Nuxt routeRules
  const sameOrigin = buildRedirectFixSnippets(traceResult({
    requestedUrl: 'https://example.com/old',
    finalUrl: 'https://example.com/new?ref=1',
    redirectCount: 2,
  }))
  assert.ok(sameOrigin)
  assert.ok(sameOrigin.nuxt.includes('routeRules:'))
  assert.ok(sameOrigin.nuxt.includes('"/old": { redirect: { to: "/new?ref=1", statusCode: 301 } }'))

  // Same-origin query-only redirect returns null to avoid infinite self-redirect rules
  const queryOnly = buildRedirectFixSnippets(traceResult({
    requestedUrl: 'https://example.com/search?q=1',
    finalUrl: 'https://example.com/search?q=1&sort=top',
    redirectCount: 2,
  }))
  assert.equal(queryOnly, null)
})

test('shouldShowRedirectFixRules suppresses unhealthy chains', () => {
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2 })), true)
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2, hasHttpsDowngrade: true })), false)
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2, maxHopsReached: true })), false)
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2, finalStatus: null })), false)
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2, finalStatus: 404 })), false)
  assert.equal(shouldShowRedirectFixRules(traceResult({ redirectCount: 2, finalStatus: 500 })), false)
})

test('matrix error checks and row colors flag HTTPS downgrade, max hops, null status, and 4xx/5xx', () => {
  const cases: Array<{ name: string, overrides: Partial<RedirectTraceResult> }> = [
    {
      name: 'HTTPS downgrade',
      overrides: { hasHttpsDowngrade: true },
    },
    {
      name: 'max hops reached',
      overrides: { maxHopsReached: true },
    },
    {
      name: 'null finalStatus',
      overrides: { finalStatus: null },
    },
    {
      name: '404 finalStatus',
      overrides: { finalStatus: 404 },
    },
    {
      name: '500 finalStatus',
      overrides: { finalStatus: 500 },
    },
    {
      name: 'loop detected',
      overrides: { loopDetected: true },
    },
    {
      name: 'blocked hop',
      overrides: {
        blockedHop: { url: 'http://127.0.0.1/', reason: 'Private IP' },
      },
    },
  ]

  for (const { name, overrides } of cases) {
    const failingResult = traceResult({
      requestedUrl: 'http://example.com/',
      finalUrl: 'https://example.com/',
      redirectCount: 1,
      ...overrides,
    })

    assert.equal(hasRedirectMatrixRowError(failingResult), true, `expected error for ${name}`)
    assert.equal(getRedirectMatrixRowStatusColor(failingResult), 'error', `expected error badge color for ${name}`)

    const rows: CanonicalVariantRow[] = [
      {
        label: 'http://',
        url: 'http://example.com/',
        result: failingResult,
        error: null,
      },
      {
        label: 'https://',
        url: 'https://example.com/',
        result: traceResult({ requestedUrl: 'https://example.com/', finalUrl: 'https://example.com/', redirectCount: 0 }),
        error: null,
      },
    ]

    const summary = summarizeRedirectMatrix(rows)
    assert.equal(summary.hasErrors, true, `expected matrix summary hasErrors for ${name}`)
    assert.equal(summary.clean, false, `expected matrix summary clean=false for ${name}`)
    assert.equal(summary.canonicalUrl, null, `expected no shared canonicalUrl when ${name} fails`)
  }
})

test('matrix summary and row colors mark clean single-hop variants as success', () => {
  const rows: CanonicalVariantRow[] = [
    {
      label: 'http://',
      url: 'http://example.com/',
      result: traceResult({ requestedUrl: 'http://example.com/', finalUrl: 'https://example.com/', redirectCount: 1 }),
      error: null,
    },
    {
      label: 'https://',
      url: 'https://example.com/',
      result: traceResult({ requestedUrl: 'https://example.com/', finalUrl: 'https://example.com/', redirectCount: 0 }),
      error: null,
    },
  ]

  for (const row of rows)
    assert.equal(getRedirectMatrixRowStatusColor(row.result!), 'success')

  const summary = summarizeRedirectMatrix(rows)
  assert.equal(summary.clean, true)
  assert.equal(summary.hasErrors, false)
  assert.equal(summary.canonicalUrl, 'https://example.com/')
})
