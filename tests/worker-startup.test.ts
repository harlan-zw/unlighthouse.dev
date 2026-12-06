import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import config from '../nuxt.config.ts'

test('the configured compatibility date boots in the bundled Worker runtime', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'worker-startup-'))
  try {
    await writeFile(join(directory, 'index.mjs'), 'export default { fetch() { return new Response("worker ready") } }')
    await writeFile(join(directory, 'wrangler.json'), JSON.stringify({
      name: 'worker-startup-fixture',
      main: 'index.mjs',
      compatibility_date: config.nitro!.cloudflare!.wrangler!.compatibility_date,
      compatibility_flags: config.nitro!.cloudflare!.wrangler!.compatibility_flags,
    }))
    const cli = fileURLToPath(new URL('./bin/wrangler.js', import.meta.resolve('wrangler/package.json')))
    const result = spawnSync(process.execPath, [cli, 'check', 'startup', '--config', join(directory, 'wrangler.json'), '--outfile', join(directory, 'startup.cpuprofile')], {
      encoding: 'utf8',
      cwd: directory,
      timeout: 30_000,
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    })
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr)
  }
  finally {
    await rm(directory, { recursive: true, force: true })
  }
})
