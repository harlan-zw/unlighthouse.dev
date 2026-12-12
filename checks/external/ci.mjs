import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineExternalCheck, unavailable, warn } from '@harlan-zw/nuxt-checkin/external'
import { parseWorkflowName, summarizeWorkflowRuns } from '../../scripts/tools/checkin-observability.mjs'
import { commandJson } from '../lib/commands.mjs'
import { evaluateWorkflows } from '../lib/evidence.mjs'
import { readPulldGitHubSnapshot } from '../lib/github-snapshot.ts'

// These workflows handle conversations and maintenance, not the repository CI gate.
// Keep every other workflow required, even when its runs are missing or skipped.
const automationWorkflowFiles = new Set(['pulld.yml', 'pulld-automations.yml'])

export default defineExternalCheck({
  id: 'repository.ci',
  async run(context) {
    const directory = join(context.rootDir, '.github/workflows')
    const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file) && !automationWorkflowFiles.has(file))
    const names = (await Promise.all(files.map(async file => parseWorkflowName(await readFile(join(directory, file), 'utf8'))))).filter(Boolean).sort()

    const snapshot = await readPulldGitHubSnapshot(context.env, context.now)
    if (snapshot._tag === 'Unavailable')
      return unavailable(snapshot.reason)
    if (snapshot._tag === 'Available') {
      const result = evaluateWorkflows(summarizeWorkflowRuns(snapshot.runs, names))
      if (!snapshot.truncated || result._tag === 'Unavailable')
        return result
      if (result._tag === 'Pass') {
        return {
          ...warn('Workflow runs snapshot may be truncated.', result.evidence),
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
