<script setup lang="ts">
import { highlightCode } from '~~/shared/rangi'

interface McpScenario {
  id: 'crux' | 'sql' | 'cwv' | 'agentic'
  label: string
  prompt: string
  toolCall: string
  payload: string
  verifyCmd: string
}

const scenarios: McpScenario[] = [
  {
    id: 'crux',
    label: 'crux',
    prompt: 'Where does Chrome UX Report (CrUX) field data disagree with our lab results?',
    toolCall: 'pack_run({ scanId: "7c9e6679", pack: "crux" })',
    payload: `{
  "packName": "crux",
  "hasOriginFallback": true,
  "findings": [
    { "url": "https://example.com/", "source": "origin", "lcp_p75": 2149, "cls_p75": 0, "severity": "good" }
  ],
  "gapAnalysis": { "goodLabPoorField": [], "aligned": 182 }
}`,
    verifyCmd: 'query_sql({ sql: "SELECT form_factor, json_extract(series_json, \'$.lcp[0].value\') AS lcp FROM scan_crux" })',
  },
  {
    id: 'sql',
    label: 'query_sql',
    prompt: 'List the five routes with the slowest LCP.',
    toolCall: 'query_sql({ sql: "SELECT path, lcp, score_accessibility FROM scan_routes ORDER BY lcp DESC", limit: 5 })',
    payload: `{
  "mode": "query",
  "rows": [
    { "path": "/pricing", "lcp": 2840, "score_accessibility": 0.98 }
  ],
  "meta": { "rowCount": 5, "truncated": true, "queryMs": 1.1, "engine": "sqlite" }
}`,
    verifyCmd: 'query_sql({ schema: true })',
  },
  {
    id: 'cwv',
    label: 'cwv',
    prompt: 'Which routes miss the mobile LCP target, and what should I fix first?',
    toolCall: 'pack_run({ scanId: "7c9e6679", pack: "cwv", device: "mobile" })',
    payload: `{
  "packName": "cwv",
  "cache": "hit",
  "report": {
    "metrics": [{ "metric": "lcp", "p75": 3180, "verdict": "needsImprovement" }],
    "topFixes": [{ "insight": "lcp-discovery-insight", "maxImpactMs": 1240, "routeCount": 4 }]
  }
}`,
    verifyCmd: 'route_rescan({ scanId: "7c9e6679", url: "https://example.com/pricing" })',
  },
  {
    id: 'agentic',
    label: 'agentic-browsing',
    prompt: 'Can AI agents use this site, and is llms.txt valid?',
    toolCall: 'pack_run({ scanId: "7c9e6679", pack: "agentic-browsing" })',
    payload: `{
  "packName": "agentic-browsing",
  "cache": "hit",
  "report": {
    "passedChecks": 14,
    "totalChecks": 16,
    "hasLlmsTxt": true,
    "llmsTxt": { "status": "present", "validRoutes": 40, "missingRoutes": 2 }
  }
}`,
    verifyCmd: 'assert_evaluate({ scanId: "7c9e6679", assertions: [{ type: "minScore", category: "agentic-browsing", value: 0.9 }] })',
  },
]

const activeScenarioId = ref<McpScenario['id']>('crux')
const activeScenario = computed(() => scenarios.find(s => s.id === activeScenarioId.value) ?? scenarios[0]!)
const highlightedPayload = computed(() => highlightCode(activeScenario.value.payload, 'json'))
const highlightedToolCall = computed(() => highlightCode(activeScenario.value.toolCall, 'ts'))
const highlightedVerifyCmd = computed(() => highlightCode(activeScenario.value.verifyCmd, 'ts'))

interface ClientSetup {
  id: 'claude' | 'cursor' | 'codex' | 'agent-cli'
  label: string
  icon: string
  coloredIcon?: boolean
  file?: string
  snippet: string
}

const clients: ClientSetup[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    icon: 'i-logos-claude-icon',
    coloredIcon: true,
    snippet: 'claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    icon: 'i-simple-icons-cursor',
    file: '.cursor/mcp.json',
    snippet: `{
  "mcpServers": {
    "unlighthouse": {
      "command": "npx",
      "args": [
        "-y", "-p", "unlighthouse@beta",
        "unlighthouse-mcp", "--site", "https://example.com"
      ]
    }
  }
}`,
  },
  {
    id: 'codex',
    label: 'Codex',
    icon: 'i-simple-icons-openai',
    snippet: 'codex mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
  },
  {
    id: 'agent-cli',
    label: 'Terminal',
    icon: 'i-carbon-terminal',
    snippet: 'npx unlighthouse@beta query sql --schema --site https://example.com',
  },
]

const activeClientId = ref<ClientSetup['id']>('claude')
const activeClient = computed(() => clients.find(c => c.id === activeClientId.value) ?? clients[0]!)
const highlightedClientSnippet = computed(() => highlightCode(
  activeClient.value.snippet,
  activeClient.value.id === 'cursor'
    ? 'json'
    : 'bash',
))

const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer)
    clearTimeout(copyTimer)
})

watch(activeClientId, () => {
  copyStatus.value = 'idle'
})

async function copySetup() {
  if (copyTimer)
    clearTimeout(copyTimer)
  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(activeClient.value.snippet)
    copyStatus.value = 'copied'
  }
  catch {
    copyStatus.value = 'failed'
  }
  copyTimer = setTimeout(() => {
    copyStatus.value = 'idle'
  }, 2000)
}

// Text between backticks renders as code.
const rackItems = [
  {
    title: 'Fast by default',
    body: 'Static checks run first, and Chrome opens only when a page needs it. Add `--auditor local` for full Lighthouse 13.',
  },
  {
    title: 'Lab and field data',
    body: 'See Chrome UX Report (CrUX) field data beside your lab results. Checks also cover accessibility, SEO, images and JS bundles.',
  },
  {
    title: 'Mobile and desktop',
    body: 'Scan both in one run with `--device mobile,desktop`. Each device gets its own scores.',
  },
  {
    title: 'Scan history',
    body: 'Scans are saved in `.unlighthouse/`. Compare two scans, or query them with read-only SQL.',
  },
  {
    title: 'Your own storage',
    body: 'Keep scans in local SQLite, or self-host with Turso or Cloudflare D1 and R2.',
  },
  {
    title: 'Reports you can share',
    body: 'Export a read-only dashboard as static files with `--build-static`.',
  },
] as const
</script>

<template>
  <section class="bg-[var(--ul-band-bg)] text-[var(--ul-band-fg)] border-y border-[var(--ul-band-border)] px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
    <div class="max-w-[77rem] mx-auto space-y-16">
      <!-- Top split: MCP Agent Seat + Setup Card -->
      <div>
        <div class="max-w-2xl mb-8">
          <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ul-band-fg)]">
            Let your coding agent run the audits.
          </h2>
          <p class="mt-3 text-[var(--ul-band-muted)]">
            The local MCP server has 26 tools. Your agent can scan pages, compare scans and query the results.
          </p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <!-- Left: Interactive MCP trace -->
          <div class="lg:col-span-7 rounded-2xl bg-[#0D1016] border border-white/12 overflow-hidden flex flex-col justify-between">
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0A0C11] border-b border-white/10">
                <div class="flex items-center gap-2 font-mono text-xs text-[#FAFAFA]">
                  <UIcon name="i-simple-icons-modelcontextprotocol" class="size-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                  <span>unlighthouse-mcp</span>
                </div>
                <div class="inline-flex flex-wrap rounded-lg bg-white/[0.05] p-0.5 border border-white/10" role="group" aria-label="Audit checks and SQL">
                  <button
                    v-for="s in scenarios"
                    :key="s.id"
                    type="button"
                    :aria-pressed="activeScenarioId === s.id"
                    class="min-h-11 sm:min-h-9 px-2.5 py-1 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
                    :class="activeScenarioId === s.id ? 'bg-[#FAFAFA] text-[#111316] font-semibold' : 'text-[#A3A8B2] hover:text-[#FAFAFA]'"
                    @click="activeScenarioId = s.id"
                  >
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <div class="p-5 space-y-4">
                <div class="rounded-xl bg-white/[0.04] border border-white/8 px-4 py-3 text-sm text-[#FAFAFA]">
                  {{ activeScenario.prompt }}
                </div>

                <div class="space-y-2 [color-scheme:dark]">
                  <div class="font-mono text-xs text-[#34D399] truncate">
                    <!-- eslint-disable-next-line vue/no-v-html -->
                    <span class="select-none">→ </span><code :class="highlightedToolCall.className" v-html="highlightedToolCall.html" />
                  </div>
                  <!-- eslint-disable-next-line vue/no-v-html -->
                  <pre class="rounded-xl bg-[#090B10] border border-white/8 p-4 font-mono text-xs leading-relaxed text-[#FAFAFA]/85 overflow-x-auto"><code :class="highlightedPayload.className" v-html="highlightedPayload.html" /></pre>
                </div>
              </div>
            </div>

            <div class="px-5 py-3 bg-[#090B10] border-t border-white/10 font-mono text-xs text-[#A3A8B2] truncate [color-scheme:dark]">
              <!-- eslint-disable-next-line vue/no-v-html -->
              <span class="text-[#7D838F]">Verify: </span><code :class="highlightedVerifyCmd.className" v-html="highlightedVerifyCmd.html" />
            </div>
          </div>

          <!-- Right: Theme-aware inset setup card (White in light mode, Warm Obsidian Panel in dark mode) -->
          <div class="lg:col-span-5 rounded-2xl bg-elevated text-highlighted border border-default p-6 flex flex-col justify-between gap-6">
            <div class="space-y-4">
              <h3 class="text-lg font-bold tracking-tight text-highlighted">
                Connect your agent
              </h3>

              <div class="grid grid-cols-2 gap-2" role="group" aria-label="Agent clients">
                <button
                  v-for="client in clients"
                  :key="client.id"
                  type="button"
                  :aria-pressed="activeClientId === client.id"
                  class="inline-flex items-center gap-2.5 min-h-11 px-3.5 py-2 rounded-full font-mono text-xs font-medium transition-all duration-150 cursor-pointer border active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-primary"
                  :class="activeClientId === client.id
                    ? 'bg-inverted text-inverted border-transparent shadow-sm'
                    : 'bg-default text-toned border-default hover:text-highlighted hover:border-accented hover:-translate-y-[1px] hover:shadow-xs'"
                  @click="activeClientId = client.id"
                >
                  <UIcon
                    :name="client.icon"
                    class="size-4 shrink-0"
                    :class="client.coloredIcon ? '' : (activeClientId === client.id ? 'text-inverted' : 'text-highlighted')"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ client.label }}</span>
                </button>
              </div>

              <div class="rounded-xl bg-[#090B10] border border-white/12 text-[#FAFAFA] overflow-hidden [color-scheme:dark]">
                <div v-if="activeClient.file" class="px-4 py-2 border-b border-white/8 font-mono text-[11px] text-[#A3A8B2]">
                  {{ activeClient.file }}
                </div>
                <div class="p-4 font-mono text-xs leading-relaxed overflow-x-auto">
                  <!-- eslint-disable-next-line vue/no-v-html -->
                  <pre class="whitespace-pre-wrap break-words"><code :class="highlightedClientSnippet.className" v-html="highlightedClientSnippet.html" /></pre>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-default">
              <button
                type="button"
                class="inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-full bg-inverted text-inverted text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                @click="copySetup"
              >
                <UIcon :name="copyStatus === 'copied' ? 'i-carbon-checkmark' : 'i-carbon-copy'" class="size-3.5" aria-hidden="true" />
                <span>{{ copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy' }}</span>
              </button>

              <NuxtLink
                to="/v1/integrations/mcp"
                class="min-h-11 inline-flex items-center text-sm font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                Read the MCP guide
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom: Unified 3x2 Hairline Hardware Rack (clean gap-px grid avoids responsive border collisions) -->
      <div class="pt-12 border-t border-[var(--ul-band-border)]">
        <div class="max-w-2xl mb-8">
          <h3 class="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ul-band-fg)]">
            One package does all of it.
          </h3>
        </div>

        <div class="rounded-2xl border border-[var(--ul-band-border)] overflow-hidden bg-[var(--ul-band-border)]">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px">
            <div
              v-for="item in rackItems"
              :key="item.title"
              class="p-6 bg-[var(--ul-band-card)] space-y-2"
            >
              <h4 class="font-semibold text-base text-[var(--ul-band-fg)]">
                {{ item.title }}
              </h4>
              <p class="text-sm text-[var(--ul-band-muted)] leading-relaxed">
                <template v-for="(part, index) in item.body.split('`')" :key="index">
                  <code v-if="index % 2" class="whitespace-nowrap text-[0.9em] text-[var(--ul-band-fg)]">{{ part }}</code><template v-else>
                    {{ part }}
                  </template>
                </template>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
