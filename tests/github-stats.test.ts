import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

const fixture = new URL('./fixtures/github-stats-boundaries.ts', import.meta.url).href
registerHooks({
  resolve(specifier, context, nextResolve) {
    if ([
      'nitro/cache',
      'nuxt/server',
      '~~/server/utils/github',
      '~~/logger',
    ].includes(specifier)) {
      return { url: fixture, shortCircuit: true }
    }
    if (specifier === '../utils/route-json')
      return nextResolve(`${specifier}.ts`, context)
    return nextResolve(specifier, context)
  },
})
const { buildStatsPayload } = await import('../server/api/stats.json.ts')

test('stats returns the closed issue count when the installation token cannot query Issues GraphQL', async () => {
  const payload = await buildStatsPayload({
    request: {
      req: new Request('https://local.test/api/stats.json'),
      context: {},
    },
    prerendering: true,
  })
  assert.equal(payload.issuesClosed, 142)
})

test('prerender skips token-only metadata when no GitHub token is available', async () => {
  const { requested, config } = await import('./fixtures/github-stats-boundaries.ts')
  requested.length = 0
  config.githubAccessToken = ''
  const payload = await buildStatsPayload({
    request: {
      req: new Request('https://local.test/api/stats.json'),
      context: {},
    },
    prerendering: true,
  })
  assert.deepEqual(requested.sort(), ['/api/github/stars', '/api/npm/downloads'])
  assert.equal(payload.issuesClosed, undefined)
})
