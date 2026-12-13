export interface PrefetchChunk {
  src?: string
  file?: string
  isEntry?: boolean
  imports?: string[]
  dynamicImports?: string[]
  css?: string[]
  assets?: string[]
  prefetch?: boolean
}

/**
 * Stops speculative `<link rel="prefetch">` hints for chunks reached only
 * through `#entry`'s dynamic imports (inactive layouts, client-only widgets,
 * deferred runtimes). Navigation preloads (`preload`) stay intact, so a route
 * still preloads its own active layout and stylesheets.
 */
export function disableEntryDynamicPrefetch(manifest: Record<string, PrefetchChunk>): void {
  const entryChunks = Object.values(manifest).filter(chunk => chunk.isEntry)
  if (!entryChunks.length)
    throw new Error('Entry chunk is missing from client manifest')

  const visited = new Set<string>()
  const pending = entryChunks.flatMap(chunk => chunk.dynamicImports ?? [])
  while (pending.length) {
    const id = pending.pop()!
    if (visited.has(id))
      continue
    visited.add(id)
    const chunk = manifest[id]
    if (!chunk || chunk.isEntry)
      continue
    chunk.prefetch = false
    pending.push(...chunk.imports ?? [], ...chunk.css ?? [], ...chunk.assets ?? [])
  }
}
