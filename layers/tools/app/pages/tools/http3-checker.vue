<script setup lang="ts">
import type { Http3CheckResponse } from '../../../server/api/tools/http3.post'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-network-4',
    ariaLabel: 'HTTP/3 Checker',
  },
})

const faqs = [
  {
    question: 'How does this tool check for HTTP/3 support?',
    answer: 'It fetches the target URL over HTTPS and parses the Alt-Svc response header. Servers advertise HTTP/3 availability by listing h3 or draft tokens such as h3-29 along with port and max-age (ma) values.',
  },
  {
    question: 'Why does HTTP/3 matter for web performance and Lighthouse?',
    answer: 'HTTP/3 runs over QUIC and UDP instead of TCP. It avoids TCP head-of-line blocking on lossy mobile networks and speeds up TLS handshakes, which can reduce connection setup time and TTFB.',
  },
  {
    question: 'What does the ma value in Alt-Svc mean?',
    answer: 'The ma parameter sets how many seconds a browser can cache the HTTP/3 advertisement. For example, ma=86400 allows the browser to reuse HTTP/3 for 24 hours.',
  },
  {
    question: 'Why does the checker also report Content-Encoding and HSTS?',
    answer: 'HTTP/3 requires TLS (HTTPS) and works alongside text compression (Brotli, Zstd, or Gzip) to shrink network transfer time. Checking compression and HSTS helps spot missing transport optimizations in one request.',
  },
  {
    question: 'Can a site support HTTP/3 without an Alt-Svc header?',
    answer: 'Yes. Browsers can also discover HTTP/3 via DNS HTTPS records even when Alt-Svc is omitted. Most CDNs including Cloudflare, Fastly, and CloudFront emit Alt-Svc headers by default.',
  },
]

useToolSeo({
  title: 'HTTP/3 Checker: Test Alt-Svc, QUIC, Compression, and CDN Headers',
  description: 'Test whether a website advertises HTTP/3 (h3) via Alt-Svc. Inspect advertised ports, max-age, Brotli or Zstd compression, HSTS, and CDN headers.',
  keywords: [
    'http3 test',
    'http3 checker',
    'http/3 test',
    'alt-svc checker',
    'quic test',
  ],
  faqs,
})

const { trackUse } = useToolTracking('http3-checker')

const urlInput = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const result = ref<Http3CheckResponse | null>(null)

useToolUrlSync(urlInput, {
  onReady: () => check(),
})

async function check() {
  const target = urlInput.value.trim()
  if (!target || loading.value)
    return

  loading.value = true
  error.value = null
  try {
    result.value = await $fetch<Http3CheckResponse>('/api/tools/http3', {
      method: 'POST',
      body: { url: target },
    })
    trackUse()
  }
  catch (err: any) {
    error.value = err?.data?.message || err?.message || 'Could not inspect HTTP/3 headers.'
    result.value = null
  }
  finally {
    loading.value = false
  }
}

function loadSample(sampleUrl: string) {
  urlInput.value = sampleUrl
  check()
}

function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null)
    return 'Not set'
  if (seconds >= 86400) {
    const days = Math.round((seconds / 86400) * 10) / 10
    return `${days}d (${seconds.toLocaleString()} s)`
  }
  if (seconds >= 3600) {
    const hours = Math.round((seconds / 3600) * 10) / 10
    return `${hours}h (${seconds.toLocaleString()} s)`
  }
  return `${seconds} s`
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="HTTP/3"
      accent="Checker"
      description="Inspect Alt-Svc HTTP/3 protocol advertisements, compression encoding, HTTPS redirect, and CDN headers."
      color="sky"
    />

    <ToolCard icon="i-carbon-network-4" title="HTTP/3 &amp; Transport Inspector" subtitle="Alt-Svc header check" color="sky" max-width="max-w-4xl">
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-3" @submit.prevent="check">
          <div class="flex flex-col sm:flex-row gap-3">
            <UInput
              v-model="urlInput"
              placeholder="https://example.com"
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
              Check HTTP/3
            </UButton>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Examples:</span>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1"
              :disabled="loading"
              @click="loadSample('https://unlighthouse.dev')"
            >
              unlighthouse.dev
            </button>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1"
              :disabled="loading"
              @click="loadSample('https://cloudflare.com')"
            >
              cloudflare.com
            </button>
          </div>
        </form>
      </div>

      <ToolError :error="error" />

      <div v-if="result" class="p-4 sm:p-6 space-y-6">
        <!-- Primary Status Banner -->
        <div
          class="rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          :class="result.altSvc.supportsHttp3
            ? 'border-emerald-500/30 bg-emerald-500/10'
            : 'border-amber-500/30 bg-amber-500/10'"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <UIcon
                :name="result.altSvc.supportsHttp3 ? 'i-carbon-checkmark-filled' : 'i-carbon-warning-filled'"
                class="size-5 shrink-0"
                :class="result.altSvc.supportsHttp3 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'"
                aria-hidden="true"
              />
              <h2 class="text-lg font-bold text-highlighted">
                {{ result.altSvc.supportsHttp3 ? 'HTTP/3 advertised via Alt-Svc' : 'HTTP/3 not advertised in Alt-Svc' }}
              </h2>
            </div>
            <p class="font-mono text-xs text-muted break-all">
              {{ result.finalUrl }} · HTTP {{ result.status }} · {{ result.durationMs }} ms
            </p>
          </div>

          <div v-if="result.altSvc.h3Protocols.length" class="flex flex-wrap gap-1.5">
            <UBadge
              v-for="proto in result.altSvc.h3Protocols"
              :key="proto"
              color="success"
              variant="subtle"
              size="md"
            >
              {{ proto }}
            </UBadge>
          </div>
        </div>

        <!-- Diagnostic Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <!-- Alt-Svc Details -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <h3 class="text-sm font-semibold text-highlighted">
              Alt-Svc Advertisement
            </h3>
            <div v-if="result.altSvc.entries.length" class="space-y-2">
              <div
                v-for="entry in result.altSvc.entries"
                :key="`${entry.protocol}-${entry.authority}`"
                class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs font-mono"
              >
                <span class="font-semibold text-highlighted">
                  {{ entry.protocol }}="{{ entry.authority }}"
                </span>
                <span class="text-muted tabular-nums">
                  ma={{ formatDurationSeconds(entry.maxAge) }}
                </span>
              </div>
            </div>
            <p v-else-if="result.altSvc.isClear" class="text-xs text-muted">
              Server returned <code class="font-mono">Alt-Svc: clear</code>, which clears cached alternative services.
            </p>
            <p v-else class="text-xs text-muted">
              No <code class="font-mono">Alt-Svc</code> header was present on the final response.
            </p>
            <div v-if="result.altSvc.raw" class="pt-2 border-t border-default">
              <span class="text-[11px] text-muted block">Raw header</span>
              <code class="font-mono text-xs text-default break-all">{{ result.altSvc.raw }}</code>
            </div>
          </div>

          <!-- Compression -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <h3 class="text-sm font-semibold text-highlighted">
              Text Compression
            </h3>
            <div class="flex flex-wrap gap-1.5">
              <UBadge :color="result.compression.supportsBrotli ? 'success' : 'neutral'" variant="subtle" size="sm">
                br (Brotli)
              </UBadge>
              <UBadge :color="result.compression.supportsZstd ? 'success' : 'neutral'" variant="subtle" size="sm">
                zstd
              </UBadge>
              <UBadge :color="result.compression.supportsGzip ? 'info' : 'neutral'" variant="subtle" size="sm">
                gzip
              </UBadge>
            </div>
            <dl class="space-y-1.5 text-xs">
              <div>
                <dt class="text-muted">
                  Content-Encoding
                </dt>
                <dd class="font-mono text-default">
                  {{ result.compression.contentEncoding || 'Not reported on response' }}
                </dd>
              </div>
              <div v-if="result.compression.vary">
                <dt class="text-muted">
                  Vary
                </dt>
                <dd class="font-mono text-default break-all">
                  {{ result.compression.vary }}
                </dd>
              </div>
            </dl>
          </div>

          <!-- HTTPS & HSTS -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <h3 class="text-sm font-semibold text-highlighted">
              HTTPS &amp; HSTS
            </h3>
            <div class="flex flex-wrap gap-1.5">
              <UBadge :color="result.https.isHttps ? 'success' : 'error'" variant="subtle" size="sm">
                {{ result.https.isHttps ? 'HTTPS active' : 'Plain HTTP' }}
              </UBadge>
              <UBadge v-if="result.https.redirectedToHttps" color="success" variant="outline" size="sm">
                Redirected from HTTP
              </UBadge>
              <UBadge :color="result.https.hsts ? 'success' : 'warning'" variant="subtle" size="sm">
                {{ result.https.hsts ? 'HSTS enabled' : 'No HSTS header' }}
              </UBadge>
            </div>
            <dl class="space-y-1.5 text-xs">
              <div>
                <dt class="text-muted">
                  HSTS max-age
                </dt>
                <dd class="font-mono text-default tabular-nums">
                  {{ formatDurationSeconds(result.https.hstsMaxAge) }}
                </dd>
              </div>
              <div v-if="result.https.hsts">
                <dt class="text-muted">
                  Strict-Transport-Security
                </dt>
                <dd class="font-mono text-default break-all">
                  {{ result.https.hsts }}
                </dd>
              </div>
            </dl>
          </div>

          <!-- CDN & Server -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <h3 class="text-sm font-semibold text-highlighted">
              Server &amp; Edge CDN
            </h3>
            <dl class="space-y-2 text-xs">
              <div>
                <dt class="text-muted">
                  Detected CDN
                </dt>
                <dd class="font-semibold text-highlighted text-sm mt-0.5">
                  {{ result.cdn.provider || 'Not detected from headers' }}
                </dd>
              </div>
              <div>
                <dt class="text-muted">
                  Server header
                </dt>
                <dd class="font-mono text-default">
                  {{ result.cdn.server || 'Not set' }}
                </dd>
              </div>
              <div v-if="result.cdn.rayId">
                <dt class="text-muted">
                  Edge trace ID
                </dt>
                <dd class="font-mono text-default break-all">
                  {{ result.cdn.rayId }}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-network-4"
        message="Enter a URL to check HTTP/3 support"
        hint="Parses Alt-Svc protocol entries, Content-Encoding compression, HTTPS HSTS, and CDN headers."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback tool-id="http3-checker" :ready="!!result" :context="{ supportsHttp3: result?.altSvc.supportsHttp3 ?? false }" />
        <ToolFaq :faqs="faqs" color="sky" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted mb-2">
            Audit network transport and compression across every page
          </h2>
          <p class="text-sm sm:text-base text-muted mb-5 max-w-2xl">
            Run Unlighthouse to check HTTPS, server response time, and text compression audits on your whole site.
          </p>
          <div class="rounded-lg bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] border border-default p-4 mb-5 font-mono text-sm overflow-x-auto">
            <span class="text-emerald-400 font-bold">$</span>
            <span class="text-[var(--ul-chalk)]"> npx unlighthouse@beta</span>
            <span class="text-amber-400"> --site</span>
            <span class="text-sky-400"> example.com</span>
          </div>
          <div class="flex flex-wrap gap-3">
            <UButton to="/learn-lighthouse/lcp/slow-server-response" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
              Fix slow server response
            </UButton>
            <UButton to="/learn-lighthouse/best-practices/is-on-https" variant="outline" color="neutral" size="lg" class="min-h-11">
              HTTPS audit guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
