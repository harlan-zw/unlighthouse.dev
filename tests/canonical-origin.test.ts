import assert from 'node:assert/strict'
import test from 'node:test'
import { defineEventHandler, H3, toRequest } from 'h3'
import canonicalOriginMiddleware from '../server/middleware/canonical-origin.ts'

function createApp() {
  const app = new H3()
  app.use(canonicalOriginMiddleware)
  app.use(defineEventHandler(() => ({ ok: true })))
  return app
}

test('allows internal subrequests synthesized by h3 toRequest when x-forwarded-proto is https', async () => {
  const app = createApp()
  const req = toRequest('/api/github/releases?limit=12', {
    headers: {
      'host': 'unlighthouse.dev',
      'x-forwarded-proto': 'https',
    },
  })

  const res = await app.fetch(req)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true })
})

test('allows internal Nuxt subrequests such as /__nuxt_error even without x-forwarded-proto', async () => {
  const app = createApp()
  const req = toRequest('/__nuxt_error?error=true&status=500&url=%2Freleases', {
    headers: {
      host: 'unlighthouse.dev',
    },
  })
  Object.assign(req, {
    context: {
      nuxt: {
        '~internal': true,
        '~rendering-error': true,
      },
    },
  })

  const res = await app.fetch(req)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true })
})

test('allows internal Worker subrequests without cloudflare request metadata even without x-forwarded-proto', async (t) => {
  const globalWithEnv = globalThis as { __env__?: unknown }
  const previousEnv = globalWithEnv.__env__
  globalWithEnv.__env__ = {}
  t.after(() => {
    if (previousEnv === undefined)
      delete globalWithEnv.__env__
    else
      globalWithEnv.__env__ = previousEnv
  })

  const app = createApp()
  const internalReq = toRequest('/api/github/releases?limit=12', {
    headers: {
      host: 'unlighthouse.dev',
    },
  })

  const internalRes = await app.fetch(internalReq)
  assert.equal(internalRes.status, 200)
  assert.deepEqual(await internalRes.json(), { ok: true })

  // External plain-HTTP Worker requests still carry req.runtime.cloudflare and must redirect.
  const externalReq = new Request('http://unlighthouse.dev/releases', {
    headers: {
      'host': 'unlighthouse.dev',
      'x-forwarded-proto': 'http',
    },
  })
  Object.assign(externalReq, {
    runtime: {
      name: 'cloudflare',
      cloudflare: { env: {}, context: {} },
    },
  })

  const externalRes = await app.fetch(externalReq)
  assert.equal(externalRes.status, 301)
  assert.equal(externalRes.headers.get('location'), 'https://unlighthouse.dev/releases')
  assert.equal(externalRes.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains')
})

test('redirects external plain-HTTP production requests and sets headers on HTTPS requests', async () => {
  const app = createApp()

  const httpRes = await app.fetch(new Request('http://unlighthouse.dev/releases?limit=12'))
  assert.equal(httpRes.status, 301)
  assert.equal(httpRes.headers.get('location'), 'https://unlighthouse.dev/releases?limit=12')
  assert.equal(httpRes.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains')

  const httpsRes = await app.fetch(new Request('https://unlighthouse.dev/releases'))
  assert.equal(httpsRes.status, 200)
  assert.equal(httpsRes.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains')
  assert.equal(httpsRes.headers.get('x-robots-tag'), null)

  const mdRes = await app.fetch(new Request('https://unlighthouse.dev/releases.md'))
  assert.equal(mdRes.status, 200)
  assert.equal(mdRes.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains')
  assert.equal(mdRes.headers.get('x-robots-tag'), 'noindex, follow')

  const localRes = await app.fetch(new Request('http://localhost:3000/releases'))
  assert.equal(localRes.status, 200)
  assert.equal(localRes.headers.get('strict-transport-security'), null)
})
