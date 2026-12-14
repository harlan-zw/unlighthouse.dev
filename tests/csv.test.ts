import assert from 'node:assert/strict'
import test from 'node:test'
import { sanitizeCsvCell, serializeCsv } from '../layers/tools/app/utils/csv.ts'

test('neutralizes spreadsheet formula injection prefixes before CSV quoting', () => {
  const payloads = [
    '=cmd|\'/C calc\'!A0',
    '+1+1',
    '-2+3',
    '@SUM(1+1)',
    '\t=HYPERLINK("https://evil.example")',
    '\r=1+1',
    '  =1+1',
    ' \t +cmd',
  ]

  for (const payload of payloads) {
    const cell = sanitizeCsvCell(payload)
    assert.ok(cell.startsWith('"\''), `Expected formula payload to be prefixed with quote: ${payload} -> ${cell}`)
  }
})

test('leaves normal URLs, numbers, and text untouched while escaping quotes', () => {
  assert.equal(sanitizeCsvCell('https://example.com/path?a=1&b=2'), '"https://example.com/path?a=1&b=2"')
  assert.equal(sanitizeCsvCell('200'), '"200"')
  assert.equal(sanitizeCsvCell('max-age=3600, "public"'), '"max-age=3600, ""public"""')
})

test('serializes headers and rows safely across untrusted fields', () => {
  const csv = serializeCsv(
    ['URL', 'Server'],
    [
      ['https://example.com/', '=HYPERLINK("https://evil.example","click")'],
      ['https://example.org/', 'cloudflare'],
    ],
  )

  assert.equal(csv, [
    '"URL","Server"',
    '"https://example.com/","\'=HYPERLINK(""https://evil.example"",""click"")"',
    '"https://example.org/","cloudflare"',
  ].join('\n'))
})
