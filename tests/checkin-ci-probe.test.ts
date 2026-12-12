import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it } from 'node:test'
import { runExternalChecks } from '@harlan-zw/nuxt-checkin/external'
import ci from '../checks/external/ci.mjs'

const VALID_SHA = 'a'.repeat(40)

function makeSnapshot(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-12-12T04:00:00.000Z')
  return {
    schemaVersion: 1,
    repository: 'harlan-zw/unlighthouse.dev',
    branch: 'main',
    observedAt: now.toISOString(),
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769320,
          name: 'Deploy',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:58:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769320',
        },
      ],
    },
    ...overrides,
  }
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
    const [workflow] = report.results[0].result.evidence.workflows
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
    assert.deepEqual(report.results[0].result.evidence.workflows.map(row => [row.name, row.state._tag]), [
      ['Deploy', 'success'],
    ])
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('reads controller workflow runs from PULLD_GITHUB_RUNS_SNAPSHOT_PATH without calling gh', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot()))
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nconsole.error("gh must not be called")\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)
  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.equal(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Pass')
    const [workflow] = report.results[0].result.evidence.workflows
    assert.equal(workflow.latestRun.headSha, VALID_SHA)
    assert.equal(workflow.state._tag, 'success')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('marks truncated controller snapshots as incomplete', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  const snapshotPath = join(root, 'pulld-github-runs.json')
  const snapshot = makeSnapshot()
  snapshot.workflowRuns.truncated = true
  writeFileSync(snapshotPath, JSON.stringify(snapshot))
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)
  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.equal(report.results[0].result._tag, 'Warn')
    assert.equal(report.results[0].result.coverage, 'incomplete')
    assert.notEqual(exitCode, 0)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('never falls back to gh when PULLD_GITHUB_RUNS_SNAPSHOT_PATH is invalid, stale, missing, relative, symlinked, or unavailable', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nconsole.log(JSON.stringify([{ workflowName: "Deploy", status: "completed", conclusion: "success" }]))\n')
  chmodSync(join(root, 'gh'), 0o755)

  const validPath = join(root, 'valid.json')
  writeFileSync(validPath, JSON.stringify(makeSnapshot()))
  const symlinkPath = join(root, 'symlink.json')
  symlinkSync(validPath, symlinkPath)

  const stalePath = join(root, 'stale.json')
  writeFileSync(stalePath, JSON.stringify(makeSnapshot({ observedAt: '2026-12-12T03:00:00.000Z' })))

  const wrongRepoPath = join(root, 'wrong-repo.json')
  writeFileSync(wrongRepoPath, JSON.stringify(makeSnapshot({ repository: 'harlan-zw/other' })))

  const unavailablePath = join(root, 'unavailable.json')
  writeFileSync(unavailablePath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Unavailable', reason: 'GitHub API failed.' },
  })))

  const cases = [
    '',
    '   ',
    join(root, 'does-not-exist.json'),
    'pulld-github-runs.json',
    symlinkPath,
    stalePath,
    wrongRepoPath,
    unavailablePath,
  ]

  try {
    for (const snapshotPath of cases) {
      const { report } = await runExternalChecks([ci], {
        required: ['repository.ci'],
      }, {
        rootDir: root,
        now: new Date('2026-12-12T04:01:00.000Z'),
        env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
      })
      assert.equal(report.results[0].result._tag, 'Unavailable', `expected Unavailable for ${JSON.stringify(snapshotPath)}`)
    }
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('ignores extra top-level keys on schemaVersion 1 snapshots while enforcing size and workflowRuns limits', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const extraKeysPath = join(root, 'extra-keys.json')
  writeFileSync(extraKeysPath, JSON.stringify(makeSnapshot({
    headSha: VALID_SHA,
    workflowVerdicts: { Deploy: 'success' },
    futureMetadata: { source: 'pulld-v1.1' },
  })))

  const oversizedPath = join(root, 'oversized.json')
  writeFileSync(oversizedPath, JSON.stringify(makeSnapshot({
    futureMetadata: 'x'.repeat(70 * 1024),
  })))

  try {
    const okRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: extraKeysPath },
    })
    assert.equal(okRun.exitCode, 0)
    assert.equal(okRun.report.results[0].result._tag, 'Pass')

    const oversizedRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: oversizedPath },
    })
    assert.equal(oversizedRun.report.results[0].result._tag, 'Unavailable')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
