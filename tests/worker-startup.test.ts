import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadNuxtConfig } from 'nuxt/kit'

test('Wrangler profiles startup with the site compatibility settings', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'unlighthouse-worker-startup-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const config = await loadNuxtConfig({
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    dotenv: false,
  })
  const settings = config.nitro!.cloudflare!.wrangler!
  await writeFile(join(directory, 'worker.mjs'), 'export default { fetch() { return new Response("ok") } }')
  await writeFile(join(directory, 'wrangler.json'), JSON.stringify({
    name: 'startup-regression',
    main: 'worker.mjs',
    compatibility_date: settings.compatibility_date,
    compatibility_flags: ['nodejs_compat', ...settings.compatibility_flags!],
  }))
  const cli = join(dirname(fileURLToPath(import.meta.resolve('wrangler/package.json'))), 'bin/wrangler.js')
  const result = spawnSync(process.execPath, [
    cli,
    'check',
    'startup',
    '--config',
    join(directory, 'wrangler.json'),
    '--outfile',
    join(directory, 'startup.cpuprofile'),
  ], {
    cwd: directory,
    // The fixture needs no application secrets or account credentials.
    env: {
      PATH: process.env.PATH,
      HOME: directory,
      CI: 'true',
      WRANGLER_SEND_METRICS: 'false',
    } as unknown as NodeJS.ProcessEnv,
    encoding: 'utf8',
    timeout: 60_000,
  })
  assert.equal(result.status, 0, `${result.error?.message ?? ''}\n${result.stdout}\n${result.stderr}`)
})
