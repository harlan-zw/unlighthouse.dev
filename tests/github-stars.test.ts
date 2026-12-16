import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import test from 'node:test'
import { H3Event } from 'h3'

const nitroRequire = createRequire(import.meta.resolve('nitro/cache'))
const ocache = nitroRequire.resolve('ocache')

const runtimeState = {
  token: 'expired-token',
  failAll: false,
  calls: [] as Array<string | undefined>,
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '#nitro/virtual/cache')
      return { url: 'fixture:stars-cache-storage', shortCircuit: true }
    if (specifier === './app.mjs' && context.parentURL?.endsWith('/internal/cache.mjs'))
      return { url: 'fixture:stars-nitro-app', shortCircuit: true }
    if (specifier === 'nuxt/server')
      return { url: 'fixture:stars-runtime-config', shortCircuit: true }
    if (specifier === '~~/logger')
      return { url: 'fixture:stars-logger', shortCircuit: true }
    if (specifier === 'octokit')
      return { url: 'fixture:stars-octokit', shortCircuit: true }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === 'fixture:stars-cache-storage') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `import { createMemoryStorage } from ${JSON.stringify(new URL(ocache, 'file://').href)}; const storage = createMemoryStorage(); export const createCacheStorage = () => storage; export const cacheFunctionDefaults = {}; export const cacheHandlerDefaults = {};`,
      }
    }
    if (url === 'fixture:stars-nitro-app')
      return { format: 'module', shortCircuit: true, source: 'export const useNitroApp = () => ({})' }
    if (url === 'fixture:stars-runtime-config') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const useRuntimeConfig = () => globalThis.__starsTestState.runtimeConfig()`,
      }
    }
    if (url === 'fixture:stars-logger')
      return { format: 'module', shortCircuit: true, source: 'export const logger = { warn() {} }' }
    if (url === 'fixture:stars-octokit') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export class Octokit {
          constructor(opts = {}) { this.auth = opts.auth }
          async request() { return globalThis.__starsTestState.request(this.auth) }
        }`,
      }
    }
    return nextLoad(url, context)
  },
})

;(globalThis as Record<string, unknown>).__starsTestState = {
  runtimeConfig: () => ({ githubAccessToken: runtimeState.token }),
  request: async (auth?: string) => {
    runtimeState.calls.push(auth)
    if (runtimeState.failAll) {
      throw Object.assign(new Error('GitHub unavailable'), { status: 503 })
    }
    if (auth === 'expired-token') {
      throw Object.assign(new Error('Bad credentials'), { status: 401 })
    }
    return {
      data: {
        stargazers_count: 4321,
        updated_at: '2026-12-14T00:00:00Z',
      },
    }
  },
}

const { default: starsHandler, fetchGitHubStars, isValidStarsPayload } = await import('../server/api/github/stars.get.ts')

test('fetchGitHubStars retries unauthenticated when the configured token fails with 401', async () => {
  const seenAuth: Array<string | undefined> = []
  const result = await fetchGitHubStars({
    token: 'stale-pat',
    createOctokit: auth => ({
      request: async () => {
        seenAuth.push(auth)
        if (auth)
          throw Object.assign(new Error('Bad credentials'), { status: 401 })
        return {
          data: { stargazers_count: 4100, updated_at: '2026-12-14T01:00:00Z' },
        } as any
      },
    }),
  })

  assert.deepEqual(seenAuth, ['stale-pat', undefined])
  assert.deepEqual(result, { stars: 4100, updated_at: '2026-12-14T01:00:00Z' })
})

test('fetchGitHubStars succeeds without a token for the public repository', async () => {
  const seenAuth: Array<string | undefined> = []
  const result = await fetchGitHubStars({
    createOctokit: auth => ({
      request: async () => {
        seenAuth.push(auth)
        return {
          data: { stargazers_count: 4200, updated_at: '2026-12-14T02:00:00Z' },
        } as any
      },
    }),
  })

  assert.deepEqual(seenAuth, [undefined])
  assert.deepEqual(result, { stars: 4200, updated_at: '2026-12-14T02:00:00Z' })
})

test('isValidStarsPayload rejects zero and missing star counts from caching', () => {
  assert.equal(isValidStarsPayload(undefined), false)
  assert.equal(isValidStarsPayload({ stars: 0, updated_at: null }), false)
  assert.equal(isValidStarsPayload({ stars: 4200, updated_at: '2026-12-14T02:00:00Z' }), true)
})

test('stars handler degrades to 200 without caching when GitHub fails, then recovers', async () => {
  runtimeState.calls.length = 0
  runtimeState.failAll = true

  const failedEvent = new H3Event(new Request('https://unlighthouse.dev/api/github/stars'))
  const degraded = await starsHandler(failedEvent)
  assert.deepEqual(degraded, { stars: 0, updated_at: null })
  assert.equal(failedEvent.res.headers.get('cache-control'), 'no-store')

  runtimeState.failAll = false
  const recoveredEvent = new H3Event(new Request('https://unlighthouse.dev/api/github/stars'))
  const recovered = await starsHandler(recoveredEvent)
  assert.deepEqual(recovered, { stars: 4321, updated_at: '2026-12-14T00:00:00Z' })
  assert.match(recoveredEvent.res.headers.get('cache-control') || '', /max-age=300/)
})

test('the stars request stops before the cache resolver expires', async (t) => {
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    if (ms >= 30_000)
      throw new Error('The cache would expire first')
    return AbortSignal.abort(new DOMException('GitHub deadline', 'TimeoutError'))
  })
  await assert.rejects(fetchGitHubStars({
    createOctokit: () => ({
      request: async (_route: string, options: { request?: { signal?: AbortSignal } }) => {
        options.request?.signal?.throwIfAborted()
        throw new Error('GitHub request outlived its cache')
      },
    }),
  }), { name: 'TimeoutError' })
})
