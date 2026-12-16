type Target = { type: 'static', directory: string } | { type: 'worker' }

const action = 'harlan-zw/unlighthouse/packages/github-action'
const revision = '7122f8097a11643c0c54726eb9437fddf9e71ff8'

const worker = `      - name: Start the local Worker
        run: |
          node_modules/.bin/wrangler dev --local --ip 127.0.0.1 --port 8787 --show-interactive-dev-session=false > "$RUNNER_TEMP/worker.log" 2>&1 &
          echo "WORKER_PID=$!" >> "$GITHUB_ENV"
          curl --fail --silent --show-error --retry 12 --retry-connrefused --retry-delay 1 --max-time 45 --retry-max-time 60 http://127.0.0.1:8787/ -o /dev/null
`

const stopWorker = `      - name: Stop the local Worker
        if: always() && env.WORKER_PID != ''
        run: |
          if kill -0 "$WORKER_PID" 2>/dev/null; then
            kill "$WORKER_PID"
          fi
`

export function buildWorkflow(manager: 'npm' | 'pnpm', target: Target) {
  let input: string
  if (target.type === 'static') {
    const directory = target.directory.trim().replace(/^\.\//, '').replace(/\/$/, '')
    if (!directory.split('/').every(part => /^[\w.-]+$/.test(part) && part !== '.' && part !== '..'))
      return null
    input = `build-dir: '${directory}'`
  }
  else {
    input = 'preview-url: http://127.0.0.1:8787'
  }

  const local = target.type === 'worker'
  const pnpm = manager === 'pnpm'
  return `name: Unlighthouse
on: [workflow_dispatch, pull_request]
permissions: {}
concurrency:
  group: unlighthouse-\${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    outputs:
      report: \${{ steps.scan.outputs.html-report }}
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 2
          persist-credentials: false
${pnpm ? '      - uses: pnpm/action-setup@v6\n' : ''}      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: ${manager}
      - run: ${pnpm ? 'pnpm install --frozen-lockfile' : 'npm ci'}
      - run: ${manager} run build
${local ? worker : ''}      - name: Check the HTML
        id: scan
        uses: ${action}@${revision}
        with:
          ${input}
          baseline: \${{ github.event_name == 'pull_request' && '.github/unlighthouse.json' || '' }}
${local ? stopWorker : ''}      - name: Save baseline for review
        if: github.event_name == 'workflow_dispatch' && steps.scan.outputs.snapshot-path != ''
        uses: actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a
        with:
          name: unlighthouse-baseline
          path: \${{ steps.scan.outputs.snapshot-path }}

  comment:
    needs: build
    if: github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository && needs.build.outputs.report != ''
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
      checks: write
    steps:
      - uses: ${action}/comment@${revision}
        with:
          check: 'true'
          report: \${{ needs.build.outputs.report }}
`
}
