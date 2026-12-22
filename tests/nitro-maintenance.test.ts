import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { extname } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { H3 } from 'h3'
import { routeRules } from 'h3/rules'
import { compileRouteRules } from 'h3/rules/compiler'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '#nitro/virtual/kv')
      return { url: 'fixture:maintenance-kv', shortCircuit: true }
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.endsWith('/nuxt.config.ts'))
      return nextResolve(`${specifier}.ts`, context)
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === 'fixture:maintenance-kv') {
      const unstorage = createRequire(import.meta.resolve('nitro/package.json')).resolve('unstorage')
      return {
        format: 'module',
        shortCircuit: true,
        source: `import { createStorage } from ${JSON.stringify(pathToFileURL(unstorage).href)}; export const initKV = () => createStorage();`,
      }
    }
    const loaded = nextLoad(url, context)
    if (url.endsWith('/server/storage.ts?prerender')) {
      return {
        ...loaded,
        source: String(loaded.source).replaceAll('import.meta.prerender', 'true'),
      }
    }
    return loaded
  },
})

const { default: config } = await import('../nuxt.config.ts')

test('redirect rules compile without falling back from preMerge', (t) => {
  const warning = t.mock.method(console, 'warn', () => {})
  compileRouteRules(config.routeRules as Parameters<typeof compileRouteRules>[0], { preMerge: true })
  assert.deepEqual(warning.mock.calls.map(call => call.arguments), [])
})

test('redirects preserve their destinations and HTTP status', async () => {
  const app = new H3().use(routeRules(config.routeRules as Parameters<typeof routeRules>[0]))
  for (const [path, destination, status] of [
    ['/guide', '/guide/getting-started/installation', 301],
    ['/guide/', '/guide/getting-started/installation', 301],
    ['/guide/config.html', '/guide/guides/config', 301],
    ['/api/config', '/api-doc/config', 301],
    ['/api/glossary', '/api-doc/glossary', 301],
    ['/guide/getting-started/unlighthouse-cli', '/guide/getting-started/installation', 301],
    ['/api', '/api-doc', 301],
    ['/cloud', '/', 301],
    ['/guide/getting-started', '/guide/getting-started/installation', 301],
    ['/learn-lighthouse/tbt', '/glossary/tbt', 301],
    ['/glossary/cls', '/learn-lighthouse/cls', 301],
    ['/glossary/index', '/glossary', 301],
    ['/api-doc/.md', '/api-doc', 301],
    ['/api-doc/index.md', '/api-doc', 301],
    ['/v1', '/v1/guide/getting-started/installation', 302],
    ['/v1/guide', '/v1/guide/getting-started/installation', 302],
    ['/v1/guide/getting-started/unlighthouse-cli', '/v1/guide/getting-started/installation', 301],
    ['/learn-lighthouse/accessibility/fix', '/learn-lighthouse/accessibility#common-accessibility-issues', 301],
    ['/learn-lighthouse/best-practices/fix', '/learn-lighthouse/best-practices#all-best-practices-issues', 301],
    ['/learn-lighthouse/lcp/fix', '/learn-lighthouse/lcp#common-lcp-issues', 301],
    ['/learn-lighthouse/cls/fix', '/learn-lighthouse/cls#common-cls-issues', 301],
    ['/learn-lighthouse/inp/fix', '/learn-lighthouse/inp#common-inp-issues', 301],
    ['/learn-lighthouse/seo/fix', '/learn-lighthouse/seo#all-seo-audits', 301],
  ] as const) {
    const response = await app.fetch(new Request(`https://local.test${path}`))
    assert.equal(response.status, status, path)
    assert.equal(response.headers.get('location'), destination, path)
  }
})

test('payload hooks escape script closures and preserve surrounding HTML', async () => {
  const { createHooks } = createRequire(import.meta.resolve('nitro/package.json'))('hookable')
  const { default: plugin } = await import('../server/plugins/escape-inline-payload.ts')
  const hooks = createHooks()
  await plugin({ hooks } as Parameters<typeof plugin>[0])
  const payload = '<script type="application/json" data-nuxt-data="nuxt-app">[{"text":"</script><p>payload</p>"}]</script>'
  const expected = payload.replace('"</script>', '"<\\u002Fscript>')
  const response = { body: `<main>Before</main>${payload}<footer>After</footer>` }
  await hooks.callHook('render:response', response)
  assert.equal(response.body, `<main>Before</main>${expected}<footer>After</footer>`)
  const html = {
    body: [payload],
    head: '<title>Page</title>',
  }
  await hooks.callHook('render:html', html)
  assert.deepEqual(html, {
    body: [expected],
    head: '<title>Page</title>',
  })
})

test('runtime and prerender storage keep separate values for the same key', async () => {
  const { appStorage } = await import('../server/storage.ts')
  // The builder sets this flag for the separate Node prerender bundle.
  const prerenderUrl = new URL('../server/storage.ts?prerender', import.meta.url).href
  const { appStorage: prerenderStorage } = await import(prerenderUrl)
  await appStorage().setItem('maintenance', 'worker')
  await prerenderStorage().setItem('maintenance', 'prerender')
  assert.equal(await appStorage().getItem('maintenance'), 'worker')
  assert.equal(await prerenderStorage().getItem('maintenance'), 'prerender')
})
