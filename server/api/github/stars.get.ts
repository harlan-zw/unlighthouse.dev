import type { H3Event } from 'h3'
import { defineEventHandler, setResponseHeader } from 'h3'
import { defineCachedFunction } from 'nitro/cache'
import { useRuntimeConfig } from 'nuxt/server'
import { Octokit } from 'octokit'
import { logger } from '~~/logger'

export interface GitHubStarsPayload {
  stars: number
  updated_at: string | null
}

export interface FetchGitHubStarsOptions {
  owner?: string
  repo?: string
  token?: string
  createOctokit?: (auth?: string) => Pick<Octokit, 'request'>
}

const DEFAULT_OWNER = 'harlan-zw'
const DEFAULT_REPO = 'unlighthouse'

function shouldRetryUnauthenticated(error: unknown): boolean {
  const status = (error as { status?: number })?.status
  return status === 401 || status === 403
}

/**
 * Fetch repository stargazer count from GitHub.
 *
 * Uses the configured token when present, then retries without credentials when
 * GitHub rejects a stale or scoped token on this public repository.
 */
export async function fetchGitHubStars(options: FetchGitHubStarsOptions = {}): Promise<GitHubStarsPayload> {
  const owner = options.owner ?? DEFAULT_OWNER
  const repo = options.repo ?? DEFAULT_REPO
  // Stay inside the 30s cache deadline, including the anonymous fallback.
  const signal = AbortSignal.timeout(10_000)
  const createClient = options.createOctokit ?? ((auth?: string) => new Octokit({
    auth,
    retry: { enabled: false },
    throttle: { enabled: false },
  }))

  const requestStars = async (auth?: string): Promise<GitHubStarsPayload> => {
    const octokit = createClient(auth)
    const { data: res } = await octokit.request('GET /repos/{owner}/{repo}', {
      repo,
      owner,
      request: { signal },
      headers: {
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
    return {
      stars: res.stargazers_count,
      updated_at: res.updated_at,
    }
  }

  if (options.token) {
    try {
      return await requestStars(options.token)
    }
    catch (error) {
      if (!shouldRetryUnauthenticated(error))
        throw error
      logger.warn(`[github/stars] Authenticated GitHub request failed, retrying unauthenticated: ${error}`)
    }
  }

  return requestStars()
}

export function isValidStarsPayload(payload: GitHubStarsPayload | undefined): payload is GitHubStarsPayload {
  return Boolean(payload && typeof payload.stars === 'number' && Number.isFinite(payload.stars) && payload.stars > 0)
}

const getCachedStars = defineCachedFunction(async (_event: H3Event): Promise<GitHubStarsPayload> => {
  const { githubAccessToken } = useRuntimeConfig()
  return fetchGitHubStars({ token: githubAccessToken || undefined })
}, {
  name: 'github-stars-v2',
  maxAge: 60 * 60,
  staleMaxAge: 60 * 60 * 24 * 7,
  swr: true,
  getKey: () => `${DEFAULT_OWNER}/${DEFAULT_REPO}`,
  validate: entry => isValidStarsPayload(entry.value),
})

export default defineEventHandler(async (event): Promise<GitHubStarsPayload> => {
  try {
    const result = await getCachedStars(event)
    setResponseHeader(event, 'cache-control', 'public, max-age=300, stale-while-revalidate=3600')
    return result
  }
  catch (error) {
    logger.warn(`[github/stars] GitHub stars unavailable, returning degraded payload: ${error}`)
    setResponseHeader(event, 'cache-control', 'no-store')
    return {
      stars: 0,
      updated_at: null,
    }
  }
})
