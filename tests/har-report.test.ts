import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCurlCommand,
  buildSanitizedHarSummary,
  parseHar,
  sanitizeRawHarDocument,
  sanitizeUrlSecrets,
} from '../layers/tools/app/utils/har.ts'

function harEntry(overrides: Record<string, unknown> = {}) {
  return {
    startedDateTime: '2026-08-17T20:59:00.000Z',
    time: 120,
    request: { url: 'https://example.com/app.js', method: 'GET', httpVersion: 'h2' },
    response: {
      status: 200,
      content: { size: 2048, mimeType: 'text/javascript' },
    },
    timings: {
      blocked: 10,
      dns: 5,
      connect: 5,
      ssl: 0,
      send: 0,
      wait: 80,
      receive: 20,
    },
    ...overrides,
  }
}

test('rejects text that is not JSON without throwing', () => {
  const result = parseHar('not json at all')

  assert.equal(result._tag, 'Err')
  assert.equal(result._tag === 'Err' && result.reason, 'invalid-json')
})

test('rejects a JSON document with no log entries', () => {
  const result = parseHar(JSON.stringify({
    log: { version: '1.2' },
  }))

  assert.equal(result._tag, 'Err')
  assert.equal(result._tag === 'Err' && result.reason, 'invalid-har')
})

test('rejects a HAR whose entries are not a list', () => {
  const result = parseHar(JSON.stringify({
    log: {
      entries: { url: 'https://example.com' },
    },
  }))

  assert.equal(result._tag, 'Err')
  assert.equal(result._tag === 'Err' && result.reason, 'invalid-har')
})

test('parses a HAR into totals a reader can act on', () => {
  const result = parseHar(JSON.stringify({
    log: {
      version: '1.2',
      pages: [
        {
          id: 'page_1',
          title: 'Example',
          pageTimings: { onLoad: 900 },
        },
      ],
      entries: [
        harEntry(),
        harEntry({
          startedDateTime: '2026-08-17T20:59:00.500Z',
          request: { url: 'https://cdn.example.org/logo.png', method: 'GET', httpVersion: 'h2' },
          response: {
            status: 304,
            content: { size: 512, mimeType: 'image/png' },
          },
        }),
      ],
    },
  }))

  assert.equal(result._tag, 'Ok')
  if (result._tag !== 'Ok')
    return

  assert.equal(result.report.totalRequests, 2)
  assert.equal(result.report.totalSize, 2560)
  assert.equal(result.report.pages[0]?.title, 'Example')
  assert.equal(result.report.cacheStats.hits, 1)
  assert.deepEqual(
    result.report.domainBreakdown.map(domain => domain.domain).sort(),
    ['cdn.example.org', 'example.com'],
  )
})

test('keeps an entry with no request object out of the report instead of failing', () => {
  const result = parseHar(JSON.stringify({
    log: {
      entries: [
        harEntry(),
        { startedDateTime: '2026-08-17T20:59:01.000Z' },
      ],
    },
  }))

  assert.equal(result._tag, 'Ok')
  assert.equal(result._tag === 'Ok' && result.report.totalRequests, 1)
})

test('sanitizeUrlSecrets strips userinfo, redacts query and hash secrets, and preserves relative URLs', () => {
  assert.equal(
    sanitizeUrlSecrets('https://alice:hunter2@api.example.com/v1/items'),
    'https://api.example.com/v1/items',
  )
  assert.equal(
    sanitizeUrlSecrets('https://alice@api.example.com/v1/items'),
    'https://api.example.com/v1/items',
  )
  assert.equal(
    sanitizeUrlSecrets('/oauth/callback?code=secret123&state=ok'),
    '/oauth/callback?code=REDACTED&state=ok',
  )
  assert.equal(
    sanitizeUrlSecrets('/app/cb#access_token=eyJ123&id_token=eyJ456&token_type=bearer'),
    '/app/cb#access_token=REDACTED&id_token=REDACTED&token_type=bearer',
  )
  assert.equal(
    sanitizeUrlSecrets('https://app.example.com/#/auth?refresh_token=secret&next=/home'),
    'https://app.example.com/#/auth?refresh_token=REDACTED&next=%2Fhome',
  )
  assert.equal(
    sanitizeUrlSecrets('//alice:secret@cdn.example.com/a.js?api_key=xyz#token=abc'),
    '//cdn.example.com/a.js?api_key=REDACTED#token=REDACTED',
  )
  assert.equal(
    sanitizeUrlSecrets('https://example.com/docs#section-2'),
    'https://example.com/docs#section-2',
  )
})

test('sanitizes location, referer, :path, page titles, initiators, and websocket messages in HAR exports', () => {
  const rawHar = JSON.stringify({
    log: {
      version: '1.2',
      pages: [
        {
          id: 'page_1',
          title: 'https://user:pass@example.com/callback?code=secret#access_token=abc',
        },
        {
          id: 'page_2',
          title: 'Dashboard',
        },
      ],
      entries: [
        {
          startedDateTime: '2026-08-17T20:59:00.000Z',
          time: 120,
          _initiator: {
            type: 'script',
            url: 'https://user:pass@example.com/app.js?token=topsecret',
            stack: {
              callFrames: [
                { url: 'https://example.com/chunk.js?api_key=k123' },
              ],
              parent: {
                callFrames: [
                  { url: '/boot.js?auth=secret#id_token=jwt' },
                ],
              },
            },
          },
          _webSocketMessages: [
            {
              type: 'send',
              time: 1,
              opcode: 1,
              data: '{"token":"secret"}',
            },
          ],
          request: {
            url: 'https://user:pass@example.com/auth?token=abc#access_token=def',
            method: 'POST',
            httpVersion: 'h2',
            headers: [
              { name: ':path', value: '/auth?token=abc&ok=1' },
              { name: 'Authorization', value: 'Bearer top-secret' },
              { name: 'Referer', value: 'https://user:pass@example.com/login?code=secret#id_token=jwt123' },
              { name: 'Accept', value: 'application/json' },
            ],
            cookies: [
              { name: 'sid', value: 'secret' },
            ],
            postData: { mimeType: 'application/json', text: '{"password":"secret"}' },
          },
          response: {
            status: 302,
            redirectURL: '/next?token=secret#access_token=abc',
            headers: [
              { name: 'Set-Cookie', value: 'sid=secret; HttpOnly' },
              { name: 'Location', value: '/oauth/done?code=secret#access_token=xyz' },
              { name: 'Content-Location', value: 'https://alice:pw@example.com/resource?api_key=k123' },
              { name: 'Content-Type', value: 'application/json' },
            ],
            cookies: [
              { name: 'sid', value: 'secret' },
            ],
            content: {
              size: 42,
              mimeType: 'application/json',
              text: '{"secret":true}',
              encoding: 'utf8',
            },
          },
        },
      ],
    },
  })

  // Raw HAR export path
  const rawSanitized = sanitizeRawHarDocument(rawHar) as any
  assert.ok(rawSanitized)
  assert.equal(rawSanitized.log.pages[0].title, 'https://example.com/callback?code=REDACTED#access_token=REDACTED')
  assert.equal(rawSanitized.log.pages[1].title, 'Dashboard')
  const rawEntry = rawSanitized.log.entries[0]
  assert.equal(rawEntry.request.url, 'https://example.com/auth?token=REDACTED#access_token=REDACTED')
  assert.equal(rawEntry.request.postData, undefined)
  assert.deepEqual(rawEntry.request.cookies, [])
  assert.deepEqual(rawEntry.request.headers, [
    { name: ':path', value: '/auth?token=REDACTED&ok=1' },
    { name: 'Referer', value: 'https://example.com/login?code=REDACTED#id_token=REDACTED' },
    { name: 'Accept', value: 'application/json' },
  ])
  assert.equal(rawEntry._initiator.url, 'https://example.com/app.js?token=REDACTED')
  assert.equal(rawEntry._initiator.stack.callFrames[0].url, 'https://example.com/chunk.js?api_key=REDACTED')
  assert.equal(rawEntry._initiator.stack.parent.callFrames[0].url, '/boot.js?auth=REDACTED#id_token=REDACTED')
  assert.equal(rawEntry._webSocketMessages, undefined)
  assert.equal(rawEntry.response.redirectURL, '/next?token=REDACTED#access_token=REDACTED')
  assert.equal(rawEntry.response.content.text, undefined)
  assert.equal(rawEntry.response.content.encoding, undefined)
  assert.deepEqual(rawEntry.response.headers, [
    { name: 'Location', value: '/oauth/done?code=REDACTED#access_token=REDACTED' },
    { name: 'Content-Location', value: 'https://example.com/resource?api_key=REDACTED' },
    { name: 'Content-Type', value: 'application/json' },
  ])

  // Fallback summary export path
  const parsed = parseHar(rawHar)
  assert.equal(parsed._tag, 'Ok')
  if (parsed._tag !== 'Ok')
    return

  const summary = buildSanitizedHarSummary(parsed.report) as any
  const summaryEntry = summary.log.entries[0]
  assert.equal(summaryEntry.request.url, 'https://example.com/auth?token=REDACTED#access_token=REDACTED')
  assert.deepEqual(summaryEntry.request.headers, [
    { name: ':path', value: '/auth?token=REDACTED&ok=1' },
    { name: 'referer', value: 'https://example.com/login?code=REDACTED#id_token=REDACTED' },
    { name: 'accept', value: 'application/json' },
  ])
  assert.deepEqual(summaryEntry.response.headers, [
    { name: 'location', value: '/oauth/done?code=REDACTED#access_token=REDACTED' },
    { name: 'content-location', value: 'https://example.com/resource?api_key=REDACTED' },
    { name: 'content-type', value: 'application/json' },
  ])
})

test('buildCurlCommand places flags before --, emits quoted URL after --, and rejects unsafe schemes', () => {
  const ok = buildCurlCommand({
    url: 'https://example.com/api/items?a=1&b=2',
    method: 'POST',
    headers: {
      request: {
        ':authority': 'example.com',
        'host': 'example.com',
        'content-length': '12',
        'accept': 'application/json',
        'x-test': 'o\'reilly',
      },
      response: {},
    },
  })

  assert.equal(ok._tag, 'Ok')
  if (ok._tag !== 'Ok')
    return

  const lines = ok.command.split(' \\\n  ')
  const separatorIndex = lines.indexOf('--')
  assert.ok(separatorIndex > 0, 'expected -- option terminator')
  assert.equal(lines[separatorIndex + 1], '\'https://example.com/api/items?a=1&b=2\'')
  assert.equal(lines.length, separatorIndex + 2, 'URL should be the only argument after --')

  const flagsBefore = lines.slice(0, separatorIndex)
  assert.ok(flagsBefore.includes('-X \'POST\''))
  assert.ok(flagsBefore.includes('-H \'accept: application/json\''))
  assert.ok(flagsBefore.includes('-H \'x-test: o\'\\\'\'reilly\''))
  assert.ok(!flagsBefore.some(flag => flag.includes('content-length') || flag.includes('host:') || flag.includes(':authority')))

  for (const unsafeUrl of [
    'file:///etc/passwd',
    'ftp://example.com/archive.tar',
    'data:text/plain;base64,SGVsbG8=',
    'javascript:alert(1)',
    'chrome-extension://abcdef/popup.html',
  ]) {
    const res = buildCurlCommand({
      url: unsafeUrl,
      method: 'GET',
      headers: { request: {}, response: {} },
    })
    assert.equal(res._tag, 'Err', `expected ${unsafeUrl} to be rejected`)
    assert.equal(res._tag === 'Err' && res.reason, 'unsupported-scheme')
  }

  for (const invalidUrl of [
    '--config=/etc/passwd',
    '-K /etc/passwd',
    '/relative/path',
    '',
  ]) {
    const res = buildCurlCommand({
      url: invalidUrl,
      method: 'GET',
      headers: { request: {}, response: {} },
    })
    assert.equal(res._tag, 'Err', `expected ${invalidUrl} to be rejected`)
    assert.equal(res._tag === 'Err' && res.reason, 'invalid-url')
  }
})
