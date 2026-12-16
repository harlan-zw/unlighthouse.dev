import type { RouteRequest } from '../utils/route-json'
import { defineCachedHandler } from 'nitro/cache'
import { serverFetch, useRuntimeConfig } from 'nuxt/server'
import { readOptionalRouteJson } from '../utils/route-json'

interface StatsPayloadOptions {
  request: RouteRequest
  prerendering: boolean
}

export async function buildStatsPayload(options: StatsPayloadOptions) {
  const { request, prerendering } = options
  const skipGitHub = prerendering && !useRuntimeConfig().githubAccessToken
  const [stars, commitCount, issuesClosed, releases, downloads, contributors] = await Promise.all([
    readOptionalRouteJson(serverFetch(request, '/api/github/stars'), { label: '/api/github/stars', prerendering }),
    skipGitHub
      ? undefined
      : readOptionalRouteJson(serverFetch(request, '/api/github/commit-count'), { label: '/api/github/commit-count', prerendering }),
    skipGitHub
      ? undefined
      : readOptionalRouteJson(serverFetch(request, '/api/github/issues-closed'), { label: '/api/github/issues-closed', prerendering }),
    skipGitHub
      ? undefined
      : readOptionalRouteJson(serverFetch(request, '/api/github/releases?body=false&limit=100'), { label: '/api/github/releases', prerendering }),
    readOptionalRouteJson(serverFetch(request, '/api/npm/downloads'), { label: '/api/npm/downloads', prerendering }),
    skipGitHub
      ? undefined
      : readOptionalRouteJson(serverFetch(request, '/api/github/contributors'), { label: '/api/github/contributors', prerendering }),
  ])
  // get all major versions from releases, need to map into major version groups then get first child
  const versionGroups = (releases?.releases || []).map(r => r.name).reduce((group: Record<string, string[]>, v) => {
    const major = v.split('.')[0]!
    group[major] = group[major] || []
    group[major]!.push(v)
    return group
  }, {})
  // first of each group make an object, sort so we get the oldest version
  const versions = Object.values(versionGroups).sort((a, b) => customSortSemver(a[0]!, b[0]!)).map(v => v[0]!).map(v => v.startsWith('v')
    ? v
    : `v${v}`).sort((a, b) => b.localeCompare(a))
  return {
    fetchedAt: Date.now(),
    versions,
    stars,
    commitCount,
    issuesClosed,
    downloads,
    releases,
    contributors,
  }
}

export default defineCachedHandler(async (event) => {
  const request = {
    req: new Request(event.req.url, { headers: event.req.headers }),
    context: event.context,
  }
  return buildStatsPayload({ request, prerendering: !!import.meta.prerender })
}, {
  // last for 1 day
  maxAge: 60 * 60 * 24,
  swr: true,
})

function customSortSemver(a: string, b: string) {
  const aParts = String(a).split('.')
  const bParts = String(b).split('.')
  for (let i = 0; i < aParts.length; i++) {
    if (aParts[i] === bParts[i]) {
      continue
    }
    return Number.parseInt(bParts[i]!) - Number.parseInt(aParts[i]!)
  }
  return 0
}
