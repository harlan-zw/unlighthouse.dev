export const state = { delay: 0, psiCalls: 0, psiResponse: undefined as unknown, psiError: undefined as unknown }
export const logger = { warn: () => {} }
const runtimeConfig = () => ({ googleApiToken: 'fixture-only' })
export { runtimeConfig as useRuntimeConfig }
export async function $fetch() {
  state.psiCalls++
  if (state.delay)
    await new Promise(resolve => setTimeout(resolve, state.delay))
  if (state.psiError !== undefined)
    throw state.psiError
  if (state.psiResponse !== undefined)
    return state.psiResponse
  return { lighthouseResult: { audits: {}, categories: { performance: { score: 1 } } } }
}
export async function publicFetch() {
  return new Response('<html></html>', { headers: { 'content-type': 'text/html' } })
}
export function getSessionId() {
  return 'fixture-session'
}
export async function trackToolRequest(_event: unknown, _metadata: unknown, work: () => Promise<unknown>) {
  return work()
}
export function createError(options: { status?: number, statusMessage?: string }) {
  const error = new Error(options.statusMessage ?? 'fixture error') as Error & { status?: number }
  error.status = options.status
  return error
}

const fixtureDownloads = { totalDownloads30: 1, totalDownloads90: 2, averageDownloads30: 3, averageDownloads90: 4, percentageChange: 5 }

// Every GitHub-backed route rejects, mirroring the CI build where the Actions
// token was invalid. The npm route keeps answering so a payload can mix both.
export async function serverFetch(_request: unknown, path: string) {
  if (path !== '/api/npm/downloads')
    return new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 500, headers: { 'content-type': 'application/json' } })
  return new Response(JSON.stringify(fixtureDownloads), { headers: { 'content-type': 'application/json' } })
}

export function initOctokitRequestHandler() {
  return {
    owner: 'fixture',
    repo: 'fixture',
    octokit: {
      request: async (route: string, options: { path: string, sha: string }) => {
        if (route.endsWith('/releases'))
          return { data: [{ tag_name: 'v2', published_at: null, body: 'second' }, { tag_name: 'v1', published_at: null, body: 'first' }] }
        return { data: [{ commit: { author: { name: 'Fixture', date: '2026-01-01' }, message: `${options.path}:${options.sha}` }, committer: { login: 'fixture' }, html_url: 'https://example.com/commit' }] }
      },
    },
  }
}
