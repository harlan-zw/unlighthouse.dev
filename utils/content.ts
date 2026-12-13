import type { Node } from '@harlan-zw/comark-content'
import { versionedDocPath } from './docs-version.ts'

type AnchorNode = [tag: 'a', props: Record<string, unknown>, ...children: Node[]]

export function separateRepeatedDocTitle(nodes: Node[], title: string) {
  const heading = nodes[0]
  if (!Array.isArray(heading) || heading[0] !== 'h1' || heading.length !== 3 || heading[2] !== title)
    return { nodes, headingId: undefined }

  return {
    nodes: nodes.slice(1),
    headingId: typeof heading[1].id === 'string'
      ? heading[1].id
      : undefined,
  }
}

/**
 * Calls `visit` for every node in document order, parents before children.
 *
 * `@harlan-zw/comark-content` exports the same walk, but only from its module entry point.
 * Nuxt import protection blocks a module entry point in app code, so this file keeps its own
 * copy. Import the package version once it ships a runtime subpath.
 */
function walkNodes(nodes: readonly Node[], visit: (node: Node) => void): void {
  for (const node of nodes) {
    visit(node)
    if (typeof node !== 'string')
      walkNodes(node.slice(2) as Node[], visit)
  }
}

/** Share identical highlight attributes so the Nuxt payload stores them once. */
export function shareHighlightAttributes(nodes: readonly Node[]): void {
  const attributes = new Map<string, Exclude<Node, string>[1]>()
  walkNodes(nodes, (node) => {
    if (typeof node === 'string' || node[0] !== 'span')
      return

    const props = node[1]
    if (typeof props.class !== 'string' || typeof props.style !== 'string' || Object.keys(props).length !== 2)
      return

    const key = JSON.stringify([props.class, props.style])
    const existing = attributes.get(key)
    if (existing)
      node[1] = existing
    else
      attributes.set(key, props)
  })
}

function isAnchor(node: Node): node is AnchorNode {
  return typeof node !== 'string' && node[0] === 'a' && typeof node[1].href === 'string'
}

/**
 * Marks every off-site link in a parsed document so it opens in a new tab.
 * Returns the anchor nodes it visited.
 */
export function modifyRelativeDocLinksWithFramework(nodes: readonly Node[], beta = false): AnchorNode[] {
  const links: AnchorNode[] = []

  walkNodes(nodes, (node) => {
    if (!isAnchor(node))
      return

    const href = node[1].href as string
    if (beta && /^\/v1\/(?:glossary|learn-lighthouse|tools)(?:\/|$)/.test(href))
      node[1].href = href.slice(3)
    if (beta && /^\/(?:guide|integrations|api-doc|architecture|self-host-cloudflare|integration-deprecations)(?:\/|$)/.test(href))
      node[1].href = versionedDocPath(href, 'beta')
    if (href.startsWith('http') && !href.includes('/docs/')) {
      node[1].target = '_blank'
      node[1].rel = 'noopener noreferrer'
    }
    links.push(node)
  })

  return links
}
