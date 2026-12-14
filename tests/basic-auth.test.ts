import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBasicAuthSnippets, decodeBasicAuth, encodeBasicAuth } from '../layers/tools/app/utils/basic-auth.ts'

test('encodes and decodes ASCII credentials cleanly', () => {
  const encoded = encodeBasicAuth('staging', 'secret123')
  assert.equal(encoded.token, 'c3RhZ2luZzpzZWNyZXQxMjM=')
  assert.equal(encoded.headerValue, 'Basic c3RhZ2luZzpzZWNyZXQxMjM=')
  assert.equal(encoded.headerLine, 'Authorization: Basic c3RhZ2luZzpzZWNyZXQxMjM=')
  assert.equal(encoded.hasColonInUsername, false)

  assert.deepEqual(decodeBasicAuth(encoded.headerLine), {
    _tag: 'ok',
    username: 'staging',
    password: 'secret123',
    token: 'c3RhZ2luZzpzZWNyZXQxMjM=',
  })
})

test('round-trips UTF-8 credentials and preserves colons in passwords', () => {
  const encoded = encodeBasicAuth('üser', 'päss:with:colons:🔑')
  const decoded = decodeBasicAuth(encoded.headerValue)

  assert.deepEqual(decoded, {
    _tag: 'ok',
    username: 'üser',
    password: 'päss:with:colons:🔑',
    token: encoded.token,
  })
})

test('flags usernames containing a colon per RFC 7617', () => {
  const encoded = encodeBasicAuth('bad:user', 'pass')
  assert.equal(encoded.hasColonInUsername, true)
})

test('decodes raw Base64, Basic prefix, and case-insensitive Authorization headers', () => {
  for (const input of [
    'dXNlcjpwYXNz',
    'basic dXNlcjpwYXNz',
    'AUTHORIZATION:   Basic   dXNlcjpwYXNz  ',
  ]) {
    const result = decodeBasicAuth(input)
    assert.deepEqual(result, {
      _tag: 'ok',
      username: 'user',
      password: 'pass',
      token: 'dXNlcjpwYXNz',
    })
  }
})

test('rejects invalid Base64, missing colon, and invalid UTF-8 tokens', () => {
  const invalidBase64 = decodeBasicAuth('Basic !!!not-base64!!!')
  assert.equal(invalidBase64._tag, 'err')

  const missingColon = decodeBasicAuth(`Basic ${btoa('userwithoutcolon')}`)
  assert.equal(missingColon._tag, 'err')

  // 0xFF 0xFE is invalid UTF-8
  const invalidUtf8 = decodeBasicAuth('Basic //4=')
  assert.equal(invalidUtf8._tag, 'err')

  const empty = decodeBasicAuth('   ')
  assert.equal(empty._tag, 'err')
})

test('generates copyable snippets including unlighthouse.config.ts extraHeaders', () => {
  const { headerValue } = encodeBasicAuth('qa', 'preview')
  const snippets = buildBasicAuthSnippets(headerValue, 'staging.example.com')

  assert.equal(snippets.raw, `Authorization: ${headerValue}`)
  assert.equal(snippets.curl, `curl --globoff -H 'Authorization: ${headerValue}' 'https://staging.example.com'`)
  assert.ok(snippets.fetch.includes(`Authorization: '${headerValue}'`))
  assert.ok(snippets.unlighthouse.includes('defineUnlighthouseConfig'))
  assert.ok(snippets.unlighthouse.includes(`site: 'https://staging.example.com'`))
  assert.ok(snippets.unlighthouse.includes(`Authorization: '${headerValue}'`))
})

test('single-quotes cURL arguments to block shell command substitution and escapes single quotes', () => {
  const { headerValue } = encodeBasicAuth('qa', 'preview')
  const dangerousUrl = 'https://staging.example.com/it\'s/$(id)/`whoami`/$HOME'
  const snippets = buildBasicAuthSnippets(headerValue, dangerousUrl)

  assert.equal(
    snippets.curl,
    `curl --globoff -H 'Authorization: ${headerValue}' 'https://staging.example.com/it'\\''s/$(id)/%60whoami%60/$HOME'`,
  )
  assert.ok(!snippets.curl.includes('"'))

  const trickyHeader = `Basic $(id)\`whoami\`'token'`
  const headerSnippets = buildBasicAuthSnippets(trickyHeader, 'https://staging.example.com/a?y=`whoami`')
  assert.equal(
    headerSnippets.curl,
    `curl --globoff -H 'Authorization: Basic $(id)\`whoami\`'\\''token'\\''' 'https://staging.example.com/a?y=\`whoami\`'`,
  )
})

test('preserves trailing slashes on slash-sensitive target URLs in snippets', () => {
  const { headerValue } = encodeBasicAuth('qa', 'preview')
  const snippets = buildBasicAuthSnippets(headerValue, 'https://staging.example.com/api/')

  assert.equal(snippets.curl, `curl --globoff -H 'Authorization: ${headerValue}' 'https://staging.example.com/api/'`)
  assert.ok(snippets.fetch.includes(`fetch('https://staging.example.com/api/'`))
  assert.ok(snippets.unlighthouse.includes(`site: 'https://staging.example.com/api/'`))
})

test('disables cURL URL globbing so literal brackets and braces cannot trigger extra requests', () => {
  const { headerValue } = encodeBasicAuth('qa', 'preview')
  const snippets = buildBasicAuthSnippets(
    headerValue,
    'https://staging.example.com/items?filter[role]=admin&range={1,2}',
  )

  assert.ok(snippets.curl.startsWith('curl --globoff '))
  assert.ok(snippets.curl.includes('filter[role]=admin'))
  assert.ok(snippets.curl.includes('range={1,2}'))
})
