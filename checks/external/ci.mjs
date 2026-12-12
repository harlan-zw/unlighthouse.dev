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

function mergeRuns(primary, secondary) {
  const seen = new Set()
  const merged = []
  for (const run of [
    ...primary,
    ...secondary,
  ]) {
    if (seen.has(run.databaseId))
      continue
    seen.add(run.databaseId)
    merged.push(run)
  }
  return merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

function hasSubstantiveCompletedRun(runs, name) {
  const completed = runs.filter(run => run.status === 'completed')
  if (!completed.length)
    return false
  return summarizeWorkflowRuns(completed, [name])[0].state._tag !== 'missing'
}

function selectWorkflowRuns(workflow, mainRuns, verdict) {
  const workflowMainRuns = mainRuns.filter(run => run.workflowName === workflow.name)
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
    return hasSubstantiveCompletedRun(mainMerged, workflow.name)
      ? mainMerged
      : mergeRuns(mainMerged, verdictRuns)
  }

  return mergeRuns(workflowMainRuns, verdictRuns)
}

function resolveIncompleteReason(snapshot, workflows, matchedVerdicts) {
  if (snapshot.latestByWorkflow._tag === 'Unavailable')
    return 'Per-workflow verdict snapshot is unavailable.'
  if (snapshot.latestByWorkflow._tag === 'Available') {
    if (snapshot.latestByWorkflow.truncated)
      return 'Per-workflow verdict snapshot may be truncated.'
    if (snapshot.truncated && workflows.some(workflow => !matchedVerdicts.has(workflow.name)))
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
      const verdictByPath = new Map()
      const verdictByName = new Map()
      if (snapshot.latestByWorkflow._tag === 'Available') {
        for (const entry of snapshot.latestByWorkflow.entries) {
          verdictByPath.set(normalizeWorkflowPath(entry.path), entry)
          if (!verdictByName.has(entry.name))
            verdictByName.set(entry.name, entry)
        }
      }

      const matchedVerdicts = new Map()
      const mergedRows = []
      for (const workflow of workflows) {
        const verdict = verdictByPath.get(workflow.path) ?? verdictByName.get(workflow.name) ?? null
        if (verdict)
          matchedVerdicts.set(workflow.name, verdict)
        mergedRows.push(...selectWorkflowRuns(workflow, snapshot.runs, verdict))
      }

      const result = evaluateWorkflows(summarizeWorkflowRuns(mergedRows, names))
      const incompleteReason = resolveIncompleteReason(snapshot, workflows, matchedVerdicts)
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
