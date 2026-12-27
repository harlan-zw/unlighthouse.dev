import type { RequestOptions } from 'node:https'
import { resolve4, resolve6 } from 'node:dns/promises'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'
import { Readable } from 'node:stream'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'

export interface PublicDestination {
  address: string
  family: 4 | 6
}

export interface HostnameResolverOptions {
  ttlMs?: number
  maxEntries?: number
  now?: () => number
}

const DEFAULT_DNS_CACHE_TTL_MS = 60_000
const DEFAULT_DNS_CACHE_MAX_ENTRIES = 500

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, '')
}

/** Deduplicate concurrent DNS lookups and cache non-empty answers for a short TTL. */
export function createHostnameResolver(
  lookup: (hostname: string) => Promise<string[]>,
  options: HostnameResolverOptions = {},
): (hostname: string) => Promise<string[]> {
  const ttlMs = options.ttlMs ?? DEFAULT_DNS_CACHE_TTL_MS
  const maxEntries = options.maxEntries ?? DEFAULT_DNS_CACHE_MAX_ENTRIES
  const now = options.now ?? Date.now
  const cache = new Map<string, { addresses: readonly string[], expiresAt: number }>()
  const inFlight = new Map<string, Promise<string[]>>()

  return async (hostname: string): Promise<string[]> => {
    const key = normalizeHostname(hostname)
    const cached = cache.get(key)
    if (cached) {
      if (now() < cached.expiresAt) {
        cache.delete(key)
        cache.set(key, cached)
        return [...cached.addresses]
      }
      cache.delete(key)
    }

    let pending = inFlight.get(key)
    if (!pending) {
      pending = lookup(key)
        .then((addresses) => {
          if (addresses.length > 0 && ttlMs > 0 && maxEntries > 0) {
            const frozen = [...addresses]
            cache.delete(key)
            while (cache.size >= maxEntries) {
              const oldest = cache.keys().next().value
              if (oldest === undefined)
                break
              cache.delete(oldest)
            }
            cache.set(key, {
              addresses: frozen,
              expiresAt: now() + ttlMs,
            })
            return frozen
          }
          return [...addresses]
        })
        .finally(() => {
          inFlight.delete(key)
        })
      inFlight.set(key, pending)
    }

    return [
      ...(await pending),
    ]
  }
}

async function lookupPublicHostname(hostname: string): Promise<string[]> {
  const answers = await Promise.allSettled([
    resolve4(hostname),
    resolve6(hostname),
  ])
  const addresses: string[] = []
  for (const answer of answers) {
    if (answer.status === 'fulfilled') {
      addresses.push(...answer.value)
      continue
    }
    const code = (answer.reason as NodeJS.ErrnoException)?.code
    if (code !== 'ENODATA' && code !== 'ENOTFOUND')
      throw answer.reason
  }
  return addresses
}

/** Missing records in one family are allowed. Resolver failures never permit a fetch. */
export const resolvePublicHostname = createHostnameResolver(lookupPublicHostname)

export async function fetchPublicDestination(url: URL, init: RequestInit, destination: PublicDestination): Promise<Response> {
  // Workers fetch checks the actual connection against its public-network policy.
  // Unlike Node, Workers cannot pin arbitrary IPs through fetch. TCP also blocks
  // Cloudflare IPs. Keep native fetch and require global_fetch_strictly_public.
  if (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers') {
    // Load the platform module only inside Workers. Node has no such module.
    const { env } = await import('cloudflare:workers')
    // Miniflare supplies an empty version tag. Never trust its unrestricted
    // internet service just because it also exposes Workers globals.
    if (!/^public-egress-v1-[a-f0-9]{40}$/.test(env.CF_VERSION_METADATA?.tag ?? ''))
      throw new Error('Public egress requires a tagged Cloudflare production deployment')
    return fetch(url.toString(), { ...init, redirect: 'manual' })
  }

  const headers = new Headers(init.headers)
  // A caller cannot override the target's identity or HTTP framing.
  headers.set('host', url.host)
  headers.set('accept-encoding', 'identity')
  headers.delete('content-length')
  headers.delete('transfer-encoding')

  return new Promise<Response>((resolve, reject) => {
    const request = url.protocol === 'https:'
      ? httpsRequest
      : httpRequest
    const requestOptions: RequestOptions & { autoSelectFamily: boolean } = {
      method: init.method ?? 'GET',
      headers: Object.fromEntries(headers),
      signal: init.signal ?? undefined,
      agent: false,
      autoSelectFamily: false,
      servername: isIP(url.hostname.replace(/^\[|\]$/g, ''))
        ? ''
        : url.hostname,
      // No second DNS lookup occurs between validation and connection.
      lookup: (_hostname, _options, callback) => callback(null, destination.address, destination.family),
    }
    const outgoing = request(url, requestOptions, (incoming) => {
      const status = incoming.statusCode ?? 502
      const responseHeaders = new Headers()
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) {
          for (const entry of value)
            responseHeaders.append(name, entry)
        }
        else if (value !== undefined) {
          responseHeaders.set(name, value)
        }
      }
      if (init.method?.toUpperCase() === 'HEAD' || [204, 205, 304].includes(status)) {
        incoming.resume()
        resolve(new Response(null, { status, headers: responseHeaders }))
        return
      }
      const encoding = responseHeaders.get('content-encoding')
      const decoder = encoding === 'gzip'
        ? createGunzip()
        : encoding === 'br'
          ? createBrotliDecompress()
          : encoding === 'deflate'
            ? createInflate()
            : null
      if (decoder) {
        incoming.on('error', error => decoder.destroy(error))
        decoder.on('close', () => incoming.destroy())
      }
      const body = Readable.toWeb(decoder
        ? incoming.pipe(decoder)
        : incoming) as ReadableStream<Uint8Array>
      resolve(new Response(body, { status, headers: responseHeaders }))
    })
    outgoing.on('error', reject)
    outgoing.end()
  })
}
