import assert from 'node:assert/strict'
import { it } from 'node:test'
import { evaluateWorkers, evaluateWorkflows } from '../checks/lib/evidence.mjs'

it('fails completed CI failures and retains workflow evidence', () => {
  const workflows = [
    {
      name: 'Deploy',
      state: { _tag: 'failure', consecutiveFailures: 2 },
    },
  ]
  assert.deepEqual(evaluateWorkflows(workflows), {
    _tag: 'Fail',
    reason: 'A workflow failed.',
    evidence: { workflows },
  })
})

it('cannot mark missing workflow evidence healthy', () => {
  assert.equal(evaluateWorkflows([
    {
      name: 'Deploy',
      state: { _tag: 'missing' },
    },
  ])._tag, 'Unavailable')
})

it('keeps pending workflows visible', () => {
  assert.equal(evaluateWorkflows([
    {
      name: 'Deploy',
      state: { _tag: 'pending', consecutiveFailures: 0 },
    },
  ])._tag, 'Warn')
})

it('keeps a CI failure active while a retry is pending', () => {
  const workflows = [
    {
      name: 'Pulld Daily Check-in',
      state: { _tag: 'pending', consecutiveFailures: 1, previousConclusion: 'failure' },
    },
    {
      name: 'CI',
      state: { _tag: 'missing' },
    },
  ]
  assert.deepEqual(evaluateWorkflows(workflows), {
    _tag: 'Fail',
    reason: 'A workflow failed.',
    coverage: 'incomplete',
    evidence: { workflows },
  })
})

it('keeps non-success Worker outcomes visible', () => {
  assert.equal(evaluateWorkers({
    errors: 0,
    nonOk: [
      { status: 'exceededCpu', requests: 1 },
    ],
    outcomes: {},
  })._tag, 'Warn')
  assert.equal(evaluateWorkers({ errors: 2, nonOk: [], outcomes: {} })._tag, 'Warn')
  assert.equal(evaluateWorkers({
    errors: 0,
    nonOk: [],
    outcomes: { success: 8 },
  })._tag, 'Pass')
})

it('retains CI failure evidence when another workflow is missing', () => {
  const workflows = [
    {
      name: 'Deploy',
      state: { _tag: 'failure', consecutiveFailures: 1 },
    },
    {
      name: 'Test',
      state: { _tag: 'missing' },
    },
  ]
  assert.deepEqual(evaluateWorkflows(workflows), {
    _tag: 'Fail',
    reason: 'A workflow failed.',
    coverage: 'incomplete',
    evidence: { workflows },
  })
})

it('does not warn on the check-in workflow own active run after a clean prior run', () => {
  const now = new Date('2026-12-12T04:01:00.000Z')
  const workflows = [
    {
      name: 'CI',
      state: { _tag: 'success' },
    },
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ]

  assert.deepEqual(evaluateWorkflows(workflows, {
    selfWorkflow: 'Pulld Daily Check-in',
    now,
  }), {
    _tag: 'Pass',
    evidence: { workflows },
  })

  // Queued self-run matching currentRunId also passes.
  const queuedWorkflows = [
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'queued',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:30.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ]
  assert.equal(evaluateWorkflows(queuedWorkflows, {
    selfWorkflow: 'Pulld Daily Check-in',
    currentRunId: 48905769602,
    now,
  })._tag, 'Pass')
})

it('still flags stalled, mismatched, unverified, or previously failed self check-in runs', () => {
  const now = new Date('2026-12-12T04:01:00.000Z')
  const options = { selfWorkflow: 'Pulld Daily Check-in', now }

  // Stalled (> 30 min old)
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T03:20:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ], options)._tag, 'Warn')

  // No prior clean run
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: null },
    },
  ], options)._tag, 'Warn')

  // Current run ID mismatch
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ], { ...options, currentRunId: 99999999999 })._tag, 'Warn')

  // Non-main branch run
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'feat/test',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ], options)._tag, 'Warn')

  // Prior failure still fails even for selfWorkflow
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 1, previousConclusion: 'failure' },
    },
  ], options)._tag, 'Fail')

  // Another workflow pending alongside self check-in still warns
  assert.equal(evaluateWorkflows([
    {
      name: 'Pulld Daily Check-in',
      latestRun: {
        databaseId: 48905769602,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
    {
      name: 'Deploy',
      latestRun: {
        databaseId: 48905769603,
        status: 'in_progress',
        headBranch: 'main',
        createdAt: '2026-12-12T04:00:00.000Z',
      },
      state: { _tag: 'pending', consecutiveFailures: 0, previousConclusion: 'success' },
    },
  ], options)._tag, 'Warn')
})
