import type { H3Event } from 'h3'
import { createError } from 'h3'
import { Octokit } from 'octokit'

export { createError }
export const defineCachedHandler = <Handler>(handler: Handler): Handler => handler
export const logger = { warn() {} }

export const octokit = new Octokit({
  auth: 'fixture-installation-token',
  request: {
    fetch: async (input: string | URL | Request) => {
      const url = new URL(String(input))
      if (url.pathname === '/graphql') {
        return Response.json({
          data: { repository: null },
          errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible by integration' }],
        })
      }
      if (url.pathname === '/search/issues') {
        const query = url.searchParams.get('q') ?? ''
        const count = query.includes('repo:harlan-zw/unlighthouse') && query.includes('is:closed')
          ? (query.includes('is:issue') ? 142 : 190)
          : 0
        return Response.json({ total_count: count, incomplete_results: false, items: [] })
      }
      throw new Error('Unexpected GitHub fixture endpoint')
    },
  },
})

export function initOctokitRequestHandler() {
  return { octokit, owner: 'harlan-zw', repo: 'unlighthouse' }
}

export const config = { githubAccessToken: 'fixture-installation-token' }
export const useRuntimeConfig = () => config
export const requested: string[] = []

export async function serverFetch(_request: unknown, path: string) {
  requested.push(path)
  if (path === '/api/github/issues-closed') {
    const { default: handler } = await import('../../server/api/github/issues-closed.get.ts')
    return Response.json(await handler({} as H3Event))
  }
  if (path.startsWith('/api/github/releases'))
    return Response.json({ releases: [] })
  return Response.json(1)
}
