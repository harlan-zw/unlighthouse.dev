import assert from 'node:assert/strict'
import test from 'node:test'
import { DOCS_PAGE_SECTIONS, docsPageRoutes, isDocsPageCollection, uncoveredDocsPaths } from '../utils/docs-sections.ts'

// Content paths from both docs branches, the glossary, and their index pages.
const DOCS_PATHS = [
  '/guide/getting-started/installation',
  '/guide/guides/config',
  '/integrations/cli',
  '/api-doc',
  '/api-doc/config',
  '/integration-deprecations',
  '/glossary/lcp',
  '/v1/architecture',
  '/v1/integrations/mcp',
  '/v1/guide/guides/migrating-to-v1',
]

test('covers every current docs path with a scoped route', () => {
  assert.deepEqual(uncoveredDocsPaths(DOCS_PATHS), [])
})

test('reports a docs path in a new top-level section', () => {
  assert.deepEqual(
    uncoveredDocsPaths([
      ...DOCS_PATHS,
      '/changelog/v2',
      '/changelog',
      '/',
    ]),
    ['/changelog/v2', '/changelog', '/'],
  )
})

test('does not treat a section name prefix as the section', () => {
  assert.deepEqual(uncoveredDocsPaths(['/guides/config', '/v10/example']), ['/guides/config', '/v10/example'])
})

test('checks only the collections that the shared docs page renders', () => {
  assert.ok(['root', 'beta', 'glossary'].every(isDocsPageCollection))
  assert.equal(isDocsPageCollection('learnLighthouse'), false)
})

test('routes each docs section to the shared page without a root catch-all', () => {
  const routes = docsPageRoutes('/app/docs-page.vue')

  assert.deepEqual(routes.map(route => route.path), DOCS_PAGE_SECTIONS.map(section => `/${section}/:slug(.*)*`))
  assert.ok(routes.every(route => route.file === '/app/docs-page.vue'))
  assert.equal(new Set(routes.map(route => route.name)).size, routes.length)
  assert.ok(routes.every(route => !route.path.startsWith('/:')))
})
