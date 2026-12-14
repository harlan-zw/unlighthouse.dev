export type DocsVersion = 'stable' | 'beta'
export type DocsCollection = 'root' | 'beta' | 'glossary' | 'learnLighthouse'

export function docsVersion(path: string): DocsVersion {
  return /^\/v1(?:\/|$)/.test(path)
    ? 'beta'
    : 'stable'
}

export function unversionedDocPath(path: string): string {
  return path.replace(/^\/v1(?=\/|$)/, '') || '/'
}

export function versionedDocPath(path: string, version: DocsVersion): string {
  const base = unversionedDocPath(path)
  return version === 'beta'
    ? `/v1${base}`
    : base
}

export function docsBranch(path: string): '0.x' | 'main' {
  return docsVersion(path) === 'beta'
    ? 'main'
    : '0.x'
}

export function commitMetadataBranch(collection: DocsCollection): '0.x' | 'main' | null {
  if (collection === 'root')
    return '0.x'
  if (collection === 'beta')
    return 'main'
  return null
}

export function switchDocsVersion(path: string, version: DocsVersion, availablePaths: readonly string[]): string {
  const target = versionedDocPath(path, version)
  return availablePaths.includes(target)
    ? target
    : versionedDocPath('/guide/getting-started/installation', version)
}

export interface DocVersionSeo {
  indexable: boolean
  robots?: 'noindex, follow'
  canonicalPath: string
}

/**
 * Beta (`/v1/*`) routes that duplicate an existing `0.x` documentation page.
 * Excluded from `sitemap.xml` while v1-only routes (`/v1/architecture`,
 * `/v1/self-host-cloudflare`, `/v1/integrations/mcp`, `/v1/integrations/self-hosted`,
 * `/v1/guide/guides/migrating-to-v1`) remain indexable.
 */
export const BETA_DUPLICATE_SITEMAP_EXCLUDES: (string | RegExp)[] = [
  '/v1',
  '/v1/guide',
  '/v1/api-doc',
  '/v1/api-doc/**',
  '/v1/guide/getting-started/**',
  '/v1/guide/recipes/**',
  /^\/v1\/guide\/guides\/(?!migrating-to-v1(?:\/|$)).+/,
  '/v1/integrations/cli',
  '/v1/integrations/ci',
  '/v1/integration-deprecations',
]

function normalizeDocPath(path: string): string {
  if (path.length > 1 && path.endsWith('/'))
    return path.slice(0, -1)
  return path
}

/**
 * Determine indexing policy for a documentation page.
 *
 * Every `0.x` page is indexable. A `/v1/*` beta page with a 1:1 `0.x`
 * counterpart receives `noindex, follow` to prevent search cannibalization
 * while `unlighthouse@beta` is in prerelease. V1-only pages remain indexable.
 */
export function resolveDocVersionSeo(
  path: string,
  stablePaths: ReadonlySet<string> | readonly string[],
): DocVersionSeo {
  const normalized = normalizeDocPath(path)
  if (docsVersion(normalized) !== 'beta') {
    return {
      indexable: true,
      canonicalPath: normalized,
    }
  }

  const counterpart = unversionedDocPath(normalized)
  const hasStableCounterpart = Array.isArray(stablePaths)
    ? stablePaths.includes(counterpart)
    : (stablePaths as ReadonlySet<string>).has(counterpart)

  if (hasStableCounterpart) {
    return {
      indexable: false,
      robots: 'noindex, follow',
      canonicalPath: counterpart,
    }
  }

  return {
    indexable: true,
    canonicalPath: normalized,
  }
}
