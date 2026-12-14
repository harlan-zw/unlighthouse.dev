import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { extname } from 'node:path'
import test from 'node:test'
import { H3Event } from 'h3'
import { EXPECTED_UPSTREAM_FAILURE } from '../shared/sentry.ts'

const root = new URL('../', import.meta.url)
const nitroRequire = createRequire(import.meta.resolve('nitro/cache'))
const ocache = nitroRequire.resolve('ocache')
const fixture = new URL('./fixtures/cache-boundaries.ts', import.meta.url).href
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '#nitro/virtual/cache')
      return { url: 'fixture:cache-storage', shortCircuit: true }
    if (specifier === './app.mjs' && context.parentURL?.endsWith('/internal/cache.mjs'))
      return { url: 'fixture:nitro-app', shortCircuit: true }
    if (specifier === 'nuxt/server' || specifier === 'ofetch')
      return { url: fixture, shortCircuit: true }
    if (specifier.startsWith('#server/'))
      return nextResolve(`${new URL(`server/${specifier.slice(8)}`, root).href}.ts`, context)
    if (specifier.startsWith('~~/'))
      return nextResolve(`${new URL(specifier.slice(3), root).href}.ts`, context)
    if (specifier.startsWith('.') && !extname(specifier))
      return nextResolve(`${specifier}.ts`, context)
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === 'fixture:cache-storage') {
      return { format: 'module', shortCircuit: true, source: `import { createMemoryStorage } from ${JSON.stringify(new URL(ocache, 'file://').href)}; const storage = createMemoryStorage(); export const createCacheStorage = () => storage; export const cacheFunctionDefaults = {}; export const cacheHandlerDefaults = {};` }
    }
    if (url === 'fixture:nitro-app')
      return { format: 'module', shortCircuit: true, source: 'export const useNitroApp = () => ({})' }
    return nextLoad(url, context)
  },
})

const { state } = await import('./fixtures/cache-boundaries.ts')
const { clearPsiNegativeCache, fetchPSI } = await import('../server/utils/psi.ts')

const validResponse = {
  lighthouseResult: {
    audits: {},
    categories: {
      performance: { score: 0 },
    },
  },
}
const invalidResponses = [
  null,
  'not a report',
  [],
  {},
  {
    loadingExperience: { metrics: {} },
  },
  { lighthouseResult: null },
  { lighthouseResult: [] },
  { lighthouseResult: {} },
  {
    lighthouseResult: { categories: {} },
  },
  {
    lighthouseResult: { audits: {} },
  },
  {
    lighthouseResult: { audits: null, categories: {} },
  },
  {
    lighthouseResult: { audits: [], categories: {} },
  },
  {
    lighthouseResult: { audits: {}, categories: [] },
  },
  {
    lighthouseResult: { audits: {}, categories: null },
  },
  {
    lighthouseResult: {
      ...validResponse.lighthouseResult,
      runtimeError: { code: 'NO_FCP' },
    },
  },
]

for (const [index, response] of invalidResponses.entries()) {
  test(`rejects incomplete response ${index} before caching and permits recovery`, async () => {
    const request = new H3Event(new Request('https://local.test/raw'))
    const url = `https://example.com/incomplete-${index}`
    const before = state.psiCalls
    state.psiResponse = response
    try {
      await assert.rejects(fetchPSI(request, url), (error: { status?: number, data?: { reason?: string } }) => {
        assert.equal(error.status, 502)
        assert.equal(error.data?.reason, EXPECTED_UPSTREAM_FAILURE)
        return true
      })
      state.psiResponse = validResponse
      assert.deepEqual(await fetchPSI(request, url), validResponse)
      assert.deepEqual(await fetchPSI(request, url), validResponse)
      assert.equal(state.psiCalls - before, 2)
    }
    finally {
      state.psiResponse = undefined
    }
  })
}

test('accepts a report without optional field data or screenshots', async () => {
  const request = new H3Event(new Request('https://local.test/raw'))
  state.psiResponse = validResponse
  try {
    assert.deepEqual(await fetchPSI(request, 'https://example.com/valid', 'desktop'), validResponse)
  }
  finally {
    state.psiResponse = undefined
  }
})

test('negative-caches upstream 502, 504, and timeout failures for 5 minutes without re-calling PSI', async (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
  })
  clearPsiNegativeCache()
  t.after(() => {
    state.psiError = undefined
    state.psiResponse = undefined
    clearPsiNegativeCache()
  })

  const request = new H3Event(new Request('https://local.test/raw'))
  const url = 'https://broken.example/timeout'
  const before = state.psiCalls

  // First call hits upstream 504
  state.psiError = { statusCode: 504, message: 'Gateway Timeout' }
  await assert.rejects(fetchPSI(request, url, 'mobile'), { status: 502 })
  assert.equal(state.psiCalls - before, 1)

  // Repeat call within 5 minutes fast-fails from negative cache without calling $fetch
  state.psiError = undefined
  state.psiResponse = validResponse
  await assert.rejects(fetchPSI(request, url, 'mobile'), { status: 502 })
  assert.equal(state.psiCalls - before, 1)

  // Different strategy is isolated from mobile negative cache
  assert.deepEqual(await fetchPSI(request, url, 'desktop'), validResponse)
  assert.equal(state.psiCalls - before, 2)

  // After 5 minutes TTL expires, mobile retries upstream and succeeds
  t.mock.timers.tick(5 * 60 * 1000 + 1)
  assert.deepEqual(await fetchPSI(request, url, 'mobile'), validResponse)
  assert.equal(state.psiCalls - before, 3)
})

test('does not negative-cache upstream 429 rate-limit failures', async (t) => {
  clearPsiNegativeCache()
  t.after(() => {
    state.psiError = undefined
    state.psiResponse = undefined
    clearPsiNegativeCache()
  })

  const request = new H3Event(new Request('https://local.test/raw'))
  const url = 'https://rate-limited.example/page'
  const before = state.psiCalls

  state.psiError = { statusCode: 429, message: 'Too Many Requests' }
  await assert.rejects(fetchPSI(request, url, 'mobile'), { status: 429 })
  assert.equal(state.psiCalls - before, 1)

  state.psiError = undefined
  state.psiResponse = validResponse
  assert.deepEqual(await fetchPSI(request, url, 'mobile'), validResponse)
  assert.equal(state.psiCalls - before, 2)
})
