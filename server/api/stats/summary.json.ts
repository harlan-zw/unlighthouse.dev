import type { RouteRequest } from '../../utils/route-json'
import { defineCachedHandler } from 'nitro/cache'
import { serverFetch } from 'nuxt/server'
import { readOptionalRouteJson } from '../../utils/route-json'

interface StatsSummaryPayloadOptions {
  request: RouteRequest
  prerendering: boolean
}

export async function buildStatsSummaryPayload(options: StatsSummaryPayloadOptions) {
  const { request, prerendering } = options
  const [stars, downloads] = await Promise.all([
    readOptionalRouteJson(serverFetch(request, '/api/github/stars'), { label: '/api/github/stars', prerendering }),
    readOptionalRouteJson(serverFetch(request, '/api/npm/downloads'), { label: '/api/npm/downloads', prerendering }),
  ])

  return {
    fetchedAt: Date.now(),
    stars,
    downloads: {
      totalDownloads30: downloads?.totalDownloads30,
      totalDownloads90: downloads?.totalDownloads90,
      averageDownloads30: downloads?.averageDownloads30,
      averageDownloads90: downloads?.averageDownloads90,
      percentageChange: downloads?.percentageChange,
    },
  }
}

export default defineCachedHandler(async (event) => {
  const request = {
    req: new Request(event.req.url, { headers: event.req.headers }),
    context: event.context,
  }
  return buildStatsSummaryPayload({ request, prerendering: !!import.meta.prerender })
}, {
  maxAge: 60 * 60 * 24,
  swr: true,
})
