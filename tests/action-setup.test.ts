import assert from 'node:assert/strict'
import test from 'node:test'
import { buildWorkflow } from '../app/sections/github-action/buildWorkflow.ts'

test('point the scan at the selected HTML directory relative to checkout', () => {
  const workflow = buildWorkflow('pnpm', { type: 'static', directory: ' ./apps/web/.output/public/ ' })
  assert.match(workflow!, /build-dir: 'apps\/web\/\.output\/public'/)
})

test('an invalid directory cannot become a workflow input or another YAML line', () => {
  for (const directory of [
    '',
    '/',
    '/tmp',
    '../',
    'site/../dist',
    'false\n  run: echo',
    'dist\nother',
    'site/$HOME',
  ])
    assert.equal(buildWorkflow('npm', { type: 'static', directory }), null, directory)
})
