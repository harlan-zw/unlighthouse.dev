<script setup lang="ts">
import { highlightCode } from '~~/shared/rangi'

interface CiPreset {
  id: 'budgets' | 'cwv' | 'dual'
  label: string
  command: string
  code: string
  failures: string[]
  success: string
}

const lighthouse = 'pnpm exec unlighthouse-ci --auditor local'
const performanceBudget = 80
const minScore = 0.9
const maxLcp = 2500
const maxRegression = 0.05

const presets: CiPreset[] = [
  {
    id: 'budgets',
    label: 'Budgets',
    command: `${lighthouse} --compare`,
    failures: [`Mobile Performance scored 74. The budget requires ${performanceBudget}.`],
    success: 'All category budgets passed.',
    code: `import { defineUnlighthouseConfig } from 'unlighthouse/config'

export default defineUnlighthouseConfig({
  site: 'https://example.com',
  scanner: {
    perfConcurrency: 'serial',
    exclude: ['/admin/*'],
  },
  ci: {
    budget: {
      performance: ${performanceBudget},
      accessibility: 95,
      seo: 95,
    },
  },
})`,
  },
  {
    id: 'cwv',
    label: 'Assertions',
    command: `${lighthouse} --reporter json`,
    failures: [
      `Performance scored 74. The minimum is ${minScore * 100}.`,
      `LCP reached 3180 ms. The limit is ${maxLcp} ms.`,
      `Performance dropped 20 points. The limit is ${maxRegression * 100}.`,
    ],
    success: 'All three assertions passed.',
    code: `import { defineUnlighthouseConfig } from 'unlighthouse/config'

export default defineUnlighthouseConfig({
  site: 'https://example.com',
  ci: {
    assertions: [
      { type: 'minScore', category: 'performance', value: ${minScore} },
      { type: 'maxNumericValue', metric: 'lcp', value: ${maxLcp} },
      { type: 'maxRegression', metric: 'performance', value: ${maxRegression} },
    ],
  },
})`,
  },
  {
    id: 'dual',
    label: 'Mobile + desktop',
    command: `${lighthouse} --device mobile,desktop --build-static`,
    failures: [`Mobile scored 74. The budget requires ${performanceBudget}. Desktop passed.`],
    success: 'Mobile and desktop passed the Performance budget.',
    code: `import { defineUnlighthouseConfig } from 'unlighthouse/config'

export default defineUnlighthouseConfig({
  site: 'https://example.com',
  scanner: {
    samples: 3,
  },
  ci: {
    budget: { performance: ${performanceBudget} },
  },
  retention: {
    maxScansPerSite: 30,
    keepCiBaselines: true,
  },
})`,
  },
]

const activePresetId = ref<CiPreset['id']>('budgets')
const activePreset = computed(() => presets.find(p => p.id === activePresetId.value) ?? presets[0]!)
const highlightedCode = computed(() => highlightCode(activePreset.value.code, 'ts'))
const highlightedCommand = computed(() => highlightCode(activePreset.value.command, 'bash'))

const prState = ref<'blocked' | 'verified'>('blocked')
const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer)
    clearTimeout(copyTimer)
})

watch(activePresetId, () => {
  copyStatus.value = 'idle'
})

async function copyCiCommand() {
  if (copyTimer)
    clearTimeout(copyTimer)
  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(activePreset.value.command)
    copyStatus.value = 'copied'
  }
  catch {
    copyStatus.value = 'failed'
  }
  copyTimer = setTimeout(() => {
    copyStatus.value = 'idle'
  }, 2000)
}
</script>

<template>
  <section class="bg-default px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
    <div class="max-w-[77rem] mx-auto">
      <div class="max-w-2xl mb-8">
        <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-highlighted">
          Stop score drops before they merge.
        </h2>
        <p class="mt-3 text-muted">
          Set a minimum score, and CI fails when a page drops below it.
          Install the beta with <code class="text-sm text-highlighted whitespace-nowrap">pnpm add -D unlighthouse@beta</code>.
        </p>
        <p class="mt-3 text-sm text-muted">
          These examples use <code class="whitespace-nowrap">--auditor local</code> to run full Lighthouse in Chrome.
          To compare scans, keep <code class="whitespace-nowrap">.unlighthouse/</code> between runs.
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <!-- Left: Dark Obsidian config instrument inset on White -->
        <div class="lg:col-span-6 rounded-2xl bg-[#0D1016] text-[#FAFAFA] border border-white/12 overflow-hidden flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0A0C11] border-b border-white/10">
              <div class="flex items-center gap-2 font-mono text-xs text-[#A3A8B2]">
                <UIcon name="i-vscode-icons-file-type-typescript" class="size-3.5 shrink-0" aria-hidden="true" />
                <span>unlighthouse.config.ts</span>
              </div>
              <div class="inline-flex rounded-lg bg-white/[0.05] p-0.5 border border-white/10" role="group" aria-label="Config presets">
                <button
                  v-for="preset in presets"
                  :key="preset.id"
                  type="button"
                  :aria-pressed="activePresetId === preset.id"
                  class="min-h-11 sm:min-h-9 px-2.5 py-1 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
                  :class="activePresetId === preset.id ? 'bg-[#FAFAFA] text-[#111316] font-semibold' : 'text-[#A3A8B2] hover:text-[#FAFAFA]'"
                  @click="activePresetId = preset.id"
                >
                  {{ preset.label }}
                </button>
              </div>
            </div>

            <!-- eslint-disable-next-line vue/no-v-html -->
            <pre class="p-5 font-mono text-xs sm:text-[13px] leading-relaxed text-[#FAFAFA]/92 overflow-x-auto [color-scheme:dark]"><code :class="highlightedCode.className" v-html="highlightedCode.html" /></pre>
          </div>

          <div class="px-4 py-2.5 bg-[#090B10] border-t border-white/10 flex items-center justify-between gap-3 [color-scheme:dark]">
            <code class="font-mono text-xs text-[#A3A8B2] text-balance min-w-0">
              <!-- eslint-disable-next-line vue/no-v-html -->
              <span class="text-[#34D399] select-none">$ </span><span :class="highlightedCommand.className" v-html="highlightedCommand.html" />
            </code>
            <button
              type="button"
              class="shrink-0 min-h-11 sm:min-h-9 font-mono text-xs px-3 py-1 rounded-full bg-white/8 hover:bg-white/15 text-[#FAFAFA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
              @click="copyCiCommand"
            >
              {{ copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy' }}
            </button>
          </div>
        </div>

        <!-- Right: White elevated PR comparison & exit status card -->
        <div class="lg:col-span-6 rounded-2xl bg-elevated border border-default overflow-hidden flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-default">
              <div class="flex items-center gap-2 font-mono text-xs">
                <span
                  class="size-2.5 rounded-full"
                  :class="prState === 'blocked' ? 'bg-[#F43F5E]' : 'bg-[#10B981]'"
                  aria-hidden="true"
                />
                <span class="font-semibold text-highlighted">
                  {{ prState === 'blocked' ? 'CI check failed' : 'CI check passed' }}
                </span>
                <span class="text-muted">
                  {{ prState === 'blocked' ? 'exit 1' : 'exit 0' }}
                </span>
              </div>

              <div class="inline-flex rounded-lg bg-muted p-0.5 border border-default" role="group" aria-label="Pull request state">
                <button
                  type="button"
                  :aria-pressed="prState === 'blocked'"
                  class="min-h-11 sm:min-h-9 px-3 py-1 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                  :class="prState === 'blocked' ? 'bg-(--ui-segmented-active-bg) text-highlighted font-semibold shadow-xs' : 'text-muted hover:text-highlighted'"
                  @click="prState = 'blocked'"
                >
                  Regressed
                </button>
                <button
                  type="button"
                  :aria-pressed="prState === 'verified'"
                  class="min-h-11 sm:min-h-9 px-3 py-1 rounded-md font-mono text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                  :class="prState === 'verified' ? 'bg-(--ui-segmented-active-bg) text-highlighted font-semibold shadow-xs' : 'text-muted hover:text-highlighted'"
                  @click="prState = 'verified'"
                >
                  Fixed
                </button>
              </div>
            </div>

            <div class="p-5 space-y-5">
              <div class="rounded-xl border border-default overflow-x-auto">
                <table class="w-full text-left border-collapse font-mono text-xs max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
                  <caption class="px-3 py-2 text-left text-muted">
                    Example Lighthouse results
                  </caption>
                  <thead>
                    <tr class="border-b border-default bg-muted/60 text-muted">
                      <th class="py-2.5 px-3 font-medium">
                        Route
                      </th>
                      <th class="py-2.5 px-3 font-medium">
                        Metric
                      </th>
                      <th class="py-2.5 px-3 font-medium text-right">
                        Before
                      </th>
                      <th class="py-2.5 px-3 font-medium text-right">
                        After
                      </th>
                      <th class="py-2.5 px-3 font-medium text-right">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-default tabular-nums">
                    <tr>
                      <td class="py-2.5 px-3 text-highlighted">
                        /pricing (mobile)
                      </td>
                      <td class="py-2.5 px-3 text-muted">
                        Performance
                      </td>
                      <td class="py-2.5 px-3 text-right text-muted">
                        94
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold" :class="prState === 'blocked' ? 'text-error' : 'text-highlighted'">
                        {{ prState === 'blocked' ? '74' : '95' }}
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold" :class="prState === 'blocked' ? 'text-error' : 'text-success'">
                        {{ prState === 'blocked' ? '-20' : '+1' }}
                      </td>
                    </tr>
                    <tr v-if="activePresetId === 'cwv'">
                      <td class="py-2.5 px-3 text-highlighted">
                        /pricing (mobile)
                      </td>
                      <td class="py-2.5 px-3 text-muted">
                        LCP
                      </td>
                      <td class="py-2.5 px-3 text-right text-muted">
                        1840ms
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold" :class="prState === 'blocked' ? 'text-error' : 'text-highlighted'">
                        {{ prState === 'blocked' ? '3180ms' : '1620ms' }}
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold" :class="prState === 'blocked' ? 'text-error' : 'text-success'">
                        {{ prState === 'blocked' ? '+1340ms' : '-220ms' }}
                      </td>
                    </tr>
                    <tr v-if="activePresetId === 'dual'">
                      <td class="py-2.5 px-3 text-highlighted">
                        /pricing (desktop)
                      </td>
                      <td class="py-2.5 px-3 text-muted">
                        Performance
                      </td>
                      <td class="py-2.5 px-3 text-right text-muted">
                        97
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold text-highlighted">
                        98
                      </td>
                      <td class="py-2.5 px-3 text-right font-semibold text-success">
                        +1
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div v-if="prState === 'blocked'" class="rounded-xl bg-[#090B10] border border-white/12 text-[#FAFAFA] p-4 font-mono text-xs space-y-1.5 leading-relaxed">
                <div v-for="failure in activePreset.failures" :key="failure" class="text-[#FB7185]">
                  ✖ {{ failure }}
                </div>
              </div>

              <div v-else class="rounded-xl bg-[#090B10] border border-white/12 text-[#FAFAFA] p-4 font-mono text-xs space-y-1 leading-relaxed">
                <div class="text-[#FB7185]">
                  - &lt;img src="/pricing-hero.webp" loading="lazy"&gt;
                </div>
                <div class="text-[#34D399]">
                  + &lt;img src="/pricing-hero.webp" fetchpriority="high"&gt;
                </div>
                <div class="pt-1.5 text-[#34D399]">
                  ✔ {{ activePreset.success }}
                </div>
              </div>
            </div>
          </div>

          <div class="px-5 py-2.5 border-t border-default flex flex-wrap items-center justify-between gap-x-4 text-sm">
            <NuxtLink
              to="/v1/integrations/ci"
              class="min-h-11 inline-flex items-center font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Read the CI guide
            </NuxtLink>
            <NuxtLink
              to="/github-action"
              class="min-h-11 inline-flex items-center font-semibold text-highlighted hover:text-primary underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Use the GitHub Action
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
