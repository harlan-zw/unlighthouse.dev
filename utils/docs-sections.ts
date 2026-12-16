import type { DocsCollection } from './docs-version.ts'

/**
 * Collections that the shared docs page renders. `learnLighthouse` has its own pages.
 */
const DOCS_PAGE_COLLECTIONS: ReadonlySet<string> = new Set<DocsCollection>(['root', 'beta', 'glossary'])

export function isDocsPageCollection(name: string): boolean {
  return DOCS_PAGE_COLLECTIONS.has(name)
}

/**
 * Top-level URL sections of the docs page collections. Each section gets a scoped
 * catch-all route, so no page matches every URL and `experimental.early404` can
 * reject unknown paths before the app renders.
 *
 * The build fails when a docs collection has a path outside these sections.
 */
export const DOCS_PAGE_SECTIONS = [
  'guide',
  'integrations',
  'api-doc',
  'integration-deprecations',
  'glossary',
  'v1',
] as const

export interface DocsPageRoute {
  name: string
  path: string
  file: string
}

function docsSection(path: string): string {
  return path.split('/')[1] ?? ''
}

/**
 * Docs content paths that no scoped docs route matches, in input order.
 */
export function uncoveredDocsPaths(paths: Iterable<string>): string[] {
  const sections = new Set<string>(DOCS_PAGE_SECTIONS)
  return [...paths].filter(path => !sections.has(docsSection(path)))
}

/**
 * One catch-all route per docs section, each rendering the same page file.
 * The path and name match what `app/pages/<section>/[...slug].vue` would produce.
 */
export function docsPageRoutes(file: string): DocsPageRoute[] {
  return DOCS_PAGE_SECTIONS.map(section => ({
    name: `${section}-slug`,
    path: `/${section}/:slug(.*)*`,
    file,
  }))
}
