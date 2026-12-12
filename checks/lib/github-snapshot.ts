import type { FileHandle } from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { isAbsolute } from 'node:path'

const REPOSITORY = 'harlan-zw/unlighthouse.dev'
const BRANCH = 'main'
const MAX_SNAPSHOT_BYTES = 64 * 1024
const MAX_SNAPSHOT_ENTRIES = 20
const MAX_AGE_MS = 15 * 60_000
const MAX_FUTURE_SKEW_MS = 60_000
const VALID_STATUSES = new Set([
  'queued',
  'in_progress',
  'completed',
  'waiting',
  'requested',
  'pending',
])

export interface SnapshotWorkflowRun {
  databaseId: number
  workflowName: string
  headSha: string
  status: string
  conclusion: string | null
  createdAt: string
  updatedAt: string
  url: string
}

export type PulldGitHubSnapshot
  = | { _tag: 'Missing' }
    | { _tag: 'Available', runs: SnapshotWorkflowRun[], truncated: boolean, observedAt: string, branchHeadSha: string | null }
    | { _tag: 'Unavailable', reason: string }

const COMMIT_SHA_RE = /^[a-f\d]{40}$/i

function invalid(): PulldGitHubSnapshot {
  return { _tag: 'Unavailable', reason: 'The controller GitHub snapshot is invalid, stale, or for another repository.' }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function readCommitSha(value: unknown): string | null {
  return typeof value === 'string' && COMMIT_SHA_RE.test(value)
    ? value.toLowerCase()
    : null
}

function readBranchHeadSha(body: Record<string, unknown>): string | null {
  const direct = readCommitSha(body.headSha) ?? readCommitSha(body.branchHeadSha)
  if (direct)
    return direct
  if (isRecord(body.branchRef) && (body.branchRef._tag === undefined || body.branchRef._tag === 'Available'))
    return readCommitSha(body.branchRef.sha) ?? readCommitSha(body.branchRef.headSha)
  return null
}

async function readBoundedFile(file: FileHandle, maxBytes: number): Promise<Buffer | null> {
  const chunks: Buffer[] = []
  let total = 0
  const chunk = Buffer.allocUnsafe(8192)
  while (true) {
    const { bytesRead } = await file.read(chunk, 0, Math.min(chunk.length, maxBytes - total + 1), null)
    if (bytesRead === 0)
      break
    total += bytesRead
    if (total > maxBytes)
      return null
    chunks.push(Buffer.from(chunk.subarray(0, bytesRead)))
  }
  return Buffer.concat(chunks, total)
}

/**
 * Read and validate the Pulld controller's main-branch workflow runs snapshot.
 * Extra top-level keys on `schemaVersion: 1` are ignored while enforcing the
 * 64 KiB cap and strict `workflowRuns` checks.
 */
export async function readPulldGitHubSnapshot(
  env: Readonly<Record<string, string | undefined>>,
  now: Date,
): Promise<PulldGitHubSnapshot> {
  const configuredPath = env.PULLD_GITHUB_RUNS_SNAPSHOT_PATH
  if (configuredPath === undefined)
    return { _tag: 'Missing' }

  const rawPath = typeof configuredPath === 'string'
    ? configuredPath.trim()
    : ''
  if (!rawPath || !isAbsolute(rawPath))
    return invalid()

  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
  const file = await open(rawPath, flags).catch(() => {
    // Missing, symlinked, or unreadable snapshot paths fail closed without falling back to gh.
    return undefined
  })
  if (!file)
    return invalid()

  try {
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > MAX_SNAPSHOT_BYTES)
      return invalid()

    const buffer = await readBoundedFile(file, MAX_SNAPSHOT_BYTES)
    if (!buffer)
      return invalid()

    let body: unknown
    try {
      body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer))
    }
    catch {
      return invalid()
    }

    if (
      !isRecord(body)
      || body.schemaVersion !== 1
      || body.repository !== REPOSITORY
      || body.branch !== BRANCH
      || !isValidDate(body.observedAt)
      || !isRecord(body.workflowRuns)
    ) {
      return invalid()
    }

    const ageMs = now.getTime() - Date.parse(body.observedAt)
    if (ageMs > MAX_AGE_MS || ageMs < -MAX_FUTURE_SKEW_MS)
      return invalid()

    const section = body.workflowRuns
    if (section._tag === 'Unavailable')
      return { _tag: 'Unavailable', reason: 'The controller could not read GitHub workflow runs.' }

    if (
      section._tag !== 'Available'
      || !Array.isArray(section.entries)
      || section.entries.length > MAX_SNAPSHOT_ENTRIES
      || typeof section.truncated !== 'boolean'
    ) {
      return invalid()
    }

    const runs: SnapshotWorkflowRun[] = []
    for (const entry of section.entries) {
      if (
        !isRecord(entry)
        || typeof entry.id !== 'number'
        || !Number.isSafeInteger(entry.id)
        || entry.id <= 0
        || typeof entry.name !== 'string'
        || !entry.name
        || entry.name.length > 500
        || entry.head_branch !== BRANCH
        || typeof entry.head_sha !== 'string'
        || !/^[a-f\d]{40}$/i.test(entry.head_sha)
        || typeof entry.status !== 'string'
        || !VALID_STATUSES.has(entry.status)
        || !(entry.conclusion === null || (typeof entry.conclusion === 'string' && entry.conclusion.length <= 200))
        || !isValidDate(entry.created_at)
        || !isValidDate(entry.updated_at)
        || entry.html_url !== `https://github.com/${REPOSITORY}/actions/runs/${entry.id}`
      ) {
        return invalid()
      }

      runs.push({
        databaseId: entry.id,
        workflowName: entry.name,
        headSha: entry.head_sha,
        status: entry.status,
        conclusion: entry.conclusion,
        createdAt: entry.created_at,
        updatedAt: entry.updated_at,
        url: entry.html_url,
      })
    }

    if (runs.some((run, index) => index > 0 && Date.parse(run.createdAt) > Date.parse(runs[index - 1]!.createdAt)))
      return invalid()

    return {
      _tag: 'Available',
      runs,
      truncated: section.truncated,
      observedAt: body.observedAt,
      branchHeadSha: readBranchHeadSha(body),
    }
  }
  finally {
    await file.close()
  }
}
