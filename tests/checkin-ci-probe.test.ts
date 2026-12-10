import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it } from 'node:test'
import { runExternalChecks } from '@harlan-zw/nuxt-checkin/external'
import ci from '../checks/external/ci.mjs'

const completed = (conclusion: string) => ({ status: 'completed', conclusion })

for (const scenario of [
  { name: 'successful gate', runs: [completed('success')], tag: 'Pass', exitCode: 0 },
  { name: 'failed gate', runs: [completed('failure')], tag: 'Fail', exitCode: 1 },
  { name: 'pending gate', runs: [{ status: 'in_progress', conclusion: null }], tag: 'Warn', exitCode: 1 },
  { name: 'missing gate', runs: [], tag: 'Unavailable', exitCode: 2 },
  { name: 'new workflow without evidence', runs: [completed('success')], tag: 'Unavailable', exitCode: 2, extraWorkflow: 'Audit' },
  { name: 'skipped gate without a verdict', runs: [completed('skipped')], tag: 'Unavailable', exitCode: 2 },
  { name: 'skipped gate after failure', runs: [completed('skipped'), completed('failure')], tag: 'Fail', exitCode: 1 },
  { name: 'skipped gate after success', runs: [completed('skipped'), completed('success')], tag: 'Pass', exitCode: 0 },
]) {
  it(`excludes automation workflows while retaining a ${scenario.name}`, async () => {
    const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
    mkdirSync(join(root, '.github/workflows'), { recursive: true })
    writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
    writeFileSync(join(root, '.github/workflows/pulld.yml'), 'name: Pulld\n')
    writeFileSync(join(root, '.github/workflows/pulld-automations.yml'), 'name: Pulld Automations\n')
    if ('extraWorkflow' in scenario)
      writeFileSync(join(root, '.github/workflows/audit.yml'), `name: ${scenario.extraWorkflow}\n`)
    writeFileSync(join(root, 'gh'), `#!/usr/bin/env node
const args = process.argv.slice(2)
const name = args[args.indexOf('--workflow') + 1]
const runs = name === 'Deploy' ? ${JSON.stringify(scenario.runs)} : name === 'Audit' ? [] : [{ status: 'completed', conclusion: 'skipped' }]
console.log(JSON.stringify(runs.map(run => ({ ...run, workflowName: name }))))
`)
    chmodSync(join(root, 'gh'), 0o755)
    try {
      const { report, exitCode } = await runExternalChecks([ci], { required: ['repository.ci'] }, {
        rootDir: root,
        env: { ...process.env, PATH: `${root}:${process.env.PATH}` },
      })
      assert.equal(exitCode, scenario.exitCode)
      assert.equal(report.results[0].result._tag, scenario.tag)
      if (scenario.tag !== 'Unavailable') {
        const result = report.results[0].result
        assert.ok('evidence' in result)
        assert.ok(Array.isArray(result.evidence.workflows))
        assert.deepEqual(result.evidence.workflows.map((row: { name: string }) => row.name), ['Deploy'])
        assert.equal(report.coverage, 'complete')
      }
    }
    finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

it('reads the gate from main runs only, so a red PR run cannot decide the state', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), `#!/usr/bin/env node
const args = process.argv.slice(2)
const branchFlag = args.indexOf('--branch')
const branch = branchFlag === -1 ? null : args[branchFlag + 1]
const runs = [
  { workflowName: 'Deploy', headSha: 'pr-sha', status: 'completed', conclusion: 'failure', headBranch: 'feature' },
  { workflowName: 'Deploy', headSha: 'main-sha', status: 'completed', conclusion: 'success', headBranch: 'main' },
]
console.log(JSON.stringify(branch ? runs.filter(run => run.headBranch === branch) : runs))
`)
  chmodSync(join(root, 'gh'), 0o755)
  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      env: { ...process.env, PATH: `${root}:${process.env.PATH}` },
    })
    const result = report.results[0].result
    assert.ok('evidence' in result)
    assert.ok(Array.isArray(result.evidence.workflows))
    const [workflow] = result.evidence.workflows
    assert.equal(workflow.latestRun.headSha, 'main-sha')
    assert.equal(workflow.state._tag, 'success')
    assert.equal(exitCode, 0)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('keeps per-workflow results when the flat run listing is rate limited', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), `#!/usr/bin/env node
const args = process.argv.slice(2)
const workflow = args.indexOf('--workflow')
if (workflow === -1) { console.error('Rate limited'); process.exit(1) }
console.log(JSON.stringify([{ workflowName: args[workflow + 1], status: 'completed', conclusion: 'success' }]))
`)
  chmodSync(join(root, 'gh'), 0o755)
  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      env: { ...process.env, PATH: `${root}:${process.env.PATH}` },
    })
    assert.equal(exitCode, 0)
    const result = report.results[0].result
    assert.ok('evidence' in result)
    assert.ok(Array.isArray(result.evidence.workflows))
    assert.deepEqual(result.evidence.workflows.map((row: { name: string, state: { _tag: string } }) => [row.name, row.state._tag]), [
      ['Deploy', 'success'],
    ])
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
