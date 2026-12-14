import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'

export interface AgentSkillPublicAsset {
  dir: string
  baseURL: string
}

export interface SkillFile {
  path: string
  bytes: Uint8Array
}

export async function readSkillFiles(directory: string): Promise<SkillFile[]> {
  async function readDirectory(prefix: string): Promise<SkillFile[]> {
    const files: SkillFile[] = []
    for (const entry of await readdir(join(directory, prefix), { withFileTypes: true })) {
      const path = `${prefix}${entry.name}`
      if (entry.isSymbolicLink())
        throw new Error('Skill directories cannot contain symbolic links.')
      if (entry.isDirectory())
        files.push(...await readDirectory(`${path}/`))
      else if (entry.isFile() && path !== 'source.json')
        files.push({ path, bytes: await readFile(join(directory, path)) })
    }
    return files
  }
  return readDirectory('')
}

export async function replaceSkillDirectory(directory: string, files: readonly SkillFile[]): Promise<void> {
  const parent = dirname(resolve(directory))
  await mkdir(parent, { recursive: true })
  const temporary = await mkdtemp(join(parent, '.skill-stage-'))
  const staged = join(temporary, 'new')
  const backup = join(temporary, 'previous')
  let cleanup: 'remove' | 'retain-backup' = 'remove'
  try {
    await mkdir(staged)
    for (const file of files) {
      if (!file.path || file.path.split('/').some(part => !part || part === '.' || part === '..') || file.path.includes('\\'))
        throw new Error('Skill resources must use relative paths without directory traversal.')
      const target = join(staged, file.path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, file.bytes)
    }
    const hadPrevious = await rename(directory, backup).then(() => true).catch((error: NodeJS.ErrnoException) => {
      // A first sync has no existing destination to preserve.
      if (error.code === 'ENOENT')
        return false
      throw error
    })
    await rename(staged, directory).catch(async (error: unknown) => {
      if (hadPrevious) {
        cleanup = 'retain-backup'
        await rename(backup, directory)
        cleanup = 'remove'
      }
      throw error
    })
  }
  finally {
    if (cleanup === 'remove')
      await rm(temporary, { recursive: true, force: true })
  }
}

export async function prepareAgentSkillResources(input: { sourceDir: string, outputDir: string }): Promise<{ publicAssets: AgentSkillPublicAsset[], routes: string[] }> {
  const source = resolve(input.sourceDir)
  const output = resolve(input.outputDir)
  const outside = (path: string) => path === '..' || path.startsWith(`..${sep}`)
  if (!outside(relative(source, output)) || !outside(relative(output, source)))
    throw new Error('The Skill resource output must be outside the source directory.')
  const files = await readSkillFiles(input.sourceDir)
  await replaceSkillDirectory(input.outputDir, files)
  const bases = ['/', '/skills/unlighthouse/', '/.well-known/agent-skills/unlighthouse/']
  // Production serves these files from Cloudflare's asset layer, where only the
  // generated `_headers` file delivers route headers. That file drops every
  // exact `.md` rule once it passes Cloudflare's 100-rule budget, so non-root
  // bases use a base-wide glob and root files use directory globs plus exact
  // top-level routes. Omit `maxAge` on `publicAssets` so Nitro does not inject
  // an `immutable` rule that collides with `routeRules` on nested files.
  const directories = [
    ...new Set(files
      .filter(file => file.path.includes('/'))
      .map(file => `${file.path.split('/')[0]}/**`)),
  ]
  const standalone = files.filter(file => !file.path.includes('/')).map(file => file.path)
  return {
    publicAssets: bases.map(baseURL => ({ dir: input.outputDir, baseURL })),
    routes: bases.flatMap(base => base === '/'
      ? [
          ...directories,
          ...standalone,
        ].map(route => `${base}${route}`)
      : [`${base}**`]),
  }
}
