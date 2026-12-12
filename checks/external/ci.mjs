import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineExternalCheck, unavailable, warn } from '@harlan-zw/nuxt-checkin/external'
import { isIgnorableCompletedRun, parseWorkflowName, summarizeWorkflowRuns } from '../../scripts/tools/checkin-observability.mjs'
import { commandJson } from '../lib/commands.mjs'
import { evaluateWorkflows } from '../lib/evidence.mjs'
import { readPulldGitHubSnapshot } from '../lib/github-snapshot.ts'

// These workflows handle conversations and maintenance, not the repository CI gate.
// Keep every other workflow required, even when its runs are missing or skipped.
const automationWorkflowFiles = new Set(['pulld.yml', 'pulld-automations.yml'])

function normalizeWorkflowPath(path) {
  return path.replace(/^(?:\.\/|\/)/, '')
}

function preferRun(existing, candidate) {
  const existingUpdated = Date.parse(existing.updatedAt)
  const candidateUpdated = Date.parse(candidate.updatedAt)
  if (candidateUpdated !== existingUpdated) {
    return candidateUpdated > existingUpdated
      ? candidate
      : existing
  }
  if (existing.status !== 'completed' && candidate.status === 'completed')
    return candidate
  return existing
}

function mergeRuns(primary, secondary) {
  const byId = new Map()
  for (const run of [
    ...primary,
    ...secondary,
  ]) {
    const existing = byId.get(run.databaseId)
    byId.set(
      run.databaseId,
      existing
        ? preferRun(existing, run)
        : run,
    )
  }
  return [
    ...byId.values(),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

function hasSubstantiveCompletedRun(runs, name) {
  const completed = runs.filter(run => run.status === 'completed')
  if (!completed.length)
    return false
  return summarizeWorkflowRuns(completed, [name])[0].state._tag !== 'missing'
}

function hasVerdictState(workflowName, runs) {
  if (!runs.length)
    return false
  return summarizeWorkflowRuns(runs, [workflowName])[0].state._tag !== 'missing'
}

function buildRunOwnership(workflows, verdictEntries) {
  const localNameCounts = new Map()
  for (const workflow of workflows)
    localNameCounts.set(workflow.name, (localNameCounts.get(workflow.name) ?? 0) + 1)

  const runOwnerById = new Map()
  const snapshotNameOwners = new Map()
  for (const entry of verdictEntries) {
    let owners = snapshotNameOwners.get(entry.name)
    if (!owners) {
      owners = new Set()
      snapshotNameOwners.set(entry.name, owners)
    }
    owners.add(entry.workflowId)

    for (const run of [entry.latest, entry.latestNonSkipped]) {
      if (!run)
        continue
      const existing = runOwnerById.get(run.databaseId)
      if (existing === undefined)
        runOwnerById.set(run.databaseId, entry.workflowId)
      else if (existing !== entry.workflowId)
        runOwnerById.set(run.databaseId, null)
    }
  }

  return {
    localNameCounts,
    runOwnerById,
    canClaimName(name, ownerId) {
      const owners = snapshotNameOwners.get(name)
      if (!owners || owners.size === 0)
        return true
      return owners.size === 1 && ownerId !== null && owners.has(ownerId)
    },
  }
}

function selectWorkflowMainRuns(workflow, mainRuns, verdict, ownership) {
  const ownerId = verdict?.workflowId ?? null
  const canMatchByName = ownership.localNameCounts.get(workflow.name) === 1
    && ownership.canClaimName(workflow.name, ownerId)

  return mainRuns
    .filter((run) => {
      if (ownership.runOwnerById.has(run.databaseId))
        return ownerId !== null && ownership.runOwnerById.get(run.databaseId) === ownerId
      return canMatchByName && run.workflowName === workflow.name
    })
    .map(run => ({ ...run, workflowName: workflow.name }))
}

function selectWorkflowEvidence(workflow, mainRuns, verdict, ownership) {
  const workflowMainRuns = selectWorkflowMainRuns(workflow, mainRuns, verdict, ownership)
  const verdictRuns = verdict
    ? [verdict.latest, verdict.latestNonSkipped]
        .filter(Boolean)
        .map(run => ({ ...run, workflowName: workflow.name }))
    : []

  if (!verdictRuns.length)
    return { runs: workflowMainRuns, coveredByVerdict: false }

  const mainVerdictRuns = verdictRuns.filter(run => run.headBranch === 'main')
  const mainState = summarizeWorkflowRuns(workflowMainRuns, [workflow.name])[0].state
  if (mainState._tag === 'success' || mainState._tag === 'failure') {
    return {
      runs: mergeRuns(workflowMainRuns, mainVerdictRuns),
      coveredByVerdict: hasVerdictState(workflow.name, mainVerdictRuns),
    }
  }

  if (mainState._tag === 'pending') {
    const workflowMainIds = new Set(workflowMainRuns.map(run => run.databaseId))
    const pendingMainVerdictRuns = mainVerdictRuns.filter(run =>
      workflowMainIds.has(run.databaseId) || !isIgnorableCompletedRun(run),
    )
    const mainMerged = mergeRuns(workflowMainRuns, pendingMainVerdictRuns)
    if (hasSubstantiveCompletedRun(mainMerged, workflow.name)) {
      return {
        runs: mainMerged,
        coveredByVerdict: hasVerdictState(workflow.name, pendingMainVerdictRuns),
      }
    }
    const mainIds = new Set(mainMerged.map(run => run.databaseId))
    const pendingCreatedAt = Date.parse(mainMerged[0].createdAt)
    const fallbackHistory = mergeRuns(
      verdictRuns.filter(run =>
        run.headBranch !== 'main'
        && run.status === 'completed'
        && !isIgnorableCompletedRun(run)
        && !mainIds.has(run.databaseId)
        && Date.parse(run.createdAt) <= pendingCreatedAt,
      ),
      [],
    )
    const eligibleVerdictRuns = [
      ...pendingMainVerdictRuns,
      ...fallbackHistory,
    ]
    return {
      runs: [
        ...mainMerged,
        ...fallbackHistory,
      ],
      coveredByVerdict: hasVerdictState(workflow.name, eligibleVerdictRuns),
    }
  }

  return {
    runs: mergeRuns(workflowMainRuns, verdictRuns),
    coveredByVerdict: hasVerdictState(workflow.name, verdictRuns),
  }
}

function matchWorkflowVerdicts(workflows, entries) {
  const matchedByPath = new Map()
  const claimedWorkflowIds = new Set()
  const verdictByPath = new Map()
  const duplicatePaths = new Set()

  for (const entry of entries) {
    const normalizedPath = normalizeWorkflowPath(entry.path)
    if (verdictByPath.has(normalizedPath))
      duplicatePaths.add(normalizedPath)
    else
      verdictByPath.set(normalizedPath, entry)
  }

  for (const workflow of workflows) {
    if (duplicatePaths.has(workflow.path))
      continue
    const entry = verdictByPath.get(workflow.path)
    if (!entry)
      continue
    matchedByPath.set(workflow.path, entry)
    claimedWorkflowIds.add(entry.workflowId)
  }

  const localNameCounts = new Map()
  for (const workflow of workflows)
    localNameCounts.set(workflow.name, (localNameCounts.get(workflow.name) ?? 0) + 1)

  const unclaimedEntries = entries.filter(entry =>
    !claimedWorkflowIds.has(entry.workflowId)
    && !normalizeWorkflowPath(entry.path).startsWith('.github/workflows/'),
  )
  const unclaimedNameCounts = new Map()
  const unclaimedByName = new Map()
  for (const entry of unclaimedEntries) {
    unclaimedNameCounts.set(entry.name, (unclaimedNameCounts.get(entry.name) ?? 0) + 1)
    unclaimedByName.set(entry.name, entry)
  }

  for (const workflow of workflows) {
    if (matchedByPath.has(workflow.path))
      continue
    if (localNameCounts.get(workflow.name) !== 1 || unclaimedNameCounts.get(workflow.name) !== 1)
      continue
    const entry = unclaimedByName.get(workflow.name)
    if (!entry || claimedWorkflowIds.has(entry.workflowId))
      continue
    matchedByPath.set(workflow.path, entry)
    claimedWorkflowIds.add(entry.workflowId)
  }

  return matchedByPath
}

function resolveIncompleteReason(snapshot, workflows, coveredPaths) {
  if (snapshot.latestByWorkflow._tag === 'Unavailable')
    return 'Per-workflow verdict snapshot is unavailable.'
  if (snapshot.latestByWorkflow._tag === 'Available') {
    if (snapshot.latestByWorkflow.truncated)
      return 'Per-workflow verdict snapshot may be truncated.'
    if (snapshot.truncated && workflows.some(workflow => !coveredPaths.has(workflow.path)))
      return 'Workflow runs snapshot may be truncated.'
    return null
  }
  return snapshot.truncated
    ? 'Workflow runs snapshot may be truncated.'
    : null
}

export default defineExternalCheck({
  id: 'repository.ci',
  async run(context) {
    const directory = join(context.rootDir, '.github/workflows')
    const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file) && !automationWorkflowFiles.has(file))
    const workflows = (await Promise.all(files.map(async (file) => {
      const name = parseWorkflowName(await readFile(join(directory, file), 'utf8'))
      return name
        ? { name, path: `.github/workflows/${file}` }
        : null
    }))).filter(Boolean).sort((a, b) => (a.name < b.name
      ? -1
      : a.name > b.name
        ? 1
        : 0))
    const names = workflows.map(workflow => workflow.name)

    const snapshot = await readPulldGitHubSnapshot(context.env, context.now)
    if (snapshot._tag === 'Unavailable')
      return unavailable(snapshot.reason)
    if (snapshot._tag === 'Available') {
      const verdictEntries = snapshot.latestByWorkflow._tag === 'Available'
        ? snapshot.latestByWorkflow.entries
        : []
      const ownership = buildRunOwnership(workflows, verdictEntries)
      const matchedVerdicts = matchWorkflowVerdicts(workflows, verdictEntries)

      const coveredPaths = new Set()
      const summaries = workflows.map((workflow) => {
        const verdict = matchedVerdicts.get(workflow.path) ?? null
        const { runs, coveredByVerdict } = selectWorkflowEvidence(workflow, snapshot.runs, verdict, ownership)
        if (coveredByVerdict)
          coveredPaths.add(workflow.path)
        return summarizeWorkflowRuns(runs, [workflow.name])[0]
      })

      const result = evaluateWorkflows(summaries)
      const incompleteReason = resolveIncompleteReason(snapshot, workflows, coveredPaths)
      if (!incompleteReason || result._tag === 'Unavailable')
        return result
      if (result._tag === 'Pass') {
        return {
          ...warn(incompleteReason, result.evidence),
          coverage: 'incomplete',
        }
      }
      return { ...result, coverage: 'incomplete' }
    }

    const fields = 'databaseId,workflowName,displayTitle,headSha,status,conclusion,createdAt,updatedAt,url'
    const rows = []
    for (const name of names) {
      rows.push(...await commandJson(context, 'gh', [
        'run',
        'list',
        '--workflow',
        name,
        '--branch',
        'main',
        '--limit',
        '10',
        '--json',
        fields,
      ]))
    }
    return evaluateWorkflows(summarizeWorkflowRuns(rows, names))
  },
})
