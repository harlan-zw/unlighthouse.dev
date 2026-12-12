import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineExternalCheck, unavailable, warn } from '@harlan-zw/nuxt-checkin/external'
import { parseWorkflowName, summarizeWorkflowRuns } from '../../scripts/tools/checkin-observability.mjs'
import { commandJson } from '../lib/commands.mjs'
import { evaluateWorkflows } from '../lib/evidence.mjs'
import { readPulldGitHubSnapshot } from '../lib/github-snapshot.ts'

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

function selectWorkflowRuns(workflow, mainRuns, verdict, hasUniqueName) {
  const workflowMainRuns = hasUniqueName
    ? mainRuns.filter(run => run.workflowName === workflow.name)
    : []
  const verdictRuns = verdict
    ? [verdict.latest, verdict.latestNonSkipped]
        .filter(Boolean)
        .map(run => ({ ...run, workflowName: workflow.name }))
    : []

  if (!verdictRuns.length)
    return workflowMainRuns

  const mainState = summarizeWorkflowRuns(workflowMainRuns, [workflow.name])[0].state
  if (mainState._tag === 'success' || mainState._tag === 'failure')
    return mergeRuns(workflowMainRuns, verdictRuns.filter(run => run.headBranch === 'main'))

  if (mainState._tag === 'pending') {
    const mainMerged = mergeRuns(workflowMainRuns, verdictRuns.filter(run => run.headBranch === 'main'))
    if (hasSubstantiveCompletedRun(mainMerged, workflow.name))
      return mainMerged
    const mainIds = new Set(mainMerged.map(run => run.databaseId))
    const pendingCreatedAt = Date.parse(mainMerged[0].createdAt)
    const fallbackHistory = mergeRuns(
      verdictRuns.filter(run =>
        run.headBranch !== 'main'
        && run.status === 'completed'
        && !mainIds.has(run.databaseId)
        && Date.parse(run.createdAt) <= pendingCreatedAt,
      ),
      [],
    )
    return [
      ...mainMerged,
      ...fallbackHistory,
    ]
  }

  return mergeRuns(workflowMainRuns, verdictRuns)
}

function hasUsableVerdict(workflow, verdict) {
  if (!verdict)
    return false
  const runs = [verdict.latest, verdict.latestNonSkipped]
    .filter(Boolean)
    .map(run => ({ ...run, workflowName: workflow.name }))
  if (!runs.length)
    return false
  return summarizeWorkflowRuns(runs, [workflow.name])[0].state._tag !== 'missing'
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

  const unclaimedEntries = entries.filter(entry => !claimedWorkflowIds.has(entry.workflowId))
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
    const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file))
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
      const localNameCounts = new Map()
      for (const workflow of workflows)
        localNameCounts.set(workflow.name, (localNameCounts.get(workflow.name) ?? 0) + 1)

      const snapshotNameCounts = new Map()
      if (snapshot.latestByWorkflow._tag === 'Available') {
        for (const entry of snapshot.latestByWorkflow.entries)
          snapshotNameCounts.set(entry.name, (snapshotNameCounts.get(entry.name) ?? 0) + 1)
      }

      const matchedVerdicts = snapshot.latestByWorkflow._tag === 'Available'
        ? matchWorkflowVerdicts(workflows, snapshot.latestByWorkflow.entries)
        : new Map()

      const coveredPaths = new Set()
      const summaries = workflows.map((workflow) => {
        const verdict = matchedVerdicts.get(workflow.path) ?? null
        if (hasUsableVerdict(workflow, verdict))
          coveredPaths.add(workflow.path)
        const hasUniqueName = localNameCounts.get(workflow.name) === 1
          && (snapshotNameCounts.get(workflow.name) ?? 0) <= 1
        const runs = selectWorkflowRuns(workflow, snapshot.runs, verdict, hasUniqueName)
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
