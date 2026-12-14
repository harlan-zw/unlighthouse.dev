import type { H3Event } from 'h3'
import type { RateLimitDatabase } from '../server/utils/rate-limit.ts'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { mockEvent } from 'h3'
import { parseBulkUrlInput, parseSingleUrlInput, readJsonBodyCapped } from '../layers/tools/server/utils/request-body.ts'
import { checkCruxLookupBudget, createRateLimitStore, CRUX_IP_DAILY_LOOKUP_LIMIT, CRUX_SHARED_DAILY_LOOKUP_LIMIT } from '../server/utils/rate-limit.ts'
import { redactAnalyticsHost } from '../server/utils/tool-outcome.ts'

const RATE_LIMITS_DDL = `
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
`

function sqliteDatabase(): RateLimitDatabase & { close: () => void } {
  const db = new DatabaseSync(':memory:')
  db.exec(RATE_LIMITS_DDL)
  return {
    prepare: sql => ({
      bind: (...values) => ({
        first: async <T>(column: string) => {
          await Promise.resolve()
          const row = db.prepare(sql).get(...values as never[]) as Record<string, unknown> | undefined
          return (row?.[column] as T) ?? null
        },
        run: async () => {
          await Promise.resolve()
          const { changes } = db.prepare(sql).run(...values as never[]) as { changes: number }
          return {
            meta: { changes },
          }
        },
      }),
    }),
    close: () => db.close(),
  }
}

function jsonEvent(body: string, headers: Record<string, string> = {}): H3Event {
  return mockEvent('https://unlighthouse.dev/api/tools/http3', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  })
}

test('reads valid JSON bodies within byte cap and rejects oversized or malformed payloads', async () => {
  const ok = await readJsonBodyCapped(jsonEvent('{"url":"https://example.com"}'), 1024)
  assert.deepEqual(ok, { url: 'https://example.com' })

  await assert.rejects(
    () => readJsonBodyCapped(jsonEvent('{"url":"https://example.com"}', { 'content-length': '99999' }), 1024),
    (err: { statusCode?: number }) => err.statusCode === 413,
  )

  const huge = JSON.stringify({ url: `https://example.com/${'a'.repeat(5000)}` })
  await assert.rejects(
    () => readJsonBodyCapped(jsonEvent(huge), 1024),
    (err: { statusCode?: number }) => err.statusCode === 413,
  )

  await assert.rejects(
    () => readJsonBodyCapped(jsonEvent('not-json'), 1024),
    (err: { statusCode?: number }) => err.statusCode === 400,
  )

  await assert.rejects(
    () => readJsonBodyCapped(jsonEvent('["array-not-object"]'), 1024),
    (err: { statusCode?: number }) => err.statusCode === 400,
  )
})

test('returns 400 validation errors for non-string URL inputs instead of throwing TypeError', () => {
  for (const invalid of [
    123,
    null,
    undefined,
    {},
    ['https://example.com'],
    '   ',
  ]) {
    assert.throws(
      () => parseSingleUrlInput({ url: invalid }),
      (err: { statusCode?: number }) => err.statusCode === 400,
    )
  }

  assert.equal(parseSingleUrlInput({ url: '  https://example.com/page  ' }), 'https://example.com/page')

  assert.throws(
    () => parseBulkUrlInput({
      urls: ['https://example.com', 42],
    }),
    (err: { statusCode?: number }) => err.statusCode === 400,
  )
  assert.throws(
    () => parseBulkUrlInput({ urls: 'https://example.com' }),
    (err: { statusCode?: number }) => err.statusCode === 400,
  )
})

test('redacts mixed-case URL schemes down to lowercased hostname for analytics', () => {
  assert.equal(redactAnalyticsHost('HTTP://Example.COM/secret/path?token=abc'), 'example.com')
  assert.equal(redactAnalyticsHost('HtTpS://Sub.Example.ORG:8443/private?x=1'), 'sub.example.org')
  assert.equal(redactAnalyticsHost('example.dev'), 'example.dev')
})

test('enforces per-IP and shared CrUX lookup budgets across each upstream call', async () => {
  const db = sqliteDatabase()
  try {
    const store = createRateLimitStore(db)
    const event = mockEvent('https://unlighthouse.dev/api/tools/bulk-cwv', {
      headers: { 'cf-connecting-ip': '203.0.113.10' },
    })

    // Consume right up to the per-IP CrUX lookup limit.
    await checkCruxLookupBudget(event, CRUX_IP_DAILY_LOOKUP_LIMIT, store)

    // The very next upstream lookup (e.g. an origin fallback) must fail with 429.
    await assert.rejects(
      () => checkCruxLookupBudget(event, 1, store),
      (err: { statusCode?: number }) => err.statusCode === 429,
    )

    // A separate IP still hits the shared daily CrUX budget once global lookups reach the cap.
    const secondIp = mockEvent('https://unlighthouse.dev/api/tools/bulk-cwv', {
      headers: { 'cf-connecting-ip': '203.0.113.11' },
    })
    await store.incrementItem('ratelimit:crux:shared', {
      expiresAt: Math.floor(Date.now() / 1000) + 86_400,
      cost: CRUX_SHARED_DAILY_LOOKUP_LIMIT - CRUX_IP_DAILY_LOOKUP_LIMIT,
    })
    await assert.rejects(
      () => checkCruxLookupBudget(secondIp, 1, store),
      (err: { statusCode?: number }) => err.statusCode === 429,
    )
  }
  finally {
    db.close()
  }
})
