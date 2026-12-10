import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineExternalCheck } from '@harlan-zw/nuxt-checkin/external'
import { parseWorkflowName, summarizeWorkflowRuns } from '../../scripts/tools/checkin-observability.mjs'
import { commandJson } from '../lib/commands.mjs'
import { evaluateWorkflows } from '../lib/evidence.mjs'

// These workflows handle conversations and maintenance, not the repository CI gate.
// Keep every other workflow required, even when its runs are missing or skipped.
const automationWorkflowFiles = new Set(['pulld.yml', 'pulld-automations.yml'])

export default defineExternalCheck({
  id: 'repository.ci',
  async run(context) {
    const directory = join(context.rootDir, '.github/workflows')
    const files = (await readdir(directory)).filter(file => /\.ya?ml$/.test(file) && !automationWorkflowFiles.has(file))
    const names = (await Promise.all(files.map(async file => parseWorkflowName(await readFile(join(directory, file), 'utf8'))))).filter(Boolean).sort()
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
