import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BETA_DUPLICATE_SITEMAP_EXCLUDES,
  commitMetadataBranch,
  docsBranch,
  docsVersion,
  resolveDocVersionSeo,
  switchDocsVersion,
} from '../utils/docs-version.ts'

test('keeps the same document when switching versions', () => {
  assert.equal(switchDocsVersion('/guide/guides/config', 'beta', ['/v1/guide/guides/config']), '/v1/guide/guides/config')
  assert.equal(switchDocsVersion('/v1/api-doc', 'stable', ['/api-doc']), '/api-doc')
})

test('uses installation when the other version has no matching document', () => {
  assert.equal(switchDocsVersion('/v1/architecture', 'stable', ['/api-doc']), '/guide/getting-started/installation')
})

test('does not treat similarly named URLs as beta docs', () => {
  assert.equal(docsVersion('/v10/example'), 'stable')
  assert.equal(docsBranch('/v1/api-doc'), 'main')
  assert.equal(docsBranch('/guide'), '0.x')
})

test('loads commit metadata only for repository-backed documentation', () => {
  assert.equal(commitMetadataBranch('root'), '0.x')
  assert.equal(commitMetadataBranch('beta'), 'main')
  assert.equal(commitMetadataBranch('glossary'), null)
  assert.equal(commitMetadataBranch('learnLighthouse'), null)
})

test('marks duplicate v1 docs noindex, follow while keeping 0.x and v1-only docs indexable', () => {
  const stablePaths = new Set([
    '/guide/getting-started/installation',
    '/guide/guides/config',
    '/integrations/cli',
    '/integrations/ci',
    '/api-doc',
    '/integration-deprecations',
  ])

  assert.deepEqual(resolveDocVersionSeo('/guide/guides/config', stablePaths), {
    indexable: true,
    canonicalPath: '/guide/guides/config',
  })

  assert.deepEqual(resolveDocVersionSeo('/v1/guide/guides/config', stablePaths), {
    indexable: false,
    robots: 'noindex, follow',
    canonicalPath: '/guide/guides/config',
  })

  assert.deepEqual(resolveDocVersionSeo('/v1/integrations/ci/', stablePaths), {
    indexable: false,
    robots: 'noindex, follow',
    canonicalPath: '/integrations/ci',
  })

  assert.deepEqual(resolveDocVersionSeo('/v1/api-doc', stablePaths), {
    indexable: false,
    robots: 'noindex, follow',
    canonicalPath: '/api-doc',
  })

  for (const v1OnlyPath of [
    '/v1/integrations/mcp',
    '/v1/integrations/self-hosted',
    '/v1/architecture',
    '/v1/self-host-cloudflare',
    '/v1/guide/guides/migrating-to-v1',
  ]) {
    assert.deepEqual(resolveDocVersionSeo(v1OnlyPath, stablePaths), {
      indexable: true,
      canonicalPath: v1OnlyPath,
    })
  }
})

test('beta sitemap exclude regex skips duplicate v1 guides without excluding migrating-to-v1', () => {
  const guideRegex = BETA_DUPLICATE_SITEMAP_EXCLUDES.find((rule): rule is RegExp => rule instanceof RegExp)
  assert.ok(guideRegex)
  assert.equal(guideRegex.test('/v1/guide/guides/config'), true)
  assert.equal(guideRegex.test('/v1/guide/guides/docker'), true)
  assert.equal(guideRegex.test('/v1/guide/guides/migrating-to-v1'), false)
})
