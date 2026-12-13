import { fail, pass, unavailable, warn } from '@harlan-zw/nuxt-checkin/server'

const SELF_CHECKIN_ACTIVE_STATUSES = new Set(['in_progress', 'queued'])
const MAX_SELF_RUN_AGE_MS = 30 * 60_000
const MAX_FUTURE_SKEW_MS = 60_000

function isExpectedSelfCheckinPending(workflow, options) {
  if (!options?.selfWorkflow || workflow.name !== options.selfWorkflow)
    return false
  if (workflow.state._tag !== 'pending')
    return false
  if (workflow.state.consecutiveFailures > 0 || workflow.state.previousConclusion !== 'success')
    return false

  const latestRun = workflow.latestRun ?? null
  if (!latestRun || !SELF_CHECKIN_ACTIVE_STATUSES.has(latestRun.status))
    return false
  if (latestRun.headBranch != null && latestRun.headBranch !== 'main')
    return false
  if (options.currentRunId != null && latestRun.databaseId !== options.currentRunId)
    return false

  const nowMs = options.now instanceof Date
    ? options.now.getTime()
    : typeof options.now === 'string'
      ? Date.parse(options.now)
      : Number.NaN
  const createdMs = Date.parse(latestRun.createdAt)
  if (!Number.isFinite(nowMs) || !Number.isFinite(createdMs))
    return false

  const ageMs = nowMs - createdMs
  return ageMs >= -MAX_FUTURE_SKEW_MS && ageMs <= MAX_SELF_RUN_AGE_MS
}

export function evaluateWorkflows(workflows, options = {}) {
  const evidence = { workflows }
  const incomplete = !workflows.length || workflows.some(workflow => workflow.state._tag === 'missing')
  const coverage = incomplete
    ? { coverage: 'incomplete' }
    : {}
  const hasFailure = workflows.some(({ state }) =>
    state._tag === 'failure' || (state._tag === 'pending' && state.consecutiveFailures > 0),
  )
  if (hasFailure) {
    return {
      ...fail('A workflow failed.', evidence),
      ...coverage,
    }
  }
  if (workflows.some(workflow => workflow.state._tag === 'pending' && !isExpectedSelfCheckinPending(workflow, options))) {
    return {
      ...warn('A workflow is pending.', evidence),
      ...coverage,
    }
  }
  if (incomplete)
    return unavailable('Workflow evidence is missing.')
  return pass(evidence)
}

export function evaluateWorkers(evidence) {
  return evidence.errors || evidence.nonOk.length
    ? warn('Worker errors need attention.', evidence)
    : pass(evidence)
}
