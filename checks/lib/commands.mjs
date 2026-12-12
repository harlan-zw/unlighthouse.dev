import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { readBoundedResponseText, runCheckCommand } from '@harlan-zw/nuxt-checkin/external'

const CLOUDFLARE_ACCOUNT_ID = '5904138d55ca25d5670dca6adf99894e'
const CLOUDFLARE_D1_DATABASE_ID = '5274d98a-9e23-4a78-b9af-46444ec20b2a'
const CLOUDFLARE_WORKER_NAME = 'unlighthouse-dev'
const D1_TOKEN_ENV_KEYS = ['CLOUDFLARE_D1_API_TOKEN', 'CLOUDFLARE_API_TOKEN', 'CF_API_TOKEN']
const READ_TOKEN_ENV_KEYS = ['CLOUDFLARE_API_TOKEN', 'CF_API_TOKEN']

const activeD1Tokens = new WeakMap()

export function createUnavailableError(reason) {
  return Object.assign(new Error(reason), { _tag: 'Unavailable' })
}

export function isUnavailableError(error) {
  return error instanceof Error && error._tag === 'Unavailable'
}

export function isStagedPulldCheckout(context) {
  return context.env.PULLD_GITHUB_RUNS_SNAPSHOT_PATH !== undefined && !existsSync(join(context.rootDir, '.git'))
}

export function extractCommitShaFromTag(tag) {
  if (typeof tag !== 'string')
    return null
  const match = tag.trim().match(/^(?:public-egress-v1-)?([a-f\d]{40})$/i)
  return match
    ? match[1].toLowerCase()
    : null
}

function hasExplicitEnvKeys(env, keys) {
  return keys.some(key => env[key] !== undefined)
}

function uniqueTokens(values) {
  return values
    .map(value => typeof value === 'string'
      ? value.trim()
      : '')
    .filter((value, index, all) => value.length > 0 && all.indexOf(value) === index)
}

function resolveCloudflareAccountId(env) {
  const configured = typeof env.CLOUDFLARE_ACCOUNT_ID === 'string'
    ? env.CLOUDFLARE_ACCOUNT_ID.trim()
    : ''
  return configured || CLOUDFLARE_ACCOUNT_ID
}

function parseD1Response(status, text) {
  let body
  try {
    body = JSON.parse(text)
  }
  catch {
    return { _tag: 'Err', reason: `Cloudflare D1 query returned invalid JSON (HTTP ${status}).` }
  }
  if (status < 200 || status >= 300 || body?.success !== true || body?.errors?.length) {
    if (status === 401 || status === 403)
      return { _tag: 'Err', reason: `Cloudflare D1 query failed with HTTP ${status} (requires D1 Read permission).` }
    return { _tag: 'Err', reason: `Cloudflare D1 query failed with HTTP ${status}.` }
  }
  const statement = Array.isArray(body.result)
    ? body.result[0]
    : null
  if (!statement?.success || !Array.isArray(statement.results))
    return { _tag: 'Err', reason: 'D1 query did not succeed.' }
  return { _tag: 'Ok', rows: statement.results }
}

export async function command(context, executable, args) {
  const result = await runCheckCommand(context, executable, args, { maxBytes: 20 * 1024 * 1024 })
  if (result._tag === 'Err')
    throw new Error(result.reason)
  return result.stdout.trim()
}

export async function commandJson(context, executable, args) {
  return JSON.parse(await command(context, executable, args))
}

export function wrangler(context, args) {
  return commandJson(context, join(context.rootDir, 'node_modules/.bin/wrangler'), [
    ...args,
    '--config',
    join(context.rootDir, 'wrangler.local.toml'),
  ])
}

export async function d1Query(context, sql) {
  if (!hasExplicitEnvKeys(context.env, D1_TOKEN_ENV_KEYS)) {
    const output = await wrangler(context, [
      'd1',
      'execute',
      'DB',
      '--remote',
      '--json',
      '--command',
      sql,
    ])
    const statement = output[0]
    if (!statement?.success)
      throw new Error('D1 query did not succeed.')
    return statement.results ?? []
  }

  const tokens = uniqueTokens(D1_TOKEN_ENV_KEYS.map(key => context.env[key]))
  if (tokens.length === 0)
    throw createUnavailableError('Cloudflare D1 credential is unavailable.')

  const cachedToken = activeD1Tokens.get(context)
  const candidates = cachedToken
    ? [cachedToken]
    : tokens
  const accountId = resolveCloudflareAccountId(context.env)
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${CLOUDFLARE_D1_DATABASE_ID}/query`

  let lastReason = 'Cloudflare D1 query did not succeed.'
  for (const token of candidates) {
    let response
    let text
    try {
      response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        signal: context.signal,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sql }),
      })
      text = await readBoundedResponseText(response, 4 * 1024 * 1024)
    }
    catch {
      throw createUnavailableError('Cloudflare D1 request failed.')
    }
    const parsed = parseD1Response(response.status, text)
    if (parsed._tag === 'Ok') {
      activeD1Tokens.set(context, token)
      return parsed.rows
    }
    lastReason = parsed.reason
    if (response.status !== 401 && response.status !== 403)
      break
  }
  throw createUnavailableError(lastReason)
}

export async function revListBefore(context, date, ref) {
  if (!date)
    return null
  try {
    // Refresh the remote-tracking ref so a lagging checkout cannot report an older sha.
    // A missing or unreachable remote is ignorable here: the stale local ref stays the fallback.
    const slash = ref.indexOf('/')
    if (slash > 0) {
      const remote = ref.slice(0, slash)
      const branch = ref.slice(slash + 1)
      await command(context, 'git', ['fetch', '--quiet', remote, branch]).catch(() => {
        // Missing or unreachable remote is ignorable: the stale local ref stays the fallback.
      })
    }
    return await command(context, 'git', [
      'rev-list',
      '-1',
      `--before=${date}`,
      ref,
    ]) || null
  }
  catch {
    return null
  }
}

async function fetchWorkerVersionTag(context, accountId, token, versionId) {
  if (!versionId || !token)
    return null
  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/workers/scripts/${CLOUDFLARE_WORKER_NAME}/versions/${encodeURIComponent(versionId)}`
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      signal: context.signal,
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      await response.body?.cancel()
      return null
    }
    const body = JSON.parse(await readBoundedResponseText(response, 1024 * 1024))
    return body?.success === true
      ? body.result?.annotations?.['workers/tag'] ?? null
      : null
  }
  catch {
    return null
  }
}

async function listDeployments(context) {
  if (!hasExplicitEnvKeys(context.env, READ_TOKEN_ENV_KEYS))
    return { deployments: await wrangler(context, ['deployments', 'list', '--json']), token: null, accountId: null }

  const token = uniqueTokens(READ_TOKEN_ENV_KEYS.map(key => context.env[key]))[0]
  if (!token)
    throw createUnavailableError('Cloudflare read credential is unavailable.')

  const accountId = resolveCloudflareAccountId(context.env)
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/workers/scripts/${CLOUDFLARE_WORKER_NAME}/deployments`
  let response
  let text
  try {
    response = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      signal: context.signal,
      headers: { Authorization: `Bearer ${token}` },
    })
    text = await readBoundedResponseText(response, 2 * 1024 * 1024)
  }
  catch {
    throw createUnavailableError('Cloudflare deployments request failed.')
  }
  let body
  try {
    body = JSON.parse(text)
  }
  catch {
    throw createUnavailableError(`Cloudflare deployments query returned invalid JSON (HTTP ${response.status}).`)
  }
  if (!response.ok || body?.success !== true || !Array.isArray(body?.result?.deployments))
    throw createUnavailableError(`Cloudflare deployments query failed with HTTP ${response.status}.`)
  return { deployments: body.result.deployments, token, accountId }
}

export function deployment(context) {
  return context.collect(deployment, 'deployment', async () => {
    const { deployments, token, accountId } = await listDeployments(context)
    const latest = [...deployments].sort((a, b) => String(b.created_on).localeCompare(String(a.created_on)))[0]
    if (!latest)
      throw createUnavailableError('Worker deployment is missing.')
    const versionId = latest.versions?.find(version => version.percentage === 100)?.version_id ?? null
    const approxDeployedSha = isStagedPulldCheckout(context)
      ? extractCommitShaFromTag(latest.annotations?.['workers/tag'])
      ?? extractCommitShaFromTag(await fetchWorkerVersionTag(context, accountId, token, versionId))
      : await revListBefore(context, latest.created_on, 'origin/main')
    return {
      value: {
        id: latest.id,
        createdOn: latest.created_on,
        versionId,
        message: latest.annotations?.['workers/message'] ?? null,
        approxDeployedSha,
      },
    }
  })
}
