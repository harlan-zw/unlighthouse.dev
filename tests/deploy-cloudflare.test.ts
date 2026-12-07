import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { CLOUDFLARE_REQUIRED_SECRETS } from '../shared/cloudflare.ts'

function deploy(runtimeStatus: number) {
  return spawnSync(process.execPath, [
    '--experimental-strip-types',
    '--import',
    new URL('./fixtures/deploy-boundaries.ts', import.meta.url).href,
    new URL('../scripts/deploy-cloudflare.ts', import.meta.url).pathname,
  ], {
    cwd: new URL('../', import.meta.url),
    encoding: 'utf8',
    timeout: 10_000,
    env: {
      PATH: process.env.PATH,
      ...Object.fromEntries(CLOUDFLARE_REQUIRED_SECRETS.map(name => [name, 'fixture-runtime-token'])),
      PUBLIC_EGRESS_VERSION_TAG: `public-egress-v1-${'a'.repeat(40)}`,
      FIXTURE_RUNTIME_STATUS: String(runtimeStatus),
      GITHUB_TOKEN: 'fixture-build-token',
    },
  })
}

test('never invokes deployment when GitHub accepts the build token but rejects the runtime PAT', () => {
  const result = deploy(401)
  assert.ifError(result.error)
  assert.equal(result.stdout.includes('fixture deployment invoked'), false)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /GitHub rejected the runtime access token \(HTTP 401\)/)
})

test('deploys when GitHub accepts the runtime PAT', () => {
  const result = deploy(200)
  assert.ifError(result.error)
  assert.equal(result.status, 0)
  assert.equal(result.stdout.includes('fixture deployment invoked'), true)
})
