import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it } from 'node:test'
import { runExternalChecks } from '@harlan-zw/nuxt-checkin/external'
import ci from '../checks/external/ci.mjs'

const completed = (conclusion: string) => ({ status: 'completed', conclusion })

for (const scenario of [
  {
    name: 'successful gate',
    runs: [
      completed('success'),
    ],
    tag: 'Pass',
    exitCode: 0,
  },
  {
    name: 'failed gate',
    runs: [
      completed('failure'),
    ],
    tag: 'Fail',
    exitCode: 1,
  },
  {
    name: 'pending gate',
    runs: [
      { status: 'in_progress', conclusion: null },
    ],
    tag: 'Warn',
    exitCode: 1,
  },
  {
    name: 'missing gate',
    runs: [],
    tag: 'Unavailable',
    exitCode: 2,
  },
  {
    name: 'new workflow without evidence',
    runs: [
      completed('success'),
    ],
    tag: 'Unavailable',
    exitCode: 2,
    extraWorkflow: 'Audit',
  },
  {
    name: 'skipped gate without a verdict',
    runs: [
      completed('skipped'),
    ],
    tag: 'Unavailable',
    exitCode: 2,
  },
  {
    name: 'skipped gate after failure',
    runs: [
      completed('skipped'),
      completed('failure'),
    ],
    tag: 'Fail',
    exitCode: 1,
  },
  {
    name: 'skipped gate after success',
    runs: [
      completed('skipped'),
      completed('success'),
    ],
    tag: 'Pass',
    exitCode: 0,
  },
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
      const { report, exitCode } = await runExternalChecks([ci], {
        required: ['repository.ci'],
      }, {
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

const VALID_SHA = 'a'.repeat(40)
const OTHER_SHA = 'b'.repeat(40)

function makeVerdictRun(overrides: Record<string, unknown> = {}) {
  const id = typeof overrides.id === 'number'
    ? overrides.id
    : 48905769400
  return {
    id,
    name: 'CI',
    head_branch: 'fix/feature',
    head_sha: VALID_SHA,
    event: 'pull_request',
    status: 'completed',
    conclusion: 'success',
    created_at: '2026-12-12T03:55:00.000Z',
    updated_at: '2026-12-12T03:58:00.000Z',
    html_url: `https://github.com/harlan-zw/unlighthouse.dev/actions/runs/${id}`,
    ...overrides,
  }
}

function makeVerdictEntry(overrides: Record<string, unknown> = {}) {
  const latest = 'latest' in overrides
    ? overrides.latest
    : makeVerdictRun()
  const latestNonSkipped = 'latestNonSkipped' in overrides
    ? overrides.latestNonSkipped
    : latest
  return {
    workflowId: 1001,
    name: 'CI',
    path: '.github/workflows/ci.yml',
    latest,
    latestNonSkipped,
    ...overrides,
  }
}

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

it('resolves PR-only and weekly workflows cleanly from latestByWorkflow even when workflowRuns is truncated', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-verdicts-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy-cloudflare.yml'), 'name: Deploy to Cloudflare\n')
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'name: CI\n')
  writeFileSync(join(root, '.github/workflows/pulld.yml'), 'name: Pulld\n')
  writeFileSync(join(root, '.github/workflows/pulld-automations.yml'), 'name: Pulld Automations\n')
  writeFileSync(join(root, '.github/workflows/pulld-d1-query-review.yml'), 'name: Pulld D1 Query Review\n')
  writeFileSync(join(root, '.github/workflows/pulld-seo-review.yml'), 'name: Pulld SEO Review\n')
  writeFileSync(join(root, '.github/workflows/pulld-vitals-review.yml'), 'name: Pulld Vitals Review\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nconsole.error("gh must not be called")\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const deployRun = makeVerdictRun({
    id: 48905769320,
    name: 'Deploy to Cloudflare',
    head_branch: 'main',
    event: 'push',
  })
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: true,
      entries: [
        {
          id: 48905769320,
          name: 'Deploy to Cloudflare',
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
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy to Cloudflare',
          path: '.github/workflows/deploy-cloudflare.yml',
          latest: deployRun,
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769401,
            name: 'CI PR #299',
            head_branch: 'fix/pr-branch',
            head_sha: OTHER_SHA,
            event: 'pull_request',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1003,
          name: 'Pulld',
          path: '.github/workflows/pulld.yml',
          latest: makeVerdictRun({
            id: 48905769402,
            name: 'Pulld',
            head_branch: null,
            head_sha: OTHER_SHA,
            event: 'pull_request',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1004,
          name: 'Pulld Automations',
          path: '.github/workflows/pulld-automations.yml',
          latest: makeVerdictRun({
            id: 48905769403,
            name: 'Pulld Automations',
            head_branch: 'main',
            event: 'schedule',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1005,
          name: 'Pulld D1 Query Review',
          path: '.github/workflows/pulld-d1-query-review.yml',
          latest: makeVerdictRun({
            id: 48905769404,
            name: 'Pulld D1 Query Review',
            head_branch: 'main',
            event: 'schedule',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1006,
          name: 'Pulld SEO Review',
          path: '.github/workflows/pulld-seo-review.yml',
          latest: makeVerdictRun({
            id: 48905769405,
            name: 'Pulld SEO Review',
            head_branch: 'main',
            event: 'schedule',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1007,
          name: 'Pulld Vitals Review',
          path: '.github/workflows/pulld-vitals-review.yml',
          latest: makeVerdictRun({
            id: 48905769406,
            name: 'Pulld Vitals Review',
            head_branch: 'main',
            event: 'schedule',
          }),
        }),
      ],
    },
  })))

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
    const workflows = report.results[0].result.evidence.workflows
    assert.deepEqual(workflows.map(workflow => workflow.name), [
      'CI',
      'Deploy to Cloudflare',
      'Pulld D1 Query Review',
      'Pulld SEO Review',
      'Pulld Vitals Review',
    ])
    assert.ok(workflows.every(workflow => workflow.state._tag === 'success'))
    const ciWorkflow = workflows.find(workflow => workflow.name === 'CI')
    assert.equal(ciWorkflow.latestRun.headSha, OTHER_SHA)
    assert.equal(ciWorkflow.latestRun.headBranch, 'fix/pr-branch')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('fails when a PR-branch workflow failed in latestByWorkflow', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-pr-fail-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'name: CI\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769320,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769410,
            name: 'CI',
            head_branch: 'fix/broken-pr',
            conclusion: 'failure',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Fail')
    const ciWorkflow = report.results[0].result.evidence.workflows.find(workflow => workflow.name === 'CI')
    assert.deepEqual(ciWorkflow.state, { _tag: 'failure', consecutiveFailures: 1 })
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('reads through skipped and cancelled latest runs via latestNonSkipped', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-skipped-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/review.yml'), 'name: Review\n')
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'name: CI\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  // Review has a skipped main run and a passing PR run in latestNonSkipped.
  const passSnapshotPath = join(root, 'pulld-pass.json')
  writeFileSync(passSnapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769501,
          name: 'Review',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'skipped',
          created_at: '2026-12-12T03:59:00.000Z',
          updated_at: '2026-12-12T03:59:05.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769501',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Review',
          path: '.github/workflows/review.yml',
          latest: makeVerdictRun({
            id: 48905769501,
            name: 'Review',
            head_branch: 'main',
            event: 'issue_comment',
            conclusion: 'skipped',
            created_at: '2026-12-12T03:59:00.000Z',
            updated_at: '2026-12-12T03:59:05.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769490,
            name: 'Review',
            head_branch: 'fix/pr',
            event: 'pull_request',
            conclusion: 'success',
            created_at: '2026-12-12T03:40:00.000Z',
            updated_at: '2026-12-12T03:42:00.000Z',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769502,
            name: 'CI',
            head_branch: 'docs/edit',
            conclusion: 'cancelled',
            created_at: '2026-12-12T03:58:00.000Z',
            updated_at: '2026-12-12T03:58:10.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769491,
            name: 'CI',
            head_branch: 'fix/pr',
            conclusion: 'success',
            created_at: '2026-12-12T03:41:00.000Z',
            updated_at: '2026-12-12T03:44:00.000Z',
          }),
        }),
      ],
    },
  })))

  // Cancelled latest run must not mask a prior failure in latestNonSkipped.
  const failSnapshotPath = join(root, 'pulld-fail.json')
  writeFileSync(failSnapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Available', truncated: false, entries: [] },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Review',
          path: '.github/workflows/review.yml',
          latest: makeVerdictRun({ id: 48905769510, name: 'Review', conclusion: 'success' }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769511,
            name: 'CI',
            conclusion: 'cancelled',
            created_at: '2026-12-12T03:59:00.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769509,
            name: 'CI',
            conclusion: 'failure',
            created_at: '2026-12-12T03:40:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const passRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: passSnapshotPath },
    })
    assert.equal(passRun.exitCode, 0)
    assert.equal(passRun.report.results[0].result._tag, 'Pass')
    assert.deepEqual(
      passRun.report.results[0].result.evidence.workflows.map(workflow => [workflow.name, workflow.state._tag]),
      [
        ['CI', 'success'],
        ['Review', 'success'],
      ],
    )

    const failRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: failSnapshotPath },
    })
    assert.notEqual(failRun.exitCode, 0)
    assert.equal(failRun.report.results[0].result._tag, 'Fail')
    const ciWorkflow = failRun.report.results[0].result.evidence.workflows.find(workflow => workflow.name === 'CI')
    assert.deepEqual(ciWorkflow.state, { _tag: 'failure', consecutiveFailures: 1 })
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('retains prior failures while a retry is pending in latestByWorkflow', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-retry-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'name: CI\n')
  writeFileSync(join(root, '.github/workflows/pulld-daily-checkin.yml'), 'name: Pulld Daily Check-in\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  // Both a PR workflow and a main workflow pending after a prior failure.
  const retryFailPath = join(root, 'retry-fail.json')
  writeFileSync(retryFailPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: true,
      entries: [
        {
          id: 48905769602,
          name: 'Pulld Daily Check-in',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T04:00:00.000Z',
          updated_at: '2026-12-12T04:00:30.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769602',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769610,
            name: 'CI',
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-12T04:00:00.000Z',
            updated_at: '2026-12-12T04:00:10.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769600,
            name: 'CI',
            status: 'completed',
            conclusion: 'failure',
            created_at: '2026-12-12T03:30:00.000Z',
            updated_at: '2026-12-12T03:35:00.000Z',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'Pulld Daily Check-in',
          path: '.github/workflows/pulld-daily-checkin.yml',
          latest: makeVerdictRun({
            id: 48905769602,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-12T04:00:00.000Z',
            updated_at: '2026-12-12T04:00:30.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769590,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'completed',
            conclusion: 'failure',
            created_at: '2026-12-11T21:00:00.000Z',
            updated_at: '2026-12-11T21:05:00.000Z',
          }),
        }),
      ],
    },
  })))

  // Pending retry after a prior success warns instead of failing.
  const retryWarnPath = join(root, 'retry-warn.json')
  writeFileSync(retryWarnPath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Available', truncated: false, entries: [] },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 48905769620,
            name: 'CI',
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-12T04:00:00.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769619,
            name: 'CI',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-12T03:30:00.000Z',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'Pulld Daily Check-in',
          path: '.github/workflows/pulld-daily-checkin.yml',
          latest: makeVerdictRun({
            id: 48905769621,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            conclusion: 'success',
          }),
        }),
      ],
    },
  })))

  try {
    const failRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: retryFailPath },
    })
    assert.notEqual(failRun.exitCode, 0)
    assert.equal(failRun.report.results[0].result._tag, 'Fail')
    const [ciWorkflow, checkinWorkflow] = failRun.report.results[0].result.evidence.workflows
    assert.deepEqual(ciWorkflow.state, {
      _tag: 'pending',
      consecutiveFailures: 1,
      previousConclusion: 'failure',
    })
    assert.deepEqual(checkinWorkflow.state, {
      _tag: 'pending',
      consecutiveFailures: 1,
      previousConclusion: 'failure',
    })

    const warnRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: retryWarnPath },
    })
    assert.equal(warnRun.report.results[0].result._tag, 'Warn')
    assert.equal(warnRun.report.results[0].result.coverage, undefined)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('prefers the fresher completed verdict copy when workflowRuns still shows the same run ID in progress', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-fresher-run-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'fresher-run.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769700,
          name: 'Deploy',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:56:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769700',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769700,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
            status: 'completed',
            conclusion: 'failure',
            created_at: '2026-12-12T03:55:00.000Z',
            updated_at: '2026-12-12T03:58:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Fail')
    assert.deepEqual(report.results[0].result.evidence.workflows[0].state, {
      _tag: 'failure',
      consecutiveFailures: 1,
    })
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('keeps a pending main run authoritative when latestByWorkflow has a newer branch success', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-pending-main-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'pending-main.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769710,
          name: 'Deploy',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:56:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769710',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769711,
            name: 'Deploy',
            head_branch: 'feat/preview',
            head_sha: OTHER_SHA,
            event: 'workflow_dispatch',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-12T03:59:00.000Z',
            updated_at: '2026-12-12T04:00:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Warn')
    assert.equal(report.results[0].result.evidence.workflows[0].latestRun.databaseId, 48905769710)
    assert.equal(report.results[0].result.evidence.workflows[0].state._tag, 'pending')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not let a newer skipped verdict turn an in-progress main retry green', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-skipped-pending-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'skipped-pending.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769720,
          name: 'Deploy',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:56:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769720',
        },
        {
          id: 48905769719,
          name: 'Deploy',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T03:50:00.000Z',
          updated_at: '2026-12-12T03:52:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769719',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769721,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
            status: 'completed',
            conclusion: 'skipped',
            created_at: '2026-12-12T03:59:00.000Z',
            updated_at: '2026-12-12T03:59:05.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769719,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-12T03:50:00.000Z',
            updated_at: '2026-12-12T03:52:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Warn')
    assert.equal(report.results[0].result.evidence.workflows[0].latestRun.databaseId, 48905769720)
    assert.equal(report.results[0].result.evidence.workflows[0].state._tag, 'pending')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not let a PR-branch run in latestByWorkflow override a substantive main verdict', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-main-wins-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'main-wins.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769999,
            name: 'Deploy',
            head_branch: 'feat/experimental',
            head_sha: OTHER_SHA,
            event: 'workflow_dispatch',
            conclusion: 'failure',
            created_at: '2026-12-12T03:59:00.000Z',
          }),
        }),
      ],
    },
  })))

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
    assert.equal(report.results[0].result.evidence.workflows[0].latestRun.headSha, VALID_SHA)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('reserves exact path matches before applying name fallback so one verdict cannot satisfy two workflows', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-no-double-match-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/a.yml'), 'name: Old\n')
  writeFileSync(join(root, '.github/workflows/b.yml'), 'name: New\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'single-verdict.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Available', truncated: false, entries: [] },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'New',
          path: '.github/workflows/a.yml',
          latest: makeVerdictRun({
            id: 48905769800,
            name: 'New',
            conclusion: 'success',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Unavailable')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not let flat workflowRuns hide a PR failure when two workflows share the same name', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-shared-name-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/ci-main.yml'), 'name: CI\n')
  writeFileSync(join(root, '.github/workflows/ci-pr.yml'), 'name: CI\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'shared-name.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769810,
          name: 'CI',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:58:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769810',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci-main.yml',
          latest: makeVerdictRun({
            id: 48905769810,
            name: 'CI',
            head_branch: 'main',
            event: 'push',
            conclusion: 'success',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'CI',
          path: '.github/workflows/ci-pr.yml',
          latest: makeVerdictRun({
            id: 48905769811,
            name: 'CI',
            head_branch: 'fix/pr',
            head_sha: OTHER_SHA,
            event: 'pull_request',
            conclusion: 'failure',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Fail')
    assert.deepEqual(
      report.results[0].result.evidence.workflows.map(workflow => workflow.state._tag).sort(),
      ['failure', 'success'],
    )
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not let a renamed workflow flat run satisfy a new workflow that reuses its old name', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-rename-reuse-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/a.yml'), 'name: New\n')
  writeFileSync(join(root, '.github/workflows/b.yml'), 'name: Old\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'rename-reuse.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48905769820,
          name: 'Old',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:58:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769820',
        },
        {
          id: 48905769819,
          name: 'Old',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T03:45:00.000Z',
          updated_at: '2026-12-12T03:48:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769819',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Old',
          path: '.github/workflows/a.yml',
          latest: makeVerdictRun({
            id: 48905769820,
            name: 'Old',
            head_branch: 'main',
            event: 'push',
            conclusion: 'success',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Unavailable')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not let a removed workflow file verdict satisfy a replacement workflow with the same name', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-removed-file-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/new.yml'), 'name: CI\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const snapshotPath = join(root, 'removed-file.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Available', truncated: false, entries: [] },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/old.yml',
          latest: makeVerdictRun({
            id: 48905769830,
            name: 'CI',
            conclusion: 'success',
          }),
        }),
      ],
    },
  })))

  try {
    const { report, exitCode } = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.notEqual(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Unavailable')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('keeps coverage incomplete when latestByWorkflow is Unavailable, truncated, or lacks runs for a workflow', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-incomplete-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const unavailablePath = join(root, 'verdicts-unavailable.json')
  writeFileSync(unavailablePath, JSON.stringify(makeSnapshot({
    latestByWorkflow: { _tag: 'Unavailable', reason: 'GitHub workflows endpoint failed.' },
  })))

  const unavailableFailPath = join(root, 'verdicts-unavailable-fail.json')
  writeFileSync(unavailableFailPath, JSON.stringify(makeSnapshot({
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
          conclusion: 'failure',
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:58:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48905769320',
        },
      ],
    },
    latestByWorkflow: { _tag: 'Unavailable', reason: 'GitHub workflows endpoint failed.' },
  })))

  const truncatedPath = join(root, 'verdicts-truncated.json')
  writeFileSync(truncatedPath, JSON.stringify(makeSnapshot({
    latestByWorkflow: {
      _tag: 'Available',
      truncated: true,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769320,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
          }),
        }),
      ],
    },
  })))

  const zeroRunsPath = join(root, 'zero-runs.json')
  writeFileSync(zeroRunsPath, JSON.stringify(makeSnapshot({
    workflowRuns: { _tag: 'Available', truncated: false, entries: [] },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: null,
          latestNonSkipped: null,
        }),
      ],
    },
  })))

  const emptyVerdictTruncatedPath = join(root, 'empty-verdict-truncated.json')
  writeFileSync(emptyVerdictTruncatedPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: true,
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
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: null,
          latestNonSkipped: null,
        }),
      ],
    },
  })))

  const ignoredVerdictTruncatedPath = join(root, 'ignored-verdict-truncated.json')
  writeFileSync(ignoredVerdictTruncatedPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: true,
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
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769322,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
            conclusion: 'skipped',
            created_at: '2026-12-12T03:59:00.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 48905769321,
            name: 'Deploy',
            head_branch: 'main',
            event: 'push',
            conclusion: 'cancelled',
            created_at: '2026-12-12T03:57:00.000Z',
          }),
        }),
      ],
    },
  })))

  const discardedBranchTruncatedPath = join(root, 'discarded-branch-truncated.json')
  writeFileSync(discardedBranchTruncatedPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: true,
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
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'Deploy',
          path: '.github/workflows/deploy.yml',
          latest: makeVerdictRun({
            id: 48905769325,
            name: 'Deploy',
            head_branch: 'feat/preview',
            head_sha: OTHER_SHA,
            event: 'workflow_dispatch',
            conclusion: 'success',
            created_at: '2026-12-12T03:59:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const unavailableRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: unavailablePath },
    })
    assert.equal(unavailableRun.report.results[0].result._tag, 'Warn')
    assert.equal(unavailableRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(unavailableRun.exitCode, 0)

    const unavailableFailRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: unavailableFailPath },
    })
    assert.equal(unavailableFailRun.report.results[0].result._tag, 'Fail')
    assert.equal(unavailableFailRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(unavailableFailRun.exitCode, 0)

    const truncatedRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: truncatedPath },
    })
    assert.equal(truncatedRun.report.results[0].result._tag, 'Warn')
    assert.equal(truncatedRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(truncatedRun.exitCode, 0)

    const zeroRunsRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: zeroRunsPath },
    })
    assert.equal(zeroRunsRun.report.results[0].result._tag, 'Unavailable')
    assert.notEqual(zeroRunsRun.exitCode, 0)

    const emptyVerdictTruncatedRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: emptyVerdictTruncatedPath },
    })
    assert.equal(emptyVerdictTruncatedRun.report.results[0].result._tag, 'Warn')
    assert.equal(emptyVerdictTruncatedRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(emptyVerdictTruncatedRun.exitCode, 0)

    const ignoredVerdictTruncatedRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: ignoredVerdictTruncatedPath },
    })
    assert.equal(ignoredVerdictTruncatedRun.report.results[0].result._tag, 'Warn')
    assert.equal(ignoredVerdictTruncatedRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(ignoredVerdictTruncatedRun.exitCode, 0)

    const discardedBranchTruncatedRun = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: discardedBranchTruncatedPath },
    })
    assert.equal(discardedBranchTruncatedRun.report.results[0].result._tag, 'Warn')
    assert.equal(discardedBranchTruncatedRun.report.results[0].result.coverage, 'incomplete')
    assert.notEqual(discardedBranchTruncatedRun.exitCode, 0)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('rejects malformed latestByWorkflow snapshots fail-closed without falling back to gh', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-invalid-verdicts-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/deploy.yml'), 'name: Deploy\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nconsole.log(JSON.stringify([{ workflowName: "Deploy", status: "completed", conclusion: "success" }]))\n')
  chmodSync(join(root, 'gh'), 0o755)

  const invalidCases: Array<[string, unknown]> = [
    ['null section', null],
    [
      'unknown tag',
      { _tag: 'Other' },
    ],
    [
      'unavailable missing reason',
      { _tag: 'Unavailable', reason: '' },
    ],
    [
      'non-boolean truncated',
      { _tag: 'Available', truncated: 'no', entries: [] },
    ],
    [
      'too many entries',
      {
        _tag: 'Available',
        truncated: false,
        entries: Array.from({ length: 101 }, (_, index) => makeVerdictEntry({
          workflowId: index + 1,
          name: `Workflow ${index + 1}`,
          path: `.github/workflows/w-${index + 1}.yml`,
          latest: null,
          latestNonSkipped: null,
        })),
      },
    ],
    [
      'non-positive workflowId',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({ workflowId: 0 }),
        ],
      },
    ],
    [
      'duplicate workflowId',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({ workflowId: 7, name: 'A', path: '.github/workflows/a.yml' }),
          makeVerdictEntry({ workflowId: 7, name: 'B', path: '.github/workflows/b.yml' }),
        ],
      },
    ],
    [
      'wrong-repo html_url',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ html_url: 'https://github.com/evil/repo/actions/runs/48905769400' }),
          }),
        ],
      },
    ],
    [
      'bad head_sha',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ head_sha: 'not-a-sha' }),
          }),
        ],
      },
    ],
    [
      'invalid status',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ status: 'bogus' }),
          }),
        ],
      },
    ],
    [
      'empty conclusion',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ conclusion: '' }),
          }),
        ],
      },
    ],
    [
      'invalid date',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ created_at: 'not-a-date' }),
          }),
        ],
      },
    ],
    [
      'missing event',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ event: '' }),
          }),
        ],
      },
    ],
    [
      'non-positive run id',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ id: -1, html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/-1' }),
          }),
        ],
      },
    ],
    [
      'latest null with latestNonSkipped present',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: null,
            latestNonSkipped: makeVerdictRun(),
          }),
        ],
      },
    ],
    [
      'latestNonSkipped newer than latest',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ id: 48905769401, created_at: '2026-12-12T03:00:00.000Z' }),
            latestNonSkipped: makeVerdictRun({ id: 48905769402, created_at: '2026-12-12T03:50:00.000Z' }),
          }),
        ],
      },
    ],
    [
      'same run id with conflicting conclusions',
      {
        _tag: 'Available',
        truncated: false,
        entries: [
          makeVerdictEntry({
            latest: makeVerdictRun({ id: 48905769401, conclusion: 'success' }),
            latestNonSkipped: makeVerdictRun({ id: 48905769401, conclusion: 'failure' }),
          }),
        ],
      },
    ],
  ]

  try {
    for (const [label, latestByWorkflow] of invalidCases) {
      const snapshotPath = join(root, `${label.replace(/\W+/g, '-')}.json`)
      writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({ latestByWorkflow })))
      const { report } = await runExternalChecks([ci], {
        required: ['repository.ci'],
      }, {
        rootDir: root,
        now: new Date('2026-12-12T04:01:00.000Z'),
        env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
      })
      assert.equal(report.results[0].result._tag, 'Unavailable', `expected Unavailable for ${label}`)
    }
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('passes when only Pulld Daily Check-in itself is in progress after a clean prior run', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-ci-self-pending-'))
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'name: CI\n')
  writeFileSync(join(root, '.github/workflows/pulld-daily-checkin.yml'), 'name: Pulld Daily Check-in\n')
  writeFileSync(join(root, 'gh'), '#!/usr/bin/env node\nprocess.exit(1)\n')
  chmodSync(join(root, 'gh'), 0o755)

  const selfHealthyPath = join(root, 'self-healthy.json')
  writeFileSync(selfHealthyPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 49060431985,
          name: 'Pulld Daily Check-in',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T04:00:00.000Z',
          updated_at: '2026-12-12T04:00:30.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/49060431985',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 49060431900,
            name: 'CI',
            status: 'completed',
            conclusion: 'success',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'Pulld Daily Check-in',
          path: '.github/workflows/pulld-daily-checkin.yml',
          latest: makeVerdictRun({
            id: 49060431985,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-12T04:00:00.000Z',
            updated_at: '2026-12-12T04:00:30.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 49026141691,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-11T21:05:00.000Z',
            updated_at: '2026-12-11T21:11:00.000Z',
          }),
        }),
      ],
    },
  })))

  const selfStalledPath = join(root, 'self-stalled.json')
  writeFileSync(selfStalledPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 49060431985,
          name: 'Pulld Daily Check-in',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T03:15:00.000Z',
          updated_at: '2026-12-12T03:20:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/49060431985',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 49060431900,
            name: 'CI',
            status: 'completed',
            conclusion: 'success',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'Pulld Daily Check-in',
          path: '.github/workflows/pulld-daily-checkin.yml',
          latest: makeVerdictRun({
            id: 49060431985,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-12T03:15:00.000Z',
            updated_at: '2026-12-12T03:20:00.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 49026141691,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-11T21:05:00.000Z',
            updated_at: '2026-12-11T21:11:00.000Z',
          }),
        }),
      ],
    },
  })))

  const selfStackedPath = join(root, 'self-stacked.json')
  writeFileSync(selfStackedPath, JSON.stringify(makeSnapshot({
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 49060431990,
          name: 'Pulld Daily Check-in',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'queued',
          conclusion: null,
          created_at: '2026-12-12T04:00:30.000Z',
          updated_at: '2026-12-12T04:00:30.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/49060431990',
        },
        {
          id: 49060431985,
          name: 'Pulld Daily Check-in',
          head_branch: 'main',
          head_sha: VALID_SHA,
          status: 'in_progress',
          conclusion: null,
          created_at: '2026-12-12T03:55:00.000Z',
          updated_at: '2026-12-12T03:56:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/49060431985',
        },
      ],
    },
    latestByWorkflow: {
      _tag: 'Available',
      truncated: false,
      entries: [
        makeVerdictEntry({
          workflowId: 1001,
          name: 'CI',
          path: '.github/workflows/ci.yml',
          latest: makeVerdictRun({
            id: 49060431900,
            name: 'CI',
            status: 'completed',
            conclusion: 'success',
          }),
        }),
        makeVerdictEntry({
          workflowId: 1002,
          name: 'Pulld Daily Check-in',
          path: '.github/workflows/pulld-daily-checkin.yml',
          latest: makeVerdictRun({
            id: 49060431990,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'workflow_dispatch',
            status: 'queued',
            conclusion: null,
            created_at: '2026-12-12T04:00:30.000Z',
            updated_at: '2026-12-12T04:00:30.000Z',
          }),
          latestNonSkipped: makeVerdictRun({
            id: 49026141691,
            name: 'Pulld Daily Check-in',
            head_branch: 'main',
            event: 'schedule',
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-11T21:05:00.000Z',
            updated_at: '2026-12-11T21:11:00.000Z',
          }),
        }),
      ],
    },
  })))

  try {
    const cleanEnv = { ...process.env, PATH: `${root}:${process.env.PATH}` }
    delete cleanEnv.GITHUB_RUN_ID
    delete cleanEnv.GITHUB_WORKFLOW

    const healthy = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...cleanEnv, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: selfHealthyPath },
    })
    assert.equal(healthy.exitCode, 0)
    assert.equal(healthy.report.results[0].result._tag, 'Pass')
    const selfWorkflow = healthy.report.results[0].result.evidence.workflows.find(w => w.name === 'Pulld Daily Check-in')
    assert.deepEqual(selfWorkflow.state, {
      _tag: 'pending',
      consecutiveFailures: 0,
      previousConclusion: 'success',
    })

    const matchingRunId = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...cleanEnv, GITHUB_RUN_ID: '49060431985', PULLD_GITHUB_RUNS_SNAPSHOT_PATH: selfHealthyPath },
    })
    assert.equal(matchingRunId.exitCode, 0)
    assert.equal(matchingRunId.report.results[0].result._tag, 'Pass')

    const mismatchedRunId = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...cleanEnv, GITHUB_RUN_ID: '99999999999', PULLD_GITHUB_RUNS_SNAPSHOT_PATH: selfHealthyPath },
    })
    assert.notEqual(mismatchedRunId.exitCode, 0)
    assert.equal(mismatchedRunId.report.results[0].result._tag, 'Warn')

    const stalled = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...cleanEnv, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: selfStalledPath },
    })
    assert.notEqual(stalled.exitCode, 0)
    assert.equal(stalled.report.results[0].result._tag, 'Warn')

    const stacked = await runExternalChecks([ci], {
      required: ['repository.ci'],
    }, {
      rootDir: root,
      now: new Date('2026-12-12T04:01:00.000Z'),
      env: { ...cleanEnv, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: selfStackedPath },
    })
    assert.notEqual(stacked.exitCode, 0)
    assert.equal(stacked.report.results[0].result._tag, 'Warn')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
