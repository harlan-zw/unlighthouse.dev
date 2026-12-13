import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { it } from 'node:test'
import { runExternalChecks } from '@harlan-zw/nuxt-checkin/external'
import d1 from '../checks/external/d1.mjs'
import deployment from '../checks/external/deployment.mjs'
import gitCheck from '../checks/external/git.mjs'

const HEAD_SHA = '557fe39131c18df7fa6a74a359c1c210bffc7128'
const BRANCH_HEAD_SHA = '99887766554433221100ffeeddccbbaa99887766'
const DEPLOYED_SHA = '20c11c267d63aa11bb22cc33dd44ee55ff667788'
const NOW = new Date('2026-12-12T05:05:00.000Z')

function makeSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    repository: 'harlan-zw/unlighthouse.dev',
    branch: 'main',
    observedAt: '2026-12-12T05:04:00.000Z',
    workflowRuns: {
      _tag: 'Available',
      truncated: false,
      entries: [
        {
          id: 48932792656,
          name: 'Deploy to Cloudflare',
          head_branch: 'main',
          head_sha: HEAD_SHA,
          status: 'completed',
          conclusion: 'success',
          created_at: '2026-12-12T05:01:00.000Z',
          updated_at: '2026-12-12T05:03:00.000Z',
          html_url: 'https://github.com/harlan-zw/unlighthouse.dev/actions/runs/48932792656',
        },
      ],
    },
    ...overrides,
  }
}

function makeFakeForbiddenBinary(root: string, name: string) {
  writeFileSync(join(root, name), `#!/usr/bin/env node\nconsole.error("${name} must not be called")\nprocess.exit(1)\n`)
  chmodSync(join(root, name), 0o755)
}

function makeFakeWrangler(root: string, script: string) {
  const binDir = join(root, 'node_modules/.bin')
  mkdirSync(binDir, { recursive: true })
  const wrangler = join(binDir, 'wrangler')
  writeFileSync(wrangler, script)
  chmodSync(wrangler, 0o755)
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function d1ResponseForSql(sql: string) {
  if (sql.includes('sqlite_master')) {
    return [
      {
        results: [
          { name: 'feedback' },
          { name: 'tool_lookups' },
          { name: 'users' },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('FROM feedback WHERE created_at')) {
    return [
      { results: [], success: true },
    ]
  }
  if (sql.includes('resolved_at IS NULL')) {
    return [
      { results: [], success: true },
    ]
  }
  if (sql.includes('FROM feedback') && sql.includes('MAX(created_at)')) {
    return [
      {
        results: [
          {
            total: 10,
            total_24h: 0,
            up_24h: 0,
            down_24h: 0,
            comments_24h: 0,
            up_7d: 2,
            down_7d: 0,
            last_at: 1796900000,
          },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('GROUP BY path')) {
    return [
      { results: [], success: true },
    ]
  }
  if (sql.includes('FROM tool_lookups') && sql.includes('AVG(duration_ms)')) {
    return [
      {
        results: [
          {
            lookups: 40,
            statused: 40,
            errors: 1,
            avg_ms: 1200,
            max_ms: 4200,
            slow: 0,
          },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('FROM tool_lookups') && sql.includes('created_at <')) {
    return [
      {
        results: [
          { lookups: 200, statused: 200, errors: 4 },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('GROUP BY tool ORDER BY lookups')) {
    return [
      {
        results: [
          {
            tool: 'pagespeed-insights',
            lookups: 40,
            statused: 40,
            errors: 1,
          },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('error_code')) {
    return [
      { results: [], success: true },
    ]
  }
  if (sql.includes('GROUP BY tool, query')) {
    return [
      { results: [], success: true },
    ]
  }
  if (sql.includes('COUNT(DISTINCT session_id)')) {
    return [
      {
        results: [
          { sessions: 12 },
        ],
        success: true,
      },
    ]
  }
  if (sql.includes('FROM users')) {
    return [
      {
        results: [
          { total: 50, new_24h: 2 },
        ],
        success: true,
      },
    ]
  }
  throw new Error(`Unexpected D1 SQL: ${sql}`)
}

it('reads repository.git from the controller snapshot branch ref when .git is absent in a staged checkout', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-git-stage-'))
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot({ headSha: BRANCH_HEAD_SHA })))
  makeFakeForbiddenBinary(root, 'git')
  const since = new Date('2026-12-11T05:05:00.000Z')
  try {
    const { report, exitCode } = await runExternalChecks([gitCheck], {
      required: ['repository.git'],
    }, {
      rootDir: root,
      now: NOW,
      since,
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.equal(exitCode, 0)
    const result = report.results[0].result
    assert.equal(result._tag, 'Pass')
    assert.deepEqual(result.evidence, {
      since: since.toISOString(),
      until: NOW.toISOString(),
      branch: 'main',
      head: BRANCH_HEAD_SHA,
      dirtyFiles: [],
      commitsSinceLastRun: [],
      source: 'pulld-snapshot',
    })
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('marks repository.git coverage incomplete when the staged snapshot omits the main branch ref', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-git-stage-incomplete-'))
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot()))
  makeFakeForbiddenBinary(root, 'git')
  const since = new Date('2026-12-11T05:05:00.000Z')
  try {
    const { report, exitCode } = await runExternalChecks([gitCheck], {
      required: ['repository.git'],
    }, {
      rootDir: root,
      now: NOW,
      since,
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
    })
    assert.equal(exitCode, 2)
    const result = report.results[0].result
    assert.equal(result._tag, 'Warn')
    assert.equal((result as { coverage?: string }).coverage, 'incomplete')
    assert.deepEqual(result.evidence, {
      since: since.toISOString(),
      until: NOW.toISOString(),
      branch: 'main',
      head: null,
      latestWorkflowRunHeadSha: HEAD_SHA,
      dirtyFiles: [],
      commitsSinceLastRun: [],
      source: 'pulld-snapshot',
    })
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('fails closed on repository.git when a staged Pulld snapshot is invalid or unavailable', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-git-stage-'))
  makeFakeForbiddenBinary(root, 'git')
  try {
    for (const snapshotPath of [
      join(root, 'missing.json'),
      '',
    ]) {
      const { report, exitCode } = await runExternalChecks([gitCheck], {
        required: ['repository.git'],
      }, {
        rootDir: root,
        now: NOW,
        env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath },
      })
      assert.equal(exitCode, 2)
      assert.equal(report.results[0].result._tag, 'Unavailable')
    }
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('preserves full git history collection when .git exists', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-git-local-'))
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root })
  execFileSync('git', ['config', 'user.name', 'test'], { cwd: root })
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root })
  execFileSync('git', [
    'commit',
    '--allow-empty',
    '-m',
    'chore: recent change',
  ], {
    cwd: root,
    env: { ...process.env, GIT_AUTHOR_DATE: '2026-12-12T04:00:00Z', GIT_COMMITTER_DATE: '2026-12-12T04:00:00Z' },
  })
  const expectedHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  try {
    const { report, exitCode } = await runExternalChecks([gitCheck], {
      required: ['repository.git'],
    }, {
      rootDir: root,
      now: NOW,
      since: new Date('2026-12-12T00:00:00.000Z'),
      env: { ...process.env },
    })
    assert.equal(exitCode, 0)
    const result = report.results[0].result
    assert.equal(result._tag, 'Pass')
    const evidence = result.evidence as {
      branch: string
      head: string
      commitsSinceLastRun: Array<{ sha: string, subject: string }>
    }
    assert.equal(evidence.branch, 'main')
    assert.equal(evidence.head, expectedHead)
    assert.equal(evidence.commitsSinceLastRun.length, 1)
    assert.equal(evidence.commitsSinceLastRun[0].subject, 'chore: recent change')
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('resolves site.deployment via Cloudflare REST API and version tag when .git is absent in Pulld', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-deploy-stage-'))
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot()))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')
  makeFakeForbiddenBinary(root, 'git')

  const calls: Array<{ url: string, auth: string | null }> = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url
    const auth = new Headers(init?.headers).get('authorization')
    calls.push({ url, auth })
    if (url.endsWith('/workers/scripts/unlighthouse-dev/deployments')) {
      return jsonResponse({
        success: true,
        result: {
          deployments: [
            {
              id: 'dep-1',
              created_on: '2026-12-12T05:03:28Z',
              versions: [
                { version_id: 'ver-123', percentage: 100 },
              ],
              annotations: { 'workers/message': 'deploy' },
            },
          ],
        },
      })
    }
    if (url.endsWith('/workers/scripts/unlighthouse-dev/versions/ver-123')) {
      return jsonResponse({
        success: true,
        result: {
          id: 'ver-123',
          annotations: { 'workers/tag': `public-egress-v1-${DEPLOYED_SHA}` },
        },
      })
    }
    throw new Error(`Unexpected fetch: ${url}`)
  }) as typeof fetch

  try {
    const { report, exitCode } = await runExternalChecks([deployment], {
      required: ['site.deployment'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath,
        CLOUDFLARE_API_TOKEN: 'cf-read-token',
        CLOUDFLARE_ACCOUNT_ID: 'acct-123',
      },
    })
    assert.equal(exitCode, 0)
    const result = report.results[0].result
    assert.equal(result._tag, 'Pass')
    assert.deepEqual(result.evidence, {
      latest: {
        id: 'dep-1',
        createdOn: '2026-12-12T05:03:28Z',
        versionId: 'ver-123',
        message: 'deploy',
        approxDeployedSha: DEPLOYED_SHA,
      },
    })
    assert.equal(calls.length, 2)
    assert.equal(calls[0].auth, 'Bearer cf-read-token')
  }
  finally {
    globalThis.fetch = originalFetch
    rmSync(root, { recursive: true, force: true })
  }
})

it('queries D1 via Cloudflare REST API with CLOUDFLARE_D1_API_TOKEN fallback and caches the working token', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-d1-api-'))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  const authCalls: string[] = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url
    assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/acct-123/d1/database/5274d98a-9e23-4a78-b9af-46444ec20b2a/query')
    assert.equal(init?.redirect, 'error')
    const auth = new Headers(init?.headers).get('authorization') ?? ''
    authCalls.push(auth)
    if (auth === 'Bearer d1-403-token') {
      return jsonResponse({
        success: false,
        errors: [
          { code: 10000, message: 'Authentication error' },
        ],
      }, 403)
    }
    const payload = JSON.parse(String(init?.body)) as { sql: string }
    return jsonResponse({
      success: true,
      result: d1ResponseForSql(payload.sql),
    })
  }) as typeof fetch

  try {
    const { report, exitCode } = await runExternalChecks([d1], {
      required: ['site.activity'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        CLOUDFLARE_D1_API_TOKEN: 'd1-403-token',
        CLOUDFLARE_API_TOKEN: 'd1-working-token',
        CLOUDFLARE_ACCOUNT_ID: 'acct-123',
      },
    })
    assert.equal(exitCode, 0)
    const result = report.results[0].result
    assert.equal(result._tag, 'Pass')
    const evidence = result.evidence as { sessions24h: { sessions: number }, users: { total: number } }
    assert.equal(evidence.sessions24h.sessions, 12)
    assert.equal(evidence.users.total, 50)
    // First query probes d1-403-token then falls back to d1-working-token; remaining 11 queries reuse cached token.
    assert.equal(authCalls.filter(auth => auth === 'Bearer d1-403-token').length, 1)
    assert.equal(authCalls.filter(auth => auth === 'Bearer d1-working-token').length, 12)
  }
  finally {
    globalThis.fetch = originalFetch
    rmSync(root, { recursive: true, force: true })
  }
})

it('reports distinct recorded queries for each tool error fingerprint', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const file of [
    '0001_initial.sql',
    '0002_add_session_id.sql',
    '0003_tool_outcomes.sql',
    '0005_feedback_resolved_at.sql',
  ])
    db.exec(readFileSync(new URL(`../server/database/migrations/${file}`, import.meta.url), 'utf8'))

  db.exec(`INSERT INTO tool_lookups (tool, query, status, error_code, created_at) VALUES
    ('pagespeed-insights', 'repeat.example', 'error', '502', unixepoch('2026-12-11 05:05:00')),
    ('pagespeed-insights', 'repeat.example', 'error', '502', unixepoch('2026-12-11 05:05:01')),
    ('pagespeed-insights', 'other.example', 'error', '502', unixepoch('2026-12-11 05:05:02')),
    ('pagespeed-insights', '', 'error', '502', unixepoch('2026-12-11 05:05:03')),
    ('pagespeed-insights', 'old.example', 'error', '502', unixepoch('2026-12-05 05:04:59')),
    ('pagespeed-insights', 'good.example', 'success', '502', unixepoch('2026-12-11 05:05:04')),
    ('pagespeed-insights', 'repeat.example', 'error', '422', unixepoch('2026-12-11 05:05:05')),
    ('inp', 'repeat.example', 'error', '502', unixepoch('2026-12-11 05:05:06')),
    ('inp', 'repeat.example', 'error', '502', unixepoch('2026-12-11 05:05:07'))`)

  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    const { sql } = JSON.parse(String(init?.body))
    return jsonResponse({
      success: true,
      result: [
        {
          success: true,
          results: db.prepare(sql).all(),
        },
      ],
    })
  })

  const { report } = await runExternalChecks([d1], {
    required: ['site.activity'],
  }, {
    rootDir: join(import.meta.dirname, '..'),
    now: NOW,
    since: new Date('2026-12-11T05:05:00.000Z'),
    env: { CLOUDFLARE_D1_API_TOKEN: '***' },
  })
  const result = report.results[0].result
  assert.equal(result._tag, 'Pass')
  const { toolErrorFingerprints } = result.evidence as {
    toolErrorFingerprints: Array<{ tool: string, error_code: string, count: number, error_queries: number }>
  }
  assert.deepEqual(toolErrorFingerprints.map(row => [
    row.tool,
    row.error_code,
    row.count,
    row.error_queries,
  ]), [
    ['pagespeed-insights', '502', 4, 2],
    ['inp', '502', 2, 1],
    ['pagespeed-insights', '422', 1, 1],
  ])
})

it('reports an explicit Unavailable reason on D1 HTTP 403 without leaking tokens or invoking wrangler', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-d1-403-'))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () => jsonResponse({
    success: false,
    errors: [
      { code: 10000, message: 'Authentication error' },
    ],
  }, 403)) as typeof fetch

  try {
    const { report, exitCode } = await runExternalChecks([d1], {
      required: ['site.activity'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        CLOUDFLARE_D1_API_TOKEN: 'secret-d1-token',
        CLOUDFLARE_API_TOKEN: 'secret-read-token',
      },
    })
    assert.equal(exitCode, 2)
    const result = report.results[0].result
    assert.equal(result._tag, 'Unavailable')
    assert.match(result.reason, /403/)
    assert.doesNotMatch(result.reason, /secret-d1-token|secret-read-token/)
  }
  finally {
    globalThis.fetch = originalFetch
    rmSync(root, { recursive: true, force: true })
  }
})

it('treats set-but-empty Cloudflare D1 tokens as Unavailable without invoking wrangler', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-d1-empty-'))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  try {
    const { report, exitCode } = await runExternalChecks([d1], {
      required: ['site.activity'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        CLOUDFLARE_D1_API_TOKEN: '',
        CLOUDFLARE_API_TOKEN: '',
        CF_API_TOKEN: '',
      },
    })
    assert.equal(exitCode, 2)
    assert.equal(report.results[0].result._tag, 'Unavailable')
    assert.match(report.results[0].result.reason, /credential is unavailable/i)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('does not retry fallback D1 tokens after a non-auth server error', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-d1-500-'))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  let calls = 0
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () => {
    calls++
    return jsonResponse({
      success: false,
      errors: [
        { code: 500, message: 'Internal error' },
      ],
    }, 500)
  }) as typeof fetch

  try {
    const { report, exitCode } = await runExternalChecks([d1], {
      required: ['site.activity'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        CLOUDFLARE_D1_API_TOKEN: 'd1-token',
        CLOUDFLARE_API_TOKEN: 'read-token',
      },
    })
    assert.equal(exitCode, 2)
    assert.equal(calls, 1)
    assert.equal(report.results[0].result._tag, 'Unavailable')
    assert.match(report.results[0].result.reason, /500/)
  }
  finally {
    globalThis.fetch = originalFetch
    rmSync(root, { recursive: true, force: true })
  }
})

it('preserves wrangler d1 execute fallback when no Cloudflare token env vars are set', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-d1-wrangler-'))
  makeFakeWrangler(root, `#!/usr/bin/env node
const commandIndex = process.argv.indexOf('--command')
const sql = commandIndex === -1 ? '' : process.argv[commandIndex + 1]
if (sql.includes('sqlite_master'))
  console.log(JSON.stringify([{ results: [{ name: 'feedback' }, { name: 'tool_lookups' }, { name: 'users' }], success: true }]))
else if (sql.includes('FROM feedback') && sql.includes('MAX(created_at)'))
  console.log(JSON.stringify([{ results: [{ total: 1, total_24h: 0, up_24h: 0, down_24h: 0, comments_24h: 0, up_7d: 0, down_7d: 0, last_at: null }], success: true }]))
else if (sql.includes('AVG(duration_ms)'))
  console.log(JSON.stringify([{ results: [{ lookups: 5, statused: 5, errors: 0, avg_ms: 500, max_ms: 900, slow: 0 }], success: true }]))
else if (sql.includes('created_at <'))
  console.log(JSON.stringify([{ results: [{ lookups: 20, statused: 20, errors: 0 }], success: true }]))
else if (sql.includes('COUNT(DISTINCT session_id)'))
  console.log(JSON.stringify([{ results: [{ sessions: 3 }], success: true }]))
else if (sql.includes('FROM users'))
  console.log(JSON.stringify([{ results: [{ total: 7, new_24h: 1 }], success: true }]))
else
  console.log(JSON.stringify([{ results: [], success: true }]))
`)

  const env = { ...process.env }
  delete env.CLOUDFLARE_D1_API_TOKEN
  delete env.CLOUDFLARE_API_TOKEN
  delete env.CF_API_TOKEN

  try {
    const { report, exitCode } = await runExternalChecks([d1], {
      required: ['site.activity'],
    }, {
      rootDir: root,
      now: NOW,
      env,
    })
    assert.equal(exitCode, 0)
    assert.equal(report.results[0].result._tag, 'Pass')
    assert.equal((report.results[0].result.evidence as { users: { total: number } }).users.total, 7)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('marks staged site.deployment coverage incomplete when the active version tag cannot be read', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-deploy-stage-missing-tag-'))
  const snapshotPath = join(root, 'pulld-github-runs.json')
  writeFileSync(snapshotPath, JSON.stringify(makeSnapshot()))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  const originalFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url
    if (url.endsWith('/workers/scripts/unlighthouse-dev/deployments')) {
      return jsonResponse({
        success: true,
        result: {
          deployments: [
            {
              id: 'dep-1',
              created_on: '2026-12-12T05:03:28Z',
              versions: [
                { version_id: 'ver-123', percentage: 100 },
              ],
              annotations: { 'workers/message': 'deploy' },
            },
          ],
        },
      })
    }
    return jsonResponse({
      success: false,
      errors: [
        { code: 10000, message: 'Forbidden' },
      ],
    }, 403)
  }) as typeof fetch

  try {
    const { report, exitCode } = await runExternalChecks([deployment], {
      required: ['site.deployment'],
    }, {
      rootDir: root,
      now: NOW,
      env: {
        ...process.env,
        PULLD_GITHUB_RUNS_SNAPSHOT_PATH: snapshotPath,
        CLOUDFLARE_API_TOKEN: 'cf-read-token',
        CLOUDFLARE_ACCOUNT_ID: 'acct-123',
      },
    })
    assert.equal(exitCode, 2)
    const result = report.results[0].result
    assert.equal(result._tag, 'Warn')
    assert.equal((result as { coverage?: string }).coverage, 'incomplete')
    assert.equal((result.evidence as { latest: { approxDeployedSha: string | null } }).latest.approxDeployedSha, null)
  }
  finally {
    globalThis.fetch = originalFetch
    rmSync(root, { recursive: true, force: true })
  }
})

it('treats set-but-empty Cloudflare read token on site.deployment as Unavailable without invoking wrangler', async () => {
  const root = mkdtempSync(join(tmpdir(), 'checkin-deploy-empty-'))
  makeFakeWrangler(root, '#!/usr/bin/env node\nconsole.error("wrangler must not be called")\nprocess.exit(1)\n')

  try {
    const { report, exitCode } = await runExternalChecks([deployment], {
      required: ['site.deployment'],
    }, {
      rootDir: root,
      now: NOW,
      env: { ...process.env, CLOUDFLARE_API_TOKEN: '', CF_API_TOKEN: '' },
    })
    assert.equal(exitCode, 2)
    assert.equal(report.results[0].result._tag, 'Unavailable')
    assert.match(report.results[0].result.reason, /credential is unavailable/i)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
