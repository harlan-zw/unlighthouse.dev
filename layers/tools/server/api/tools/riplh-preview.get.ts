import { createError, defineEventHandler, getQuery } from 'h3'
import { defineCachedHandler } from 'nitro/cache'
import { parsePublicHttpUrl } from '~~/shared/page-weight'
import { getSessionId } from '#server/utils/analytics'
import { checkFreeToolRateLimit } from '#server/utils/rate-limit'
import { runRiplhPreview } from '../../utils/riplh'
import { normalizeUrl } from '../../utils/url'

const cachedHandler = defineCachedHandler(async (event) => {
  const query = getQuery(event)
  const rawUrl = typeof query.url === 'string'
    ? query.url.trim()
    : ''
  if (!rawUrl)
    throw createError({ statusCode: 400, message: 'URL is required' })

  const normalized = normalizeUrl(rawUrl)
  const parsed = parsePublicHttpUrl(normalized)
  if (parsed._tag === 'err')
    throw createError({ statusCode: 422, message: `Cannot inspect this URL: ${parsed.reason}` })

  const strategy = (query.strategy === 'desktop'
    ? 'desktop'
    : 'mobile') as 'mobile' | 'desktop'

  return runRiplhPreview(parsed.url.toString(), strategy)
}, {
  allowQuery: ['url', 'strategy'],
  maxResolveTime: 15,
  base: 'psi',
  swr: true,
  getKey: (event) => {
    const q = getQuery(event)
    const raw = typeof q.url === 'string'
      ? normalizeUrl(q.url.trim())
      : ''
    return `riplh:v1:${q.strategy === 'desktop'
      ? 'desktop'
      : 'mobile'}:${raw}`
  },
  maxAge: 60 * 60,
  staleMaxAge: 24 * 60 * 60,
})

export default defineEventHandler(async (event) => {
  await checkFreeToolRateLimit(event)
  getSessionId(event)
  return cachedHandler(event)
})
