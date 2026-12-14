import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { join, resolve } from 'pathe'
import { prepareAgentSkillResources, readSkillFiles, replaceSkillDirectory } from '../build/agent-skill-resources.ts'

async function withTempWorkspace(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-skill-resources-'))
  try {
    await run(dir)
  }
  finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('stages skill references across all 3 base URLs and excludes source.json', async () => {
  await withTempWorkspace(async (root) => {
    const sourceDir = resolve(import.meta.dirname, '../skills/unlighthouse')
    const outputDir = join(root, 'staged')

    const result = await prepareAgentSkillResources({ sourceDir, outputDir })

    assert.deepEqual(result.publicAssets, [
      { dir: outputDir, baseURL: '/', maxAge: 3600 },
      { dir: outputDir, baseURL: '/skills/unlighthouse/', maxAge: 3600 },
      { dir: outputDir, baseURL: '/.well-known/agent-skills/unlighthouse/', maxAge: 3600 },
    ])

    assert.deepEqual(result.routes.sort(), [
      '/.well-known/agent-skills/unlighthouse/SKILL.md',
      '/.well-known/agent-skills/unlighthouse/references/**',
      '/SKILL.md',
      '/references/**',
      '/skills/unlighthouse/SKILL.md',
      '/skills/unlighthouse/references/**',
    ])

    const skillContent = await readFile(join(outputDir, 'SKILL.md'), 'utf8')
    const cliRefContent = await readFile(join(outputDir, 'references/cli-and-mcp.md'), 'utf8')
    const checksRefContent = await readFile(join(outputDir, 'references/checks-and-config.md'), 'utf8')

    assert.match(skillContent, /references\/cli-and-mcp\.md/)
    assert.match(cliRefContent, /query_sql/)
    assert.match(checksRefContent, /Built-in Checks/)

    await assert.rejects(
      access(join(outputDir, 'source.json')),
      { code: 'ENOENT' },
    )
  })
})

test('rejects output directories inside or containing the source directory', async () => {
  await withTempWorkspace(async (root) => {
    const sourceDir = join(root, 'skills/unlighthouse')
    await mkdir(sourceDir, { recursive: true })
    await writeFile(join(sourceDir, 'SKILL.md'), '# test\n')

    await assert.rejects(
      prepareAgentSkillResources({ sourceDir, outputDir: sourceDir }),
      /outside the source directory/,
    )
    await assert.rejects(
      prepareAgentSkillResources({
        sourceDir,
        outputDir: join(sourceDir, 'nested'),
      }),
      /outside the source directory/,
    )
    await assert.rejects(
      prepareAgentSkillResources({ sourceDir, outputDir: root }),
      /outside the source directory/,
    )
  })
})

test('rejects directory traversal paths and symlinks in skill resources', async () => {
  await withTempWorkspace(async (root) => {
    const outputDir = join(root, 'staged')
    const encoder = new TextEncoder()

    for (const badPath of [
      '../escape.md',
      'references/../../escape.md',
      'references\\cli.md',
      '/abs.md',
      '',
    ]) {
      await assert.rejects(
        replaceSkillDirectory(outputDir, [
          {
            path: badPath,
            bytes: encoder.encode('bad'),
          },
        ]),
        /without directory traversal/,
      )
    }

    const symlinkDir = join(root, 'with-symlink')
    await mkdir(symlinkDir, { recursive: true })
    await writeFile(join(root, 'target.md'), '# external\n')
    await symlink(join(root, 'target.md'), join(symlinkDir, 'link.md'))

    await assert.rejects(
      readSkillFiles(symlinkDir),
      /symbolic links/,
    )
  })
})
