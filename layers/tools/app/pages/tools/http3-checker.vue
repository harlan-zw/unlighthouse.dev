<script setup lang="ts">
import type { Http3CheckResponse } from '../../../server/api/tools/http3.post'
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import { useClipboard } from '@vueuse/core'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-network-4',
    ariaLabel: 'HTTP/3 Checker',
  },
})

const faqs = [
  {
    question: 'Does an Alt-Svc or DNS HTTPS match prove my browser uses HTTP/3?',
    answer: 'No. This check reads both the Alt-Svc response header and DNS HTTPS (type 65) ALPN records. A match confirms the server advertises HTTP/3, while actual negotiation still requires reachable UDP port 443. Run curl --http3-only -I or open Chrome DevTools Network (Protocol column) to confirm h3.',
  },
  {
    question: 'Why can a site fall back to HTTP/2 even when HTTP/3 is advertised?',
    answer: 'Corporate firewalls, VPNs, and some ISPs block or throttle UDP port 443. When the QUIC handshake times out, browsers fall back to HTTP/2 over TCP automatically.',
  },
  {
    question: 'What do Alt-Svc: clear and HSTS max-age=0 mean?',
    answer: 'Alt-Svc: clear tells browsers to discard cached alternative services for that origin. Strict-Transport-Security: max-age=0 clears the cached HTTPS policy and disables HSTS enforcement.',
  },
  {
    question: 'Can a site negotiate HTTP/3 without an Alt-Svc header?',
    answer: 'Yes. Modern browsers check DNS HTTPS (SVCB) records for alpn=h3 before the first connection. That is why this checker inspects both DNS HTTPS records and Alt-Svc headers.',
  },
]

useToolSeo({
  title: 'HTTP/3 Checker: Inspect Alt-Svc, DNS HTTPS, Compression, and HSTS',
  description: 'Check whether a server advertises HTTP/3 (h3) in Alt-Svc headers or DNS HTTPS/SVCB records, plus Brotli or Zstd compression, HSTS max-age, and CDN headers.',
  keywords: [
    'http3 checker',
    'alt-svc checker',
    'http/3 test',
    'quic alt-svc',
    'dns https record h3',
  ],
  faqs,
})

const { trackUse } = useToolTracking('http3-checker')
const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const urlInput = ref('')
const loading = ref(false)
const startedAt = ref<number | null>(null)
const error = ref<string | null>(null)
const result = ref<Http3CheckResponse | null>(null)
const copiedKey = ref<string | null>(null)

type ProviderTab = 'cloudflare' | 'nginx' | 'caddy' | 'vercel-fastly'
const activeProviderTab = ref<ProviderTab>('cloudflare')

const providerTabs: Array<{ id: ProviderTab, label: string }> = [
  { id: 'cloudflare', label: 'Cloudflare' },
  { id: 'nginx', label: 'Nginx' },
  { id: 'caddy', label: 'Caddy' },
  { id: 'vercel-fastly', label: 'Vercel / Fastly' },
]

const nextLinks: ToolNextLinkItem[] = [
  {
    id: 'ttfb-checker',
    label: 'TTFB Checker',
    to: '/tools/ttfb-checker',
    icon: 'i-carbon-timer',
  },
  {
    id: 'redirect-checker',
    label: 'Redirect Checker',
    to: '/tools/redirect-checker',
    icon: 'i-carbon-direction-fork',
  },
  {
    id: 'cwv-checker',
    label: 'Core Web Vitals',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-checkmark-outline',
  },
  {
    id: 'http-status-checker',
    label: 'HTTP Status Checker',
    to: '/tools/http-status-checker',
    icon: 'i-carbon-http',
  },
]

useToolUrlSync(urlInput, {
  onReady: () => check(),
})

function inferProviderTab(res: Http3CheckResponse): ProviderTab {
  const provider = (res.cdn.provider || '').toLowerCase()
  const server = (res.cdn.server || '').toLowerCase()
  if (provider.includes('cloudflare'))
    return 'cloudflare'
  if (provider.includes('vercel') || provider.includes('fastly'))
    return 'vercel-fastly'
  if (server.includes('caddy'))
    return 'caddy'
  if (server.includes('nginx'))
    return 'nginx'
  return 'cloudflare'
}

async function check() {
  const target = urlInput.value.trim()
  if (!target || loading.value)
    return

  loading.value = true
  startedAt.value = Date.now()
  error.value = null
  try {
    const data = await $fetch<Http3CheckResponse>('/api/tools/http3', {
      method: 'POST',
      body: { url: target },
    })
    result.value = data
    activeProviderTab.value = inferProviderTab(data)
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

const supportsHttp3 = computed(() => {
  const r = result.value
  if (!r)
    return false
  return Boolean(r.altSvc.supportsHttp3 || r.dnsHttps?.advertisesH3)
})

const bannerHeadline = computed(() => {
  const r = result.value
  if (!r)
    return ''
  const viaAltSvc = r.altSvc.supportsHttp3
  const viaDns = Boolean(r.dnsHttps?.advertisesH3)
  if (viaAltSvc && viaDns)
    return 'HTTP/3 advertised via Alt-Svc and DNS HTTPS'
  if (viaAltSvc)
    return 'HTTP/3 advertised via Alt-Svc'
  if (viaDns)
    return 'HTTP/3 advertised via DNS HTTPS record'
  return 'HTTP/3 not advertised in Alt-Svc or DNS HTTPS'
})

const advertisedH3Badges = computed(() => {
  const r = result.value
  if (!r)
    return []
  const badges = new Set<string>(r.altSvc.h3Protocols)
  if (r.dnsHttps?.alpn) {
    for (const proto of r.dnsHttps.alpn) {
      if (/^h3/i.test(proto))
        badges.add(proto)
    }
  }
  return Array.from(badges)
})

function quoteShellArg(value: string): string {
  return `'${value.replace(/'/g, '\'\\\'\'')}'`
}

const curlVerifyCommand = computed(() => {
  const url = result.value?.finalUrl
  if (!url)
    return ''
  return `curl --http3-only -I --globoff ${quoteShellArg(url)}`
})

const providerFixGuides: Record<ProviderTab, { summary: string, snippet: string }> = {
  'cloudflare': {
    summary: 'In the Cloudflare dashboard, open Speed -> Optimization -> Protocol Optimization (or Network) and enable HTTP/3 (with QUIC). Cloudflare automatically emits Alt-Svc and DNS HTTPS ALPN records.',
    snippet: [
      '# Cloudflare API: enable HTTP/3 for a zone',
      'curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/settings/http3" \\',
      '  -H "Authorization: Bearer $CF_API_TOKEN" \\',
      '  -H "Content-Type: application/json" \\',
      '  --data \'{"value":"on"}\'',
    ].join('\n'),
  },
  'nginx': {
    summary: 'Requires Nginx 1.25+ compiled with --with-http_v3_module and open UDP port 443 on your firewall.',
    snippet: [
      'server {',
      '  listen 443 quic reuseport;',
      '  listen 443 ssl;',
      '  http2 on;',
      '  http3 on;',
      '  ssl_protocols TLSv1.3;',
      '  add_header Alt-Svc \'h3=":443"; ma=86400\' always;',
      '}',
    ].join('\n'),
  },
  'caddy': {
    summary: 'Caddy enables HTTP/3 automatically on HTTPS sites. Ensure UDP port 443 is open and servers.protocols includes h3.',
    snippet: [
      '{',
      '  servers {',
      '    protocols h1 h2 h3',
      '  }',
      '}',
      '',
      'example.com {',
      '  reverse_proxy localhost:3000',
      '}',
    ].join('\n'),
  },
  'vercel-fastly': {
    summary: 'Vercel enables HTTP/3 automatically on edge domains when DNS points cleanly via ALIAS/CNAME. On Fastly, enable HTTP/3 & QUIC on your TLS configuration.',
    snippet: [
      '# Fastly: verify your TLS configuration supports HTTP/3 (QUIC)',
      '# Dashboard -> Security -> TLS management -> Configurations -> Enable HTTP/3',
      '# Then confirm DNS HTTPS records and Alt-Svc propagation:',
      'dig +short HTTPS example.com',
    ].join('\n'),
  },
}

const markdownSummary = computed(() => {
  const r = result.value
  if (!r)
    return ''
  return [
    `## HTTP/3 Check: ${r.finalUrl}`,
    `- Status: HTTP ${r.status} (${r.durationMs} ms)`,
    `- HTTP/3 detected: ${supportsHttp3.value ? 'Yes' : 'No'}`,
    `- Alt-Svc: ${r.altSvc.raw || 'Not set'}`,
    `- DNS HTTPS record: ${r.dnsHttps?.checked
      ? (r.dnsHttps.hasHttpsRecord
          ? `Yes (ALPN: ${r.dnsHttps.alpn.join(', ') || 'none'})`
          : 'No')
      : 'Not checked'}`,
    `- Compression: ${r.compression.contentEncoding || 'None'}`,
    `- HSTS: ${r.https.hstsStatus}`,
    `- CDN: ${r.cdn.provider || 'Not detected'}`,
  ].join('\n')
})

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

const hstsBadge = computed(() => {
  const status = result.value?.https.hstsStatus
  if (status === 'enabled')
    return { color: 'success' as const, label: 'HSTS enabled', note: null }
  if (status === 'disabled')
    return { color: 'warning' as const, label: 'HSTS disabled (max-age=0)', note: 'max-age=0 instructs browsers to clear HSTS for this host.' }
  if (status === 'ignored-http')
    return { color: 'warning' as const, label: 'HSTS ignored over HTTP', note: 'Browsers ignore Strict-Transport-Security on plain HTTP responses.' }
  if (status === 'invalid')
    return { color: 'warning' as const, label: 'Invalid HSTS header', note: 'Header is present without a valid numeric max-age directive.' }
  return { color: 'warning' as const, label: 'No HSTS header', note: null }
})

const dnsHttpsBadge = computed(() => {
  const dns = result.value?.dnsHttps
  if (!dns || !dns.checked)
    return { color: 'neutral' as const, label: 'Lookup unavailable' }
  if (dns.advertisesH3)
    return { color: 'success' as const, label: 'h3 advertised in DNS' }
  if (dns.hasHttpsRecord)
    return { color: 'warning' as const, label: 'HTTPS record without h3' }
  return { color: 'neutral' as const, label: 'No HTTPS record' }
})

async function copyText(key: string, value: string) {
  if (!import.meta.client || !value)
    return
  try {
    await copyToClipboard(value)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key)
        copiedKey.value = null
    }, 2000)
  }
  catch (err) {
    console.warn('[http3-checker] Failed to copy snippet', err)
    toast.add({
      title: 'Could not copy snippet',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="HTTP/3"
      accent="Checker"
      description="Inspect Alt-Svc headers, DNS HTTPS (SVCB) records, text compression, HTTPS, HSTS policy, and CDN headers."
      color="sky"
    />

    <ToolCard icon="i-carbon-network-4" title="Alt-Svc &amp; Transport Inspector" subtitle="Header + DNS HTTPS check" color="sky" max-width="max-w-4xl">
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-3" @submit.prevent="check">
          <div class="flex flex-col sm:flex-row gap-3">
            <UInput
              v-model="urlInput"
              placeholder="https://example.com"
              size="lg"
              icon="i-carbon-globe"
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
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1 cursor-pointer"
              :disabled="loading"
              @click="loadSample('https://unlighthouse.dev')"
            >
              unlighthouse.dev
            </button>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1 cursor-pointer"
              :disabled="loading"
              @click="loadSample('https://cloudflare.com')"
            >
              cloudflare.com
            </button>
          </div>
        </form>
      </div>

      <ToolLoadingPill
        v-if="loading"
        message="Inspecting Alt-Svc headers and DNS HTTPS records..."
        color="sky"
        :started-at="startedAt ?? undefined"
      />

      <ToolError :error="error" />

      <div v-if="result && !loading" class="p-4 sm:p-6 space-y-6">
        <!-- Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <NuxtLink
              v-if="result.redirectCount > 0"
              :to="{ path: '/tools/redirect-checker', query: { url: result.requestedUrl } }"
              class="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/15"
            >
              <UIcon name="i-carbon-direction-fork" class="size-3.5" aria-hidden="true" />
              Followed {{ result.redirectCount }} {{ result.redirectCount === 1 ? 'redirect' : 'redirects' }} (inspect chain)
            </NuxtLink>
          </div>
          <ToolActionBar
            :json-data="result"
            json-filename="http3-check.json"
            :markdown="markdownSummary"
            markdown-label="Copy summary"
          />
        </div>

        <!-- Primary Status Banner -->
        <div
          class="rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          :class="supportsHttp3
            ? 'border-emerald-500/30 bg-emerald-500/10'
            : 'border-amber-500/30 bg-amber-500/10'"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <UIcon
                :name="supportsHttp3 ? 'i-carbon-checkmark-filled' : 'i-carbon-warning-filled'"
                class="size-5 shrink-0"
                :class="supportsHttp3 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'"
                aria-hidden="true"
              />
              <h2 class="text-lg font-bold text-highlighted">
                {{ bannerHeadline }}
              </h2>
            </div>
            <p class="font-mono text-xs text-muted break-all">
              {{ result.finalUrl }} · HTTP {{ result.status }} · {{ result.durationMs }} ms
            </p>
          </div>

          <div v-if="advertisedH3Badges.length" class="flex flex-wrap gap-1.5">
            <UBadge
              v-for="proto in advertisedH3Badges"
              :key="proto"
              color="success"
              variant="subtle"
              size="md"
            >
              {{ proto }}
            </UBadge>
          </div>
        </div>

        <!-- Local QUIC Verification Command -->
        <div class="rounded-xl border border-default bg-default p-4 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-highlighted">
                Verify real QUIC negotiation locally
              </h3>
              <p class="text-xs text-muted">
                Test UDP port 443 directly from your terminal with curl 8+ built with HTTP/3 support.
              </p>
            </div>
            <UButton
              type="button"
              size="xs"
              color="neutral"
              variant="outline"
              :icon="copiedKey === 'curl-h3' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              class="min-h-11 sm:min-h-8 cursor-pointer"
              @click="copyText('curl-h3', curlVerifyCommand)"
            >
              {{ copiedKey === 'curl-h3' ? 'Copied' : 'Copy cURL' }}
            </UButton>
          </div>
          <div class="rounded-lg border border-default bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] px-3.5 py-2.5 overflow-x-auto">
            <code class="font-mono text-xs sm:text-sm text-[var(--ul-chalk)] whitespace-nowrap">{{ curlVerifyCommand }}</code>
          </div>
        </div>

        <!-- CDN-aware Config Fix Snippets when HTTP/3 is not detected -->
        <div v-if="!supportsHttp3" class="rounded-xl border border-amber-500/30 bg-default p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-highlighted flex items-center gap-2">
                <UIcon name="i-carbon-settings-adjust" class="size-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                How to enable HTTP/3
                <UBadge v-if="result.cdn.provider" color="info" variant="subtle" size="xs">
                  Detected: {{ result.cdn.provider }}
                </UBadge>
              </h3>
              <p class="text-xs text-muted mt-0.5">
                {{ providerFixGuides[activeProviderTab].summary }}
              </p>
            </div>
            <UButton
              type="button"
              size="xs"
              color="primary"
              variant="soft"
              :icon="copiedKey === `fix-${activeProviderTab}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              class="min-h-11 sm:min-h-8 cursor-pointer"
              @click="copyText(`fix-${activeProviderTab}`, providerFixGuides[activeProviderTab].snippet)"
            >
              {{ copiedKey === `fix-${activeProviderTab}` ? 'Copied' : 'Copy snippet' }}
            </UButton>
          </div>

          <div role="tablist" aria-label="CDN or server provider" class="flex flex-wrap gap-1.5">
            <button
              v-for="tab in providerTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeProviderTab === tab.id"
              class="min-h-9 sm:min-h-7 px-3 py-1 rounded-lg text-xs font-medium transition-colors border cursor-pointer"
              :class="activeProviderTab === tab.id
                ? 'bg-elevated text-highlighted border-accented shadow-xs'
                : 'bg-transparent text-muted border-transparent hover:text-highlighted hover:bg-muted/60'"
              @click="activeProviderTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>

          <div class="rounded-lg border border-default bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] p-3.5 overflow-x-auto">
            <pre class="font-mono text-xs sm:text-sm text-[var(--ul-chalk)] whitespace-pre">{{ providerFixGuides[activeProviderTab].snippet }}</pre>
          </div>
        </div>

        <!-- Measurement Scope Callout -->
        <div class="rounded-xl border border-default bg-muted/40 p-4 space-y-1.5 text-xs text-muted">
          <p class="font-semibold text-highlighted">
            What this check verifies
          </p>
          <p>
            This request inspects both the <code class="font-mono text-default">Alt-Svc</code> response header and DNS <code class="font-mono text-default">HTTPS</code> (RR type 65) ALPN records. Either signal lets browsers discover HTTP/3 (<code class="font-mono text-default">h3</code>). Actual negotiation over UDP port 443 depends on client network reachability.
          </p>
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

          <!-- DNS HTTPS / SVCB Record -->
          <div class="rounded-xl border border-default bg-default p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-highlighted">
                DNS HTTPS (SVCB) Record
              </h3>
              <UBadge :color="dnsHttpsBadge.color" variant="subtle" size="xs">
                {{ dnsHttpsBadge.label }}
              </UBadge>
            </div>
            <div v-if="result.dnsHttps?.checked">
              <div v-if="result.dnsHttps.alpn.length" class="space-y-2">
                <p class="text-xs text-muted">
                  Advertised ALPN protocols in DNS type 65 record:
                </p>
                <div class="flex flex-wrap gap-1.5">
                  <UBadge
                    v-for="proto in result.dnsHttps.alpn"
                    :key="proto"
                    :color="/^h3/i.test(proto) ? 'success' : 'info'"
                    variant="subtle"
                    size="sm"
                  >
                    {{ proto }}
                  </UBadge>
                </div>
              </div>
              <p v-else-if="result.dnsHttps.hasHttpsRecord" class="text-xs text-muted">
                An HTTPS record exists for this host, but it does not list an <code class="font-mono">alpn</code> parameter with <code class="font-mono">h3</code>.
              </p>
              <p v-else class="text-xs text-muted">
                No DNS <code class="font-mono">HTTPS</code> (SVCB) record was returned. Browsers can still discover HTTP/3 after the first request if <code class="font-mono">Alt-Svc</code> is present.
              </p>
            </div>
            <p v-else class="text-xs text-muted">
              DNS HTTPS lookup was skipped or timed out for this host.
            </p>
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
              <UBadge :color="hstsBadge.color" variant="subtle" size="sm">
                {{ hstsBadge.label }}
              </UBadge>
            </div>
            <p v-if="hstsBadge.note" class="text-xs text-amber-700 dark:text-amber-400">
              {{ hstsBadge.note }}
            </p>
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
          <div class="rounded-xl border border-default bg-default p-4 space-y-3 sm:col-span-2">
            <h3 class="text-sm font-semibold text-highlighted">
              Server &amp; Edge CDN
            </h3>
            <dl class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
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
                <dd class="font-mono text-default mt-0.5">
                  {{ result.cdn.server || 'Not set' }}
                </dd>
              </div>
              <div v-if="result.cdn.rayId">
                <dt class="text-muted">
                  Edge trace ID
                </dt>
                <dd class="font-mono text-default break-all mt-0.5">
                  {{ result.cdn.rayId }}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <ToolNextLinks
          :url="result.finalUrl"
          current-tool-id="http3-checker"
          :links="nextLinks"
        />
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-network-4"
        message="Enter a URL to inspect HTTP/3 headers and DNS HTTPS records"
        hint="Checks Alt-Svc headers, DNS HTTPS ALPN records, compression encoding, HSTS max-age, and CDN headers."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback
          tool-id="http3-checker"
          :ready="!!result"
          :has-error="Boolean(error)"
          :context="{ url: urlInput, supportsHttp3, hasError: Boolean(error) }"
        />
        <ToolFaq :faqs="faqs" color="sky" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto space-y-4">
        <ToolCliCommand
          :site="result?.finalUrl || urlInput"
          label="Audit network transport and compression across every page"
          description="Run Unlighthouse to check HTTPS, server response time, and text compression audits on your whole site."
        />
        <div class="flex flex-wrap gap-3">
          <UButton to="/learn-lighthouse/lcp/slow-server-response" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
            Fix slow server response
          </UButton>
          <UButton to="/learn-lighthouse/best-practices/is-on-https" variant="outline" color="neutral" size="lg" class="min-h-11">
            HTTPS audit guide
          </UButton>
        </div>
      </div>
    </section>
  </div>
</template>
