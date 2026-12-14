<script setup lang="ts">
interface PipelineStage {
  id: 'discover' | 'audit' | 'store' | 'ship'
  step: string
  label: string
  detail: string
  command: string
  output: string
}

const stages: PipelineStage[] = [
  {
    id: 'discover',
    step: '01',
    label: 'Discover',
    detail: 'Reads sitemaps, crawls links, or takes --urls',
    command: 'npx unlighthouse@beta --site https://example.com',
    output: 'ℹ Scan started: scanId=7c9e6679-7425-40de-944b-e07fc1f90ae7',
  },
  {
    id: 'audit',
    step: '02',
    label: 'Audit',
    detail: 'Runs riplh static checks + lazy Chrome, or Lighthouse 13',
    command: 'npx unlighthouse@beta --site https://example.com --device mobile,desktop',
    output: '✔ Scan finished: 42 routes in 18s (https://example.com, riplh static)',
  },
  {
    id: 'store',
    step: '03',
    label: 'Store',
    detail: 'Writes SQLite history and compressed LHR blobs to .unlighthouse/',
    command: 'npx unlighthouse@beta --history',
    output: '✔ Dashboard available at: http://127.0.0.1:5678/',
  },
  {
    id: 'ship',
    step: '04',
    label: 'Ship',
    detail: 'Inspect in the dashboard, enforce CI budgets, or query via MCP',
    command: 'npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --budget 80 --compare',
    output: 'ℹ Comparison vs scan a1b2c3d4: 3 improved, 1 regressed, 38 unchanged, 0 new urls, 0 removed urls.',
  },
]

const activeStageId = ref<PipelineStage['id']>('discover')
const activeStage = computed(() => stages.find(s => s.id === activeStageId.value) ?? stages[0]!)

interface SampleRoute {
  path: string
  perf: number
  a11y: number
  bp: number
  seo: number
  lcpMs: number
  lcp: string
  clsNum: number
  cls: string
  tbtMs: number
  tbt: string
  findingTitle: string
  findingDetail: string
  fixHint: string
}

const sampleRoutes: SampleRoute[] = [
  {
    path: '/',
    perf: 98,
    a11y: 100,
    bp: 100,
    seo: 100,
    lcpMs: 1100,
    lcp: '1.1s',
    clsNum: 0,
    cls: '0.00',
    tbtMs: 20,
    tbt: '20ms',
    findingTitle: 'All thresholds passing',
    findingDetail: 'Hero image sets fetchpriority="high" with explicit width and height.',
    fixHint: 'No blocking Insights on this route.',
  },
  {
    path: '/pricing',
    perf: 74,
    a11y: 96,
    bp: 100,
    seo: 100,
    lcpMs: 3200,
    lcp: '3.2s',
    clsNum: 0.02,
    cls: '0.02',
    tbtMs: 190,
    tbt: '190ms',
    findingTitle: 'LCP image lazy-loaded',
    findingDetail: 'Above-the-fold hero banner waits for IntersectionObserver before download starts.',
    fixHint: 'Remove loading="lazy" and add fetchpriority="high" on the LCP image.',
  },
  {
    path: '/tools/cwv-checker',
    perf: 94,
    a11y: 100,
    bp: 100,
    seo: 100,
    lcpMs: 1500,
    lcp: '1.5s',
    clsNum: 0,
    cls: '0.00',
    tbtMs: 40,
    tbt: '40ms',
    findingTitle: 'All thresholds passing',
    findingDetail: 'Client charts hydrate only when scrolled near the viewport.',
    fixHint: 'No blocking Insights on this route.',
  },
  {
    path: '/blog/core-web-vitals',
    perf: 68,
    a11y: 88,
    bp: 96,
    seo: 100,
    lcpMs: 3600,
    lcp: '3.6s',
    clsNum: 0.18,
    cls: '0.18',
    tbtMs: 260,
    tbt: '260ms',
    findingTitle: 'Unsized embeds shift layout',
    findingDetail: 'Two third-party embeds lack aspect-ratio containers, adding 0.18 CLS.',
    fixHint: 'Reserve explicit height or aspect-ratio on embed wrappers before scripts load.',
  },
  {
    path: '/v1/guide/guides/config',
    perf: 99,
    a11y: 100,
    bp: 100,
    seo: 100,
    lcpMs: 900,
    lcp: '0.9s',
    clsNum: 0,
    cls: '0.00',
    tbtMs: 10,
    tbt: '10ms',
    findingTitle: 'All thresholds passing',
    findingDetail: 'Prerendered static HTML with minimal client hydration.',
    fixHint: 'No blocking Insights on this route.',
  },
]

const selectedPath = ref<string>('/pricing')
const selectedRoute = computed(() => sampleRoutes.find(r => r.path === selectedPath.value) ?? sampleRoutes[1]!)

const demoMode = ref<'preview' | 'iframe'>('preview')
const demoFrame = ref<HTMLIFrameElement>()

async function openInteractiveDemo() {
  demoMode.value = 'iframe'
  await nextTick()
  demoFrame.value?.focus()
}

// Color budget: passing values stay neutral chalk; only warnings and failures spend hue.
function scoreTone(score: number): string {
  if (score < 50)
    return 'text-[#FB7185] font-semibold'
  if (score < 90)
    return 'text-[#FBBF24] font-semibold'
  return 'text-[#F2EFE8]/85'
}

function lcpTone(lcpMs: number): string {
  if (lcpMs > 4000)
    return 'text-[#FB7185] font-semibold'
  if (lcpMs > 2500)
    return 'text-[#FBBF24] font-semibold'
  return 'text-[#F2EFE8]/85'
}

function clsTone(clsNum: number): string {
  if (clsNum > 0.25)
    return 'text-[#FB7185] font-semibold'
  if (clsNum > 0.1)
    return 'text-[#FBBF24] font-semibold'
  return 'text-[#F2EFE8]/85'
}

function tbtTone(tbtMs: number): string {
  if (tbtMs > 600)
    return 'text-[#FB7185] font-semibold'
  if (tbtMs > 200)
    return 'text-[#FBBF24] font-semibold'
  return 'text-[#F2EFE8]/85'
}
</script>

<template>
  <section id="demo" class="bg-[#07080A] text-[#F2EFE8] border-y border-white/10 px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
    <div class="max-w-7xl mx-auto">
      <div class="max-w-2xl mb-10">
        <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F2EFE8]">
          One command. Every route audited.
        </h2>
        <p class="mt-3 text-base sm:text-lg text-[#A3A8B2] leading-relaxed">
          Unlighthouse discovers your URLs, audits each route, and stores every run in SQLite so you can spot regressions before shipping.
        </p>
      </div>

      <!-- 4-stage interactive pipeline -->
      <div class="mb-10 rounded-2xl bg-[#0D1016] border border-white/10 overflow-hidden">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10" role="group" aria-label="Scan pipeline stages">
          <button
            v-for="stage in stages"
            :key="stage.id"
            type="button"
            class="text-left p-5 min-h-11 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-400"
            :class="activeStageId === stage.id ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]'"
            :aria-pressed="activeStageId === stage.id"
            @click="activeStageId = stage.id"
          >
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="font-mono text-xs tabular-nums" :class="activeStageId === stage.id ? 'text-[#34D399]' : 'text-[#A3A8B2]'">
                {{ stage.step }}
              </span>
              <span
                class="size-2 rounded-full transition-colors"
                :class="activeStageId === stage.id ? 'bg-[#10B981]' : 'bg-white/15'"
                aria-hidden="true"
              />
            </div>
            <div class="font-semibold text-base text-[#F2EFE8]">
              {{ stage.label }}
            </div>
            <p class="mt-1 text-sm text-[#A3A8B2] leading-snug">
              {{ stage.detail }}
            </p>
          </button>
        </div>

        <div class="px-5 py-3.5 bg-[#090B10] border-t border-white/10 font-mono text-xs sm:text-sm space-y-1 overflow-x-auto">
          <div class="text-[#A3A8B2] whitespace-nowrap">
            <span class="text-[#34D399] select-none">$ </span>{{ activeStage.command }}
          </div>
          <div class="text-[#F2EFE8]/90 whitespace-nowrap">
            <span class="text-[#7D838F] select-none">Example output · </span>{{ activeStage.output }}
          </div>
        </div>
      </div>

      <!-- Machined report showcase -->
      <div class="rounded-2xl bg-[#0D1016] border border-white/12 overflow-hidden shadow-[0_24px_56px_-18px_rgba(0,0,0,0.65)]">
        <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#0A0C11] border-b border-white/10">
          <div class="flex items-center gap-2.5 min-w-0">
            <Logo :size="18" :show-wordmark="false" :to="false" />
            <span class="font-mono text-xs text-[#F2EFE8]/90 truncate">
              {{ demoMode === 'preview' ? 'Illustrative sample · mobile · Lighthouse 13 lab results' : 'demo.unlighthouse.dev · read-only static scan' }}
            </span>
          </div>

          <div class="flex items-center gap-2">
            <div class="inline-flex rounded-lg bg-white/[0.05] p-0.5 border border-white/10" role="group" aria-label="Report view">
              <button
                type="button"
                :aria-pressed="demoMode === 'preview'"
                class="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
                :class="demoMode === 'preview' ? 'bg-[#F2EFE8] text-[#111316] font-semibold' : 'text-[#A3A8B2] hover:text-[#F2EFE8]'"
                @click="demoMode = 'preview'"
              >
                Sample view
              </button>
              <button
                type="button"
                :aria-pressed="demoMode === 'iframe'"
                class="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
                :class="demoMode === 'iframe' ? 'bg-[#F2EFE8] text-[#111316] font-semibold' : 'text-[#A3A8B2] hover:text-[#F2EFE8]'"
                @click="openInteractiveDemo"
              >
                Static demo
              </button>
            </div>

            <NuxtLink
              to="https://demo.unlighthouse.dev/"
              external
              target="_blank"
              class="inline-flex items-center gap-1 min-h-11 sm:min-h-9 px-2.5 py-1.5 font-mono text-xs text-[#A3A8B2] hover:text-[#F2EFE8] underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 rounded-md"
            >
              <span>Open</span>
              <UIcon name="i-carbon-launch" class="size-3.5" aria-hidden="true" />
            </NuxtLink>
          </div>
        </div>

        <!-- Mode A: Illustrative interactive route table + detail inspector -->
        <div v-if="demoMode === 'preview'" class="grid grid-cols-1 lg:grid-cols-12">
          <div class="lg:col-span-8 lg:border-r border-white/10 overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-white/10 font-mono text-xs text-[#A3A8B2]">
                  <th class="py-3 pl-5 pr-3 font-medium">
                    Route
                  </th>
                  <th class="py-3 px-3 font-medium text-right">
                    Performance
                  </th>
                  <th class="py-3 px-3 font-medium text-right">
                    Accessibility
                  </th>
                  <th class="py-3 px-3 font-medium text-right hidden sm:table-cell">
                    Best Practices
                  </th>
                  <th class="py-3 px-3 font-medium text-right">
                    SEO
                  </th>
                  <th class="py-3 pl-3 pr-5 font-medium text-right hidden sm:table-cell">
                    LCP
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/8 font-mono text-sm">
                <tr
                  v-for="row in sampleRoutes"
                  :key="row.path"
                  class="transition-colors cursor-pointer"
                  :class="selectedPath === row.path ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'"
                  @click="selectedPath = row.path"
                >
                  <td class="py-2.5 pl-5 pr-3">
                    <button
                      type="button"
                      class="flex items-center gap-2.5 w-full min-h-11 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
                      :aria-pressed="selectedPath === row.path"
                    >
                      <span
                        class="size-2 rounded-full shrink-0"
                        :class="row.perf < 90 ? 'bg-[#F59E0B]' : 'bg-white/25'"
                        aria-hidden="true"
                      />
                      <span class="text-[#F2EFE8] truncate">{{ row.path }}</span>
                    </button>
                  </td>
                  <td class="py-2.5 px-3 text-right tabular-nums" :class="scoreTone(row.perf)">
                    {{ row.perf }}
                  </td>
                  <td class="py-2.5 px-3 text-right tabular-nums" :class="scoreTone(row.a11y)">
                    {{ row.a11y }}
                  </td>
                  <td class="py-2.5 px-3 text-right tabular-nums hidden sm:table-cell" :class="scoreTone(row.bp)">
                    {{ row.bp }}
                  </td>
                  <td class="py-2.5 px-3 text-right tabular-nums" :class="scoreTone(row.seo)">
                    {{ row.seo }}
                  </td>
                  <td class="py-2.5 pl-3 pr-5 text-right tabular-nums hidden sm:table-cell" :class="lcpTone(row.lcpMs)">
                    {{ row.lcp }}
                  </td>
                </tr>
              </tbody>
            </table>

            <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-t border-white/10 bg-[#090B10] text-xs text-[#A3A8B2]">
              <span class="font-mono">Illustrative mobile Lighthouse 13 Performance metrics</span>
              <button
                type="button"
                class="min-h-11 sm:min-h-9 inline-flex items-center font-mono text-[#34D399] hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
                @click="openInteractiveDemo"
              >
                Load static demo of unlighthouse.dev →
              </button>
            </div>
          </div>

          <!-- Selected route inspector -->
          <div class="lg:col-span-4 p-5 bg-[#090B10] flex flex-col justify-between gap-5">
            <div class="space-y-4">
              <div class="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <span class="font-mono text-sm font-semibold text-[#F2EFE8] truncate">{{ selectedRoute.path }}</span>
                <span
                  class="font-mono text-xs px-2 py-0.5 rounded-md tabular-nums bg-white/8"
                  :class="scoreTone(selectedRoute.perf)"
                >
                  Perf {{ selectedRoute.perf }}
                </span>
              </div>

              <dl class="grid grid-cols-3 gap-2 font-mono">
                <div class="p-2.5 rounded-lg bg-[#0D1016] border border-white/8">
                  <dt class="text-[11px] text-[#A3A8B2]">
                    LCP
                  </dt>
                  <dd class="mt-0.5 text-sm tabular-nums" :class="lcpTone(selectedRoute.lcpMs)">
                    {{ selectedRoute.lcp }}
                  </dd>
                </div>
                <div class="p-2.5 rounded-lg bg-[#0D1016] border border-white/8">
                  <dt class="text-[11px] text-[#A3A8B2]">
                    CLS
                  </dt>
                  <dd class="mt-0.5 text-sm tabular-nums" :class="clsTone(selectedRoute.clsNum)">
                    {{ selectedRoute.cls }}
                  </dd>
                </div>
                <div class="p-2.5 rounded-lg bg-[#0D1016] border border-white/8">
                  <dt class="text-[11px] text-[#A3A8B2]">
                    TBT
                  </dt>
                  <dd class="mt-0.5 text-sm tabular-nums" :class="tbtTone(selectedRoute.tbtMs)">
                    {{ selectedRoute.tbt }}
                  </dd>
                </div>
              </dl>

              <div class="space-y-1.5">
                <div class="text-sm font-semibold text-[#F2EFE8]">
                  {{ selectedRoute.findingTitle }}
                </div>
                <p class="text-sm text-[#A3A8B2] leading-relaxed">
                  {{ selectedRoute.findingDetail }}
                </p>
              </div>
            </div>

            <div class="pt-3 border-t border-white/10">
              <div class="font-mono text-xs text-[#A3A8B2] mb-1">
                Insights · mobile lab data
              </div>
              <p class="text-xs text-[#F2EFE8]/90 leading-relaxed">
                {{ selectedRoute.fixHint }}
              </p>
            </div>
          </div>
        </div>

        <!-- Mode B: Read-only static report iframe -->
        <div v-else class="block w-full h-[70vh] min-h-[520px] bg-[#0D1016]">
          <iframe
            ref="demoFrame"
            src="https://demo.unlighthouse.dev/"
            tabindex="0"
            class="block w-full h-full bg-[#0D1016] border-0"
            title="Unlighthouse v1 read-only static demo report"
          />
        </div>
      </div>
    </div>
  </section>
</template>
