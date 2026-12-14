export interface BasicAuthEncoded {
  token: string
  headerValue: string
  headerLine: string
  hasColonInUsername: boolean
}

export type BasicAuthDecodeResult
  = | { _tag: 'ok', username: string, password: string, token: string }
    | { _tag: 'err', reason: string }

export interface BasicAuthSnippets {
  raw: string
  curl: string
  fetch: string
  unlighthouse: string
}

const AUTH_PREFIX_RE = /^(?:authorization\s*:\s*)?(?:basic\s+)?/i
const BASE64_RE = /^[A-Z0-9+/]*={0,2}$/i

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes)
    binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBytes(token: string): Uint8Array | null {
  if (!token || token.length % 4 !== 0 || !BASE64_RE.test(token))
    return null
  try {
    const binary = atob(token)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++)
      bytes[i] = binary.charCodeAt(i)
    return bytes
  }
  catch {
    return null
  }
}

/** Encode credentials to an RFC 7617 HTTP Basic Authentication header using UTF-8. */
export function encodeBasicAuth(username: string, password: string): BasicAuthEncoded {
  const bytes = new TextEncoder().encode(`${username}:${password}`)
  const token = bytesToBase64(bytes)
  const headerValue = `Basic ${token}`
  return {
    token,
    headerValue,
    headerLine: `Authorization: ${headerValue}`,
    hasColonInUsername: username.includes(':'),
  }
}

/** Decode an Authorization header, `Basic <token>`, or raw Base64 string back to credentials. */
export function decodeBasicAuth(input: string): BasicAuthDecodeResult {
  const token = input.trim().replace(AUTH_PREFIX_RE, '').replace(/\s+/g, '')
  if (!token)
    return { _tag: 'err', reason: 'Enter a Basic Auth header or Base64 token to decode.' }

  const bytes = base64ToBytes(token)
  if (!bytes)
    return { _tag: 'err', reason: 'Invalid Base64 token. Check for missing padding or invalid characters.' }

  let decoded: string
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  }
  catch {
    return { _tag: 'err', reason: 'Token is valid Base64, but does not contain valid UTF-8 text.' }
  }

  const separatorIndex = decoded.indexOf(':')
  if (separatorIndex === -1)
    return { _tag: 'err', reason: 'Decoded value is missing a colon separating username and password.' }

  return {
    _tag: 'ok',
    username: decoded.slice(0, separatorIndex),
    password: decoded.slice(separatorIndex + 1),
    token,
  }
}

function sanitizeTargetUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim()
  if (!trimmed)
    return 'https://staging.example.com'
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
  try {
    const parsed = new URL(withScheme)
    const serialized = parsed.toString()
    if (parsed.pathname === '/' && !parsed.search && !parsed.hash && !trimmed.endsWith('/'))
      return serialized.slice(0, -1)
    return serialized
  }
  catch {
    return 'https://staging.example.com'
  }
}

function quoteShellArg(value: string): string {
  return `'${value.replace(/'/g, '\'\\\'\'')}'`
}

function escapeJsSingleQuoted(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')
}

/** Build ready-to-copy header and config snippets from a `Basic <token>` header value. */
export function buildBasicAuthSnippets(headerValue: string, targetUrl?: string): BasicAuthSnippets {
  const url = sanitizeTargetUrl(targetUrl)
  const escapedUrlJs = escapeJsSingleQuoted(url)
  const escapedHeaderJs = escapeJsSingleQuoted(headerValue)

  return {
    raw: `Authorization: ${headerValue}`,
    curl: `curl --globoff -H ${quoteShellArg(`Authorization: ${headerValue}`)} ${quoteShellArg(url)}`,
    fetch: `fetch('${escapedUrlJs}', {\n  headers: {\n    Authorization: '${escapedHeaderJs}',\n  },\n})`,
    unlighthouse: [
      `import { defineUnlighthouseConfig } from 'unlighthouse/config'`,
      '',
      'export default defineUnlighthouseConfig({',
      `  site: '${escapedUrlJs}',`,
      '  extraHeaders: {',
      `    Authorization: '${escapedHeaderJs}',`,
      '  },',
      '})',
    ].join('\n'),
  }
}
