<script setup lang="ts">
import type { RedirectHopRecord, RedirectTraceResult } from '../../../server/utils/http-inspect'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-direction-fork',
    ariaLabel: 'Redirect Checker',
  },
})

const faqs = [
  {
    question: 'Why do redirect chains hurt Lighthouse performance?',
    answer: 'Every redirect hop adds an extra network round trip before the browser receives HTML. Lighthouse flags chains with multiple hops under Avoid multiple page redirects because they delay FCP and LCP.',
  },
  {
    question: 'What is the difference between 301, 302, 307, and 308 redirects?',
    answer: '301 and 308 are permanent redirects that signal search engines to consolidate indexing at the target URL. 302 and 307 are temporary redirects. 307 and 308 preserve the original HTTP method.',
  },
  {
    question: 'How does this tool detect redirect loops?',
    answer: 'The tracer records each visited URL up to 10 hops. If a Location header resolves to a URL already seen in the chain, tracing stops and marks the loop target.',
  },
  {
    question: 'How can I test an HTTP to HTTPS redirect?',
    answer: 'Include the http:// prefix in the input, such as http://example.com. The checker keeps your scheme so you can confirm whether HTTP upgrades directly to HTTPS in one hop.',
  },
  {
    question: 'Why does the checker inspect X-Robots-Tag, Canonical, and HSTS?',
    answer: 'Intermediate hops can carry X-Robots-Tag or HSTS headers that affect crawling and browser security. Checking the final canonical header or link tag confirms the destination matches your preferred URL.',
  },
]

useToolSeo({
  title: 'Redirect Checker: Trace HTTP Redirect Chains and Loops',
  description: 'Trace up to 10 HTTP redirect hops with status codes (301, 302, 307, 308), hop latency, loop detection, HSTS, X-Robots-Tag, and canonical headers.',
  keywords: [
    'redirect checker',
    'http redirect checker',
    'redirect chain checker',
    '301 redirect checker',
    'redirect loop checker',
  ],
  faqs,
})

const { trackUse } = useToolTracking('redirect-checker')

const urlInput = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const result = ref<RedirectTraceResult | null>(null)
const copiedJson = ref(false)

useToolUrlSync(urlInput, {
  onReady: () => trace(),
})

async function trace() {
  const target = urlInput.value.trim()
  if (!target || loading.value)
    return

  loading.value = true
  error.value = null
  try {
    result.value = await $fetch<RedirectTraceResult>('/api/tools/redirect-chain', {
      method: 'POST',
      body: { url: target },
    })
    trackUse()
  }
  catch (err: any) {
    error.value = err?.data?.message || err?.message || 'Could not trace redirect chain.'
    result.value = null
  }
  finally {
    loading.value = false
  }
}

function loadSample(sampleUrl: string) {
  urlInput.value = sampleUrl
  trace()
}

const verdict = computed(() => {
  const r = result.value
  if (!r)
    return null
  if (r.loopDetected)
    return { label: 'Redirect loop detected', color: 'error' as const }
  if (r.blockedHop)
    return { label: 'Blocked redirect destination', color: 'error' as const }
  if (r.hasHttpsDowngrade)
    return { label: 'HTTPS downgrade detected', color: 'error' as const }
  if (r.maxHopsReached)
    return { label: 'Max 10 hops reached', color: 'warning' as const }
  if (r.redirectCount > 1)
    return { label: `Multiple redirects (${r.redirectCount} hops)`, color: 'warning' as const }
  if (r.redirectCount === 1)
    return { label: 'Single redirect', color: 'info' as const }
  if (r.finalStatus && r.finalStatus >= 400)
    return { label: `HTTP ${r.finalStatus} error`, color: 'error' as const }
  return { label: 'Direct response (no redirects)', color: 'success' as const }
})

function statusColor(status: number): 'success' | 'info' | 'warning' | 'error' {
  if (status >= 200 && status < 300)
    return 'success'
  if (status >= 300 && status < 400) {
    return status === 302 || status === 307
      ? 'warning'
      : 'info'
  }
  if (status >= 400 && status < 500)
    return 'warning'
  return 'error'
}

function hopHasHeaders(hop: RedirectHopRecord): boolean {
  return Boolean(
    hop.headers.xRobotsTag
    || hop.headers.canonical
    || hop.headers.strictTransportSecurity
    || hop.headers.cacheControl,
  )
}

async function copyJson() {
  if (!result.value || !import.meta.client)
    return
  await navigator.clipboard.writeText(JSON.stringify(result.value, null, 2))
  copiedJson.value = true
  setTimeout(() => {
    copiedJson.value = false
  }, 2000)
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Redirect"
      accent="Checker"
      description="Trace redirect hops, status codes, wasted latency, loops, and response headers."
      color="sky"
    />

    <ToolCard icon="i-carbon-direction-fork" title="HTTP Redirect Chain Tracer" subtitle="Max 10 hops" color="sky" max-width="max-w-5xl">
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-3" @submit.prevent="trace">
          <div class="flex flex-col sm:flex-row gap-3">
            <UInput
              v-model="urlInput"
              placeholder="http://example.com or https://www.example.com"
              size="lg"
              icon="i-carbon-earth"
              class="flex-1"
              :disabled="loading"
            />
            <UButton
              type="submit"
              size="lg"
              color="primary"
              :loading="loading"
              :disabled="!urlInput.trim() || loading"
              class="min-h-11 justify-center"
            >
              Trace Redirects
            </UButton>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Examples:</span>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1"
              :disabled="loading"
              @click="loadSample('http://unlighthouse.dev')"
            >
              http://unlighthouse.dev
            </button>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1"
              :disabled="loading"
              @click="loadSample('http://github.com')"
            >
              http://github.com
            </button>
          </div>
        </form>
      </div>

      <ToolError :error="error" />

      <div v-if="result" class="p-4 sm:p-6 space-y-6">
        <!-- Summary Header -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <UBadge v-if="verdict" :color="verdict.color" variant="subtle" size="md">
              {{ verdict.label }}
            </UBadge>
            <UBadge v-if="result.hasHttpToHttpsUpgrade" color="success" variant="outline" size="sm">
              HTTP to HTTPS upgrade
            </UBadge>
            <UBadge v-if="result.hasTemporaryRedirect" color="warning" variant="outline" size="sm">
              Temporary redirect
            </UBadge>
          </div>
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            :icon="copiedJson ? 'i-carbon-checkmark' : 'i-carbon-copy'"
            class="min-h-11"
            @click="copyJson"
          >
            {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
          </UButton>
        </div>

        <!-- Summary Metrics -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="rounded-lg border border-default bg-default p-3">
            <div class="text-xs text-muted">
              Redirect hops
            </div>
            <div class="mt-1 text-xl font-bold font-mono text-highlighted tabular-nums">
              {{ result.redirectCount }}
            </div>
          </div>
          <div class="rounded-lg border border-default bg-default p-3">
            <div class="text-xs text-muted">
              Wasted redirect latency
            </div>
            <div
              class="mt-1 text-xl font-bold font-mono tabular-nums"
              :class="result.wastedRedirectMs > 300 ? 'text-amber-700 dark:text-amber-400' : 'text-highlighted'"
            >
              {{ result.wastedRedirectMs }} ms
            </div>
          </div>
          <div class="rounded-lg border border-default bg-default p-3">
            <div class="text-xs text-muted">
              Total chain time
            </div>
            <div class="mt-1 text-xl font-bold font-mono text-highlighted tabular-nums">
              {{ result.totalDurationMs }} ms
            </div>
          </div>
          <div class="rounded-lg border border-default bg-default p-3">
            <div class="text-xs text-muted">
              Final status
            </div>
            <div class="mt-1 text-xl font-bold font-mono text-highlighted tabular-nums">
              {{ result.finalStatus ?? 'None' }}
            </div>
          </div>
        </div>

        <!-- Alerts for Loops / Multiple Redirects / Blocked Targets -->
        <UAlert
          v-if="result.loopDetected"
          color="error"
          variant="subtle"
          icon="i-carbon-warning-alt"
          title="Redirect loop detected"
          :description="`The chain points back to ${result.loopTarget}, which was already requested.`"
        />

        <UAlert
          v-else-if="result.blockedHop"
          color="error"
          variant="subtle"
          icon="i-carbon-security"
          title="Stopped at non-public redirect target"
          :description="`${result.blockedHop.url}: ${result.blockedHop.reason}`"
        />

        <UAlert
          v-else-if="result.redirectCount > 1"
          color="warning"
          variant="subtle"
          icon="i-carbon-warning"
          title="Lighthouse flags multiple redirects"
          :description="`This chain spent ${result.wastedRedirectMs} ms across ${result.redirectCount} redirects before returning content. Point links directly to the final destination.`"
        />

        <!-- Visual Hop-by-Hop Timeline -->
        <ol class="space-y-0">
          <li
            v-for="(hop, idx) in result.hops"
            :key="`${hop.index}-${hop.url}`"
            class="relative pl-10 pb-6 last:pb-0"
          >
            <!-- Vertical connector -->
            <span
              v-if="idx < result.hops.length - 1"
              class="absolute left-[15px] top-8 bottom-0 w-px bg-accented"
              aria-hidden="true"
            />
            <!-- Step number -->
            <span
              class="absolute left-0 top-0.5 flex size-8 items-center justify-center rounded-full border border-default bg-default font-mono text-xs font-bold text-highlighted tabular-nums"
            >
              {{ hop.index }}
            </span>

            <div class="rounded-xl border border-default bg-default p-4 space-y-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <UBadge :color="statusColor(hop.status)" variant="subtle" size="sm" class="tabular-nums">
                  {{ hop.status }}{{ hop.statusText ? ` ${hop.statusText}` : '' }}
                </UBadge>
                <span class="font-mono text-xs text-muted tabular-nums">
                  {{ hop.durationMs }} ms
                </span>
                <UBadge v-if="hop.isHttpToHttps" color="success" variant="outline" size="xs">
                  HTTP to HTTPS
                </UBadge>
                <UBadge v-if="hop.isHttpsDowngrade" color="error" variant="outline" size="xs">
                  HTTPS downgrade
                </UBadge>
                <span v-if="!hop.isRedirect" class="ml-auto font-mono text-xs text-emerald-700 dark:text-emerald-400">
                  Final destination
                </span>
              </div>

              <div class="font-mono text-sm text-highlighted break-all">
                {{ hop.url }}
              </div>

              <div v-if="hop.location" class="flex items-start gap-2 text-xs text-muted font-mono">
                <UIcon name="i-carbon-arrow-right" class="size-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span class="break-all">location: {{ hop.location }}</span>
              </div>

              <dl v-if="hopHasHeaders(hop)" class="pt-2 border-t border-default grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div v-if="hop.headers.canonical">
                  <dt class="text-muted">
                    Canonical
                  </dt>
                  <dd class="font-mono text-default break-all">
                    {{ hop.headers.canonical }}
                  </dd>
                </div>
                <div v-if="hop.headers.xRobotsTag">
                  <dt class="text-muted">
                    X-Robots-Tag
                  </dt>
                  <dd class="font-mono text-default break-all">
                    {{ hop.headers.xRobotsTag }}
                  </dd>
                </div>
                <div v-if="hop.headers.strictTransportSecurity">
                  <dt class="text-muted">
                    Strict-Transport-Security
                  </dt>
                  <dd class="font-mono text-default break-all">
                    {{ hop.headers.strictTransportSecurity }}
                  </dd>
                </div>
                <div v-if="hop.headers.cacheControl">
                  <dt class="text-muted">
                    Cache-Control
                  </dt>
                  <dd class="font-mono text-default break-all">
                    {{ hop.headers.cacheControl }}
                  </dd>
                </div>
              </dl>
            </div>
          </li>
        </ol>
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-direction-fork"
        message="Enter a URL to trace its redirect chain"
        hint="Inspects up to 10 hops, detects loops, and reports HSTS, X-Robots-Tag, and canonical headers."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback tool-id="redirect-checker" :ready="!!result" :context="{ redirectCount: result?.redirectCount ?? 0, loopDetected: result?.loopDetected ?? false }" />
        <ToolFaq :faqs="faqs" color="sky" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted mb-2">
            Find redirect chains across your entire site
          </h2>
          <p class="text-sm sm:text-base text-muted mb-5 max-w-2xl">
            Run Lighthouse across every route with Unlighthouse to catch Avoid multiple page redirects before deploy.
          </p>
          <div class="rounded-lg bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] border border-default p-4 mb-5 font-mono text-sm overflow-x-auto">
            <span class="text-emerald-400 font-bold">$</span>
            <span class="text-[var(--ul-chalk)]"> npx unlighthouse@beta</span>
            <span class="text-amber-400"> --site</span>
            <span class="text-sky-400"> example.com</span>
          </div>
          <div class="flex flex-wrap gap-3">
            <UButton to="/learn-lighthouse/lcp/redirects" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
              Fix multiple redirects in Lighthouse
            </UButton>
            <UButton to="/learn-lighthouse/best-practices/redirects-http" variant="outline" color="neutral" size="lg" class="min-h-11">
              HTTP to HTTPS guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
