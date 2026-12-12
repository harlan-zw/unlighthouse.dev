import type { FileHandle } from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { isAbsolute } from 'node:path'

const REPOSITORY = 'harlan-zw/unlighthouse.dev'
const BRANCH = 'main'
const MAX_SNAPSHOT_BYTES = 64 * 1024
const MAX_SNAPSHOT_ENTRIES = 20
const MAX_LATEST_BY_WORKFLOW_ENTRIES = 100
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

export interface SnapshotWorkflowVerdictRun extends SnapshotWorkflowRun {
  headBranch: string | null
  event: string
}

export interface SnapshotWorkflowVerdict {
  workflowId: number
  name: string
  path: string
  latest: SnapshotWorkflowVerdictRun | null
  latestNonSkipped: SnapshotWorkflowVerdictRun | null
}

export type SnapshotLatestByWorkflow
  = | { _tag: 'Missing' }
    | { _tag: 'Available', truncated: boolean, entries: SnapshotWorkflowVerdict[] }
    | { _tag: 'Unavailable', reason: string }

export type PulldGitHubSnapshot
  = | { _tag: 'Missing' }
    | {
      _tag: 'Available'
      runs: SnapshotWorkflowRun[]
      truncated: boolean
      observedAt: string
      branchHeadSha: string | null
      latestByWorkflow: SnapshotLatestByWorkflow
    }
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

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function isBoundedNonEmptyString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength
}

function isValidConclusion(value: unknown): value is string | null {
  return value === null || isBoundedNonEmptyString(value, 200)
}

function parseBaseRun(entry: Record<string, unknown>): SnapshotWorkflowRun | null {
  if (
    !isPositiveSafeInteger(entry.id)
    || !isBoundedNonEmptyString(entry.name, 500)
    || typeof entry.head_sha !== 'string'
    || !COMMIT_SHA_RE.test(entry.head_sha)
    || typeof entry.status !== 'string'
    || !VALID_STATUSES.has(entry.status)
    || !isValidConclusion(entry.conclusion)
    || !isValidDate(entry.created_at)
    || !isValidDate(entry.updated_at)
    || entry.html_url !== `https://github.com/${REPOSITORY}/actions/runs/${entry.id}`
  ) {
    return null
  }

  return {
    databaseId: entry.id,
    workflowName: entry.name,
    headSha: entry.head_sha,
    status: entry.status,
    conclusion: entry.conclusion,
    createdAt: entry.created_at,
    updatedAt: entry.updated_at,
    url: entry.html_url,
  }
}

function parseVerdictRun(value: unknown): SnapshotWorkflowVerdictRun | null {
  if (!isRecord(value))
    return null
  if (
    !(value.head_branch === null || isBoundedNonEmptyString(value.head_branch, 255))
    || !isBoundedNonEmptyString(value.event, 100)
  ) {
    return null
  }

  const base = parseBaseRun(value)
  if (!base)
    return null

  return {
    ...base,
    headBranch: value.head_branch,
    event: value.event,
  }
}

function parseLatestByWorkflow(value: unknown): SnapshotLatestByWorkflow | null {
  if (value === undefined)
    return { _tag: 'Missing' }
  if (!isRecord(value))
    return null

  if (value._tag === 'Unavailable') {
    if (!isBoundedNonEmptyString(value.reason, 1000))
      return null
    return { _tag: 'Unavailable', reason: 'The controller could not read per-workflow verdicts.' }
  }

  if (
    value._tag !== 'Available'
    || typeof value.truncated !== 'boolean'
    || !Array.isArray(value.entries)
    || value.entries.length > MAX_LATEST_BY_WORKFLOW_ENTRIES
  ) {
    return null
  }

  const seenWorkflowIds = new Set<number>()
  const entries: SnapshotWorkflowVerdict[] = []
  for (const entry of value.entries) {
    if (
      !isRecord(entry)
      || !isPositiveSafeInteger(entry.workflowId)
      || seenWorkflowIds.has(entry.workflowId)
      || !isBoundedNonEmptyString(entry.name, 500)
      || !isBoundedNonEmptyString(entry.path, 500)
    ) {
      return null
    }
    seenWorkflowIds.add(entry.workflowId)

    const latest = entry.latest === null
      ? null
      : parseVerdictRun(entry.latest)
    if (entry.latest !== null && !latest)
      return null

    const latestNonSkipped = entry.latestNonSkipped === null
      ? null
      : parseVerdictRun(entry.latestNonSkipped)
    if (entry.latestNonSkipped !== null && !latestNonSkipped)
      return null

    if (latest === null && latestNonSkipped !== null)
      return null
    if (latest && latestNonSkipped) {
      if (Date.parse(latestNonSkipped.createdAt) > Date.parse(latest.createdAt))
        return null
      if (
        latest.databaseId === latestNonSkipped.databaseId
        && (
          latest.status !== latestNonSkipped.status
          || latest.conclusion !== latestNonSkipped.conclusion
          || latest.headSha !== latestNonSkipped.headSha
          || latest.createdAt !== latestNonSkipped.createdAt
          || latest.updatedAt !== latestNonSkipped.updatedAt
          || latest.headBranch !== latestNonSkipped.headBranch
          || latest.event !== latestNonSkipped.event
        )
      ) {
        return null
      }
    }

    entries.push({
      workflowId: entry.workflowId,
      name: entry.name,
      path: entry.path,
      latest,
      latestNonSkipped,
    })
  }

  return {
    _tag: 'Available',
    truncated: value.truncated,
    entries,
  }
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
 * Read and validate the Pulld controller's workflow runs and optional
 * per-workflow verdict snapshot. Extra top-level keys on `schemaVersion: 1`
 * are ignored while enforcing the 64 KiB cap and strict section checks.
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

    const latestByWorkflow = parseLatestByWorkflow(body.latestByWorkflow)
    if (!latestByWorkflow)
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
      if (!isRecord(entry) || entry.head_branch !== BRANCH)
        return invalid()
      const parsed = parseBaseRun(entry)
      if (!parsed)
        return invalid()
      runs.push(parsed)
    }

    if (runs.some((run, index) => index > 0 && Date.parse(run.createdAt) > Date.parse(runs[index - 1]!.createdAt)))
      return invalid()

    return {
      _tag: 'Available',
      runs,
      truncated: section.truncated,
      observedAt: body.observedAt,
      branchHeadSha: readBranchHeadSha(body),
      latestByWorkflow,
    }
  }
  finally {
    await file.close()
  }
}
