<script setup lang="ts">
interface McpScenario {
  id: 'cwv' | 'images' | 'agentic'
  label: string
  prompt: string
  toolCall: string
  payload: string
  summary: string
  verifyCmd: string
}

const scenarios: McpScenario[] = [
  {
    id: 'cwv',
    label: 'cwv',
    prompt: 'Which routes fail mobile LCP and what is the top Insight?',
    toolCall: 'pack_run({ scanId: "7c9e6679", pack: "cwv", device: "mobile" })',
    payload: `{
  "packName": "cwv",
  "cache": "hit",
  "report": {
    "metrics": [{ "metric": "lcp", "p75": 3180, "verdict": "needsImprovement" }],
    "topFixes": [{ "insight": "lcp-discovery-insight", "maxImpactMs": 1240, "routeCount": 4 }]
  }
}`,
    summary: 'Four routes lazy-load their hero image above the fold. Switching those tags to fetchpriority="high" targets up to 1240ms in estimated LCP discovery savings.',
    verifyCmd: 'route_rescan({ scanId: "7c9e6679", url: "https://example.com/pricing" })',
  },
  {
    id: 'images',
    label: 'images',
    prompt: 'Find the biggest image byte savings across the site.',
    toolCall: 'pack_run({ scanId: "7c9e6679", pack: "images" })',
    payload: `{
  "packName": "images",
  "cache": "miss",
  "report": {
    "totalBytesSavable": 1482400,
    "findings": [
      { "kind": "unoptimized", "routes": ["/showcase"], "wastedBytes": 894200 },
      { "kind": "lcp-blocking", "routes": ["/blog/core-web-vitals"], "lcpImpactMs": 420 }
    ]
  }
}`,
    summary: '1.48 MB estimated savable bytes across two templates. Converting /showcase PNGs to WebP and preloading the article hero addresses both findings.',
    verifyCmd: 'pack_run({ scanId: "8f1a2b3c", pack: "images" })',
  },
  {
    id: 'agentic',
    label: 'agentic-browsing',
    prompt: 'Check Lighthouse 13 agentic browsing and llms.txt checks.',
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
    summary: '40 of 42 scanned routes pass the llms-txt check. Two routes fail the check and need verification.',
    verifyCmd: 'assert_evaluate({ scanId: "7c9e6679", assertions: [{ type: "minScore", category: "agentic-browsing", value: 0.9 }] })',
  },
]

const activeScenarioId = ref<McpScenario['id']>('cwv')
const activeScenario = computed(() => scenarios.find(s => s.id === activeScenarioId.value) ?? scenarios[0]!)

interface ClientSetup {
  id: 'claude' | 'cursor' | 'codex' | 'agent-cli'
  label: string
  hint: string
  snippet: string
}

const clients: ClientSetup[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    hint: 'Registers the local stdio MCP server with 25 typed audit tools.',
    snippet: 'claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    hint: 'Add to .cursor/mcp.json in your project root.',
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
    hint: 'Add the stdio server using the Codex CLI.',
    snippet: 'codex mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
  },
  {
    id: 'agent-cli',
    label: 'CLI --agent',
    hint: 'Emits schema-stamped NDJSON for scripts and non-MCP agents.',
    snippet: 'npx unlighthouse@beta scan summary --scanId 7c9e6679 --agent',
  },
]

const activeClientId = ref<ClientSetup['id']>('claude')
const activeClient = computed(() => clients.find(c => c.id === activeClientId.value) ?? clients[0]!)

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

const rackItems = [
  {
    title: 'Two-layer auditing',
    spec: 'riplh · LH 13',
    body: 'Fast Rust static checks by default with lazy Chrome escalation, or full Lighthouse 13 via --auditor local.',
  },
  {
    title: '10 built-in audit packs',
    spec: 'overview · cwv · crux · +7',
    body: 'Structured reports for Core Web Vitals, Chrome UX Report (CrUX) gaps, images, JS bundles, accessibility, SEO, and agentic browsing.',
  },
  {
    title: 'Mobile and desktop',
    spec: '--device mobile,desktop',
    body: 'Defaults to mobile. Pass both devices to audit mobile and desktop viewports in one run with separate scores.',
  },
  {
    title: 'SQLite scan history',
    spec: '.unlighthouse/ · --compare',
    body: 'Stores scans and compressed LHR blobs locally so you can reopen results or diff regressions without rerunning Chrome.',
  },
  {
    title: 'Portable storage',
    spec: 'SQLite · Turso · D1 + R2',
    body: 'Runs locally on SQLite or deploys self-hosted with @unlighthouse/cloudflare on D1, R2, and Workflows.',
  },
  {
    title: 'Static HTML export',
    spec: '--build-static',
    body: 'Bundles a self-contained read-only dashboard for CI build artifacts, Cloudflare Pages, or Netlify.',
  },
] as const
</script>

<template>
  <section class="bg-[#07080A] text-[#F2EFE8] border-y border-white/10 px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
    <div class="max-w-7xl mx-auto space-y-16">
      <!-- Top split: MCP Agent Seat + Setup Card -->
      <div>
        <div class="max-w-2xl mb-10">
          <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F2EFE8]">
            Give your coding agent 25 audit tools.
          </h2>
          <p class="mt-3 text-base sm:text-lg text-[#A3A8B2] leading-relaxed">
            Connect <code class="font-mono text-sm text-[#F2EFE8]">unlighthouse-mcp</code> over local stdio. Agents pull sub-1KB scan summaries and structured audit packs instead of parsing raw HTML.
          </p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <!-- Left: Interactive MCP trace -->
          <div class="lg:col-span-7 rounded-2xl bg-[#0D1016] border border-white/12 overflow-hidden flex flex-col justify-between">
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0A0C11] border-b border-white/10">
                <span class="font-mono text-xs text-[#A3A8B2]">unlighthouse-mcp · pack_run</span>
                <div class="inline-flex rounded-lg bg-white/[0.05] p-0.5 border border-white/10" role="group" aria-label="Audit packs">
                  <button
                    v-for="s in scenarios"
                    :key="s.id"
                    type="button"
                    :aria-pressed="activeScenarioId === s.id"
                    class="min-h-11 sm:min-h-9 px-2.5 py-1 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
                    :class="activeScenarioId === s.id ? 'bg-[#F2EFE8] text-[#111316] font-semibold' : 'text-[#A3A8B2] hover:text-[#F2EFE8]'"
                    @click="activeScenarioId = s.id"
                  >
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <div class="p-5 space-y-4">
                <div class="rounded-xl bg-white/[0.04] border border-white/8 px-4 py-3 text-sm text-[#F2EFE8]">
                  {{ activeScenario.prompt }}
                </div>

                <div class="space-y-2">
                  <div class="font-mono text-xs text-[#34D399] truncate">
                    → {{ activeScenario.toolCall }}
                  </div>
                  <pre class="rounded-xl bg-[#090B10] border border-white/8 p-4 font-mono text-xs leading-relaxed text-[#F2EFE8]/85 overflow-x-auto"><code>{{ activeScenario.payload }}</code></pre>
                </div>

                <p class="text-sm text-[#A3A8B2] leading-relaxed">
                  {{ activeScenario.summary }}
                </p>
              </div>
            </div>

            <div class="px-5 py-3 bg-[#090B10] border-t border-white/10 font-mono text-xs text-[#A3A8B2] truncate">
              <span class="text-[#7D838F]">Verify: </span><span class="text-[#F2EFE8]/90">{{ activeScenario.verifyCmd }}</span>
            </div>
          </div>

          <!-- Right: Theme-aware inset setup card (Warm Chalk in light mode, Warm Obsidian Panel in dark mode) -->
          <div class="lg:col-span-5 rounded-2xl bg-elevated text-highlighted border border-default p-6 flex flex-col justify-between gap-6">
            <div class="space-y-4">
              <h3 class="text-lg font-bold tracking-tight text-highlighted">
                Connect in one command
              </h3>

              <div class="flex flex-wrap gap-1.5" role="group" aria-label="Agent clients">
                <button
                  v-for="client in clients"
                  :key="client.id"
                  type="button"
                  :aria-pressed="activeClientId === client.id"
                  class="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-full font-mono text-xs font-medium transition-colors cursor-pointer border focus-visible:outline-2 focus-visible:outline-primary"
                  :class="activeClientId === client.id
                    ? 'bg-inverted text-inverted border-transparent'
                    : 'bg-default text-muted border-default hover:text-highlighted'"
                  @click="activeClientId = client.id"
                >
                  {{ client.label }}
                </button>
              </div>

              <p class="text-sm text-muted leading-relaxed">
                {{ activeClient.hint }}
              </p>

              <div class="rounded-xl bg-[#090B10] border border-white/12 text-[#F2EFE8] p-4 font-mono text-xs leading-relaxed overflow-x-auto">
                <pre class="whitespace-pre-wrap break-words"><code>{{ activeClient.snippet }}</code></pre>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-default">
              <button
                type="button"
                class="inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-full bg-inverted text-inverted text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                @click="copySetup"
              >
                <UIcon :name="copyStatus === 'copied' ? 'i-carbon-checkmark' : 'i-carbon-copy'" class="size-3.5" aria-hidden="true" />
                <span>{{ copyStatus === 'copied' ? 'Copied snippet' : copyStatus === 'failed' ? 'Copy failed' : 'Copy snippet' }}</span>
              </button>

              <NuxtLink
                to="/v1/integrations/mcp"
                class="min-h-11 inline-flex items-center font-mono text-xs font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                MCP reference →
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom: Unified 3x2 Hairline Hardware Rack (clean gap-px grid avoids responsive border collisions) -->
      <div class="pt-12 border-t border-white/10">
        <div class="max-w-2xl mb-8">
          <h3 class="text-2xl sm:text-3xl font-bold tracking-tight text-[#F2EFE8]">
            Built into one package.
          </h3>
          <p class="mt-2 text-base text-[#A3A8B2]">
            CLI, CI runner, local dashboard, static export, and MCP server ship together under <code class="font-mono text-sm text-[#F2EFE8]">unlighthouse@beta</code>.
          </p>
        </div>

        <div class="rounded-2xl border border-white/10 overflow-hidden bg-white/10">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px">
            <div
              v-for="item in rackItems"
              :key="item.title"
              class="p-6 bg-[#0D1016] flex flex-col justify-between gap-4"
            >
              <div class="space-y-2">
                <h4 class="font-semibold text-base text-[#F2EFE8]">
                  {{ item.title }}
                </h4>
                <p class="text-sm text-[#A3A8B2] leading-relaxed">
                  {{ item.body }}
                </p>
              </div>
              <div class="font-mono text-xs text-[#A3A8B2] pt-3 border-t border-white/8 truncate">
                {{ item.spec }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
