import type { H3Event } from 'h3'
import { defineEventHandler, getRequestURL, sendRedirect, setResponseHeader } from 'h3'

const PRODUCTION_HOSTNAME = 'unlighthouse.dev'
const HSTS_POLICY = 'max-age=31536000; includeSubDomains'

function isInternalSubrequest(event: H3Event): boolean {
  const nuxtContext = (event.context as { nuxt?: { '~internal'?: boolean } }).nuxt
  if (nuxtContext?.['~internal'])
    return true

  if (event.req.headers.get('x-ai-ready-internal'))
    return true

  // Nitro's cloudflare-module entry attaches `req.runtime.cloudflare` to every
  // external Worker request and sets `globalThis.__env__`. Internal `serverFetch`
  // subrequests call H3's `toRequest`, which always synthesizes an `http://` URL
  // without `req.runtime.cloudflare`.
  const inCloudflareWorker = typeof (globalThis as { __env__?: unknown }).__env__ !== 'undefined'
  const hasCloudflareRequest = Boolean((event.req as { runtime?: { cloudflare?: unknown } }).runtime?.cloudflare)
  return inCloudflareWorker && !hasCloudflareRequest
}

export default defineEventHandler((event) => {
  const url = getRequestURL(event, { xForwardedProto: true })

  if (url.hostname !== PRODUCTION_HOSTNAME)
    return

  setResponseHeader(event, 'strict-transport-security', HSTS_POLICY)

  if (url.pathname.endsWith('.md'))
    setResponseHeader(event, 'x-robots-tag', 'noindex, follow')

  if (url.protocol === 'http:' && !isInternalSubrequest(event)) {
    url.protocol = 'https:'
    return sendRedirect(event, url.toString(), 301)
  }
})
