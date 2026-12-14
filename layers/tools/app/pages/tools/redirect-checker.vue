<script setup lang="ts">
import type { RedirectHopRecord, RedirectTraceResult } from '../../../server/utils/http-inspect'
import type { ToolNextLinkItem } from '../../components/ToolNextLinks.vue'
import { useClipboard } from '@vueuse/core'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-direction-fork',
    ariaLabel: 'Redirect Checker',
  },
})

const faqs = [
  {
    question: 'Why do redirect chains delay LCP in Lighthouse?',
    answer: 'Every redirect hop adds a network round trip before the browser receives HTML. Multi-hop chains trigger the Avoid multiple page redirects audit and delay FCP and LCP.',
  },
  {
    question: 'When should I use 301, 302, 307, or 308?',
    answer: 'Use 301 or 308 for permanent URL moves so crawlers consolidate indexing signals at the destination. Use 302 or 307 for temporary moves. Status 307 and 308 preserve the original HTTP method.',
  },
  {
    question: 'How do I test an HTTP to HTTPS redirect?',
    answer: 'Include the full http:// prefix, such as http://example.com. The tracer keeps your scheme so you can confirm a single-hop HTTPS upgrade and check for active HSTS on the final response.',
  },
  {
    question: 'Why inspect canonical and X-Robots-Tag headers across hops?',
    answer: 'A redirect can land on a page whose Link header, HTML canonical tag, or X-Robots-Tag contradicts the destination. Reading both response headers and HTML head catches indexing conflicts early.',
  },
]

useToolSeo({
  title: 'Redirect Checker: Trace HTTP Redirect Chains and Loops',
  description: 'Trace up to 10 HTTP redirect hops with status codes, hop latency, 4-variant canonical matrix, loop detection, HSTS, X-Robots-Tag, and server fix rules.',
  keywords: [
    'redirect checker',
    'redirect chain checker',
    '301 redirect checker',
    'redirect loop checker',
  ],
  faqs,
})

const { trackUse } = useToolTracking('redirect-checker')
const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const urlInput = ref('')
const loading = ref(false)
const startedAt = ref<number | null>(null)
const error = ref<string | null>(null)
const result = ref<RedirectTraceResult | null>(null)
const copiedKey = ref<string | null>(null)

// 4-variant canonical matrix state
interface CanonicalVariantRow {
  label: string
  url: string
  result: RedirectTraceResult | null
  error: string | null
}
const matrixLoading = ref(false)
const matrixStartedAt = ref<number | null>(null)
const matrixRows = ref<CanonicalVariantRow[] | null>(null)

// Fix snippet tab state
type FixSnippetTab = 'cloudflare' | 'nginx' | 'vercel' | 'nuxt'
const activeFixTab = ref<FixSnippetTab>('cloudflare')
const fixTabs: Array<{ id: FixSnippetTab, label: string }> = [
  { id: 'cloudflare', label: 'Cloudflare _redirects' },
  { id: 'nginx', label: 'Nginx' },
  { id: 'vercel', label: 'Vercel vercel.json' },
  { id: 'nuxt', label: 'Nuxt routeRules' },
]

const nextLinks: ToolNextLinkItem[] = [
  {
    id: 'cwv-checker',
    label: 'Core Web Vitals',
    to: '/tools/cwv-checker',
    icon: 'i-carbon-checkmark-outline',
  },
  {
    id: 'http3-checker',
    label: 'HTTP/3 Checker',
    to: '/tools/http3-checker',
    icon: 'i-carbon-network-4',
  },
  {
    id: 'ttfb-checker',
    label: 'TTFB Checker',
    to: '/tools/ttfb-checker',
    icon: 'i-carbon-timer',
  },
  {
    id: 'http-status-checker',
    label: 'HTTP Status Checker',
    to: '/tools/http-status-checker',
    icon: 'i-carbon-http',
  },
]

useToolUrlSync(urlInput, {
  onReady: () => trace(),
})

async function trace() {
  const target = urlInput.value.trim()
  if (!target || loading.value)
    return

  loading.value = true
  startedAt.value = Date.now()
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

function parseBareHostAndPath(raw: string): { bareHost: string, pathSuffix: string } | null {
  const trimmed = raw.trim()
  if (!trimmed)
    return null
  try {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    const parsed = new URL(withScheme)
    const bareHost = parsed.hostname.replace(/^www\./i, '')
    if (!bareHost)
      return null
    const pathSuffix = parsed.pathname === '/' && !parsed.search
      ? ''
      : `${parsed.pathname}${parsed.search}`
    return { bareHost, pathSuffix }
  }
  catch {
    return null
  }
}

async function runCanonicalMatrix() {
  const info = parseBareHostAndPath(urlInput.value)
  if (!info || matrixLoading.value)
    return

  const variants = [
    { label: 'http://', url: `http://${info.bareHost}${info.pathSuffix}` },
    { label: 'https://', url: `https://${info.bareHost}${info.pathSuffix}` },
    { label: 'http://www.', url: `http://www.${info.bareHost}${info.pathSuffix}` },
    { label: 'https://www.', url: `https://www.${info.bareHost}${info.pathSuffix}` },
  ]

  matrixLoading.value = true
  matrixStartedAt.value = Date.now()
  error.value = null

  const settled = await Promise.allSettled(
    variants.map(v =>
      $fetch<RedirectTraceResult>('/api/tools/redirect-chain', {
        method: 'POST',
        body: { url: v.url },
      }),
    ),
  )

  matrixRows.value = variants.map((variant, idx) => {
    const outcome = settled[idx]!
    if (outcome.status === 'fulfilled') {
      return {
        label: variant.label,
        url: variant.url,
        result: outcome.value,
        error: null,
      }
    }
    const err = outcome.reason as { data?: { message?: string }, message?: string }
    return {
      label: variant.label,
      url: variant.url,
      result: null,
      error: err?.data?.message || err?.message || 'Request failed.',
    }
  })

  trackUse()
  matrixLoading.value = false
}

const matrixSummary = computed(() => {
  const rows = matrixRows.value
  if (!rows)
    return null
  const successful = rows.filter(r => r.result && !r.result.loopDetected && !r.result.blockedHop)
  const finalUrls = [
    ...new Set(successful.map(r => r.result!.finalUrl)),
  ]
  const maxHops = successful.reduce((max, r) => Math.max(max, r.result!.redirectCount), 0)
  const hasErrors = rows.some(r => Boolean(r.error) || Boolean(r.result?.loopDetected) || Boolean(r.result?.blockedHop))
  const hasTemp = successful.some(r => r.result!.hasTemporaryRedirect)
  const allSingleTarget = !hasErrors && finalUrls.length === 1
  const clean = allSingleTarget && maxHops <= 1 && !hasTemp

  return {
    canonicalUrl: finalUrls.length === 1
      ? finalUrls[0]!
      : null,
    uniqueTargets: finalUrls,
    maxHops,
    hasErrors,
    hasTemp,
    clean,
  }
})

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

interface RedirectDiagnosis {
  severity: 'error' | 'warning' | 'info'
  title: string
  action: string
}

function hasActiveHsts(hsts: string | null, url: string): boolean {
  if (!hsts || !url.startsWith('https://'))
    return false
  for (const directive of hsts.split(';')) {
    const trimmed = directive.trim()
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1)
      continue
    if (trimmed.slice(0, eqIdx).trim().toLowerCase() !== 'max-age')
      continue
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^"|"$/g, '')
    const seconds = Number.parseInt(val, 10)
    return /^\d+$/.test(val) && Number.isSafeInteger(seconds) && seconds > 0
  }
  return false
}

const diagnoses = computed<RedirectDiagnosis[]>(() => {
  const r = result.value
  if (!r)
    return []

  const items: RedirectDiagnosis[] = []
  const lastHop = r.hops.at(-1)

  if (r.loopDetected) {
    items.push({
      severity: 'error',
      title: 'Break the redirect loop',
      action: `The chain redirects back to ${r.loopTarget}. Check server rewrite rules and CDN page rules for conflicting host or trailing-slash rules.`,
    })
  }

  if (r.blockedHop) {
    items.push({
      severity: 'error',
      title: 'Stopped at non-public redirect target',
      action: `${r.blockedHop.url}: ${r.blockedHop.reason}`,
    })
  }

  if (r.hasHttpsDowngrade) {
    items.push({
      severity: 'error',
      title: 'Remove the HTTPS to HTTP downgrade',
      action: 'An HTTPS response pointed to plain http://. Change the Location header to HTTPS so browsers keep TLS active.',
    })
  }

  if (r.maxHopsReached) {
    items.push({
      severity: 'warning',
      title: 'Chain exceeded the 10-hop limit',
      action: 'Collapse intermediate redirect rules so the entry URL jumps directly to the final destination.',
    })
  }

  if (r.redirectCount > 1 && !r.loopDetected && !r.maxHopsReached) {
    items.push({
      severity: 'warning',
      title: `Collapse ${r.redirectCount} redirect hops into one`,
      action: `This chain spent ${r.wastedRedirectMs} ms redirecting before returning HTML. Link directly to ${r.finalUrl} to cut TTFB and LCP delay.`,
    })
  }

  if (r.hasTemporaryRedirect) {
    const tempCodes = [
      ...new Set(r.hops.filter(h => h.status === 302 || h.status === 307).map(h => h.status)),
    ].join(', ')
    items.push({
      severity: 'warning',
      title: `Temporary redirect (${tempCodes}) in chain`,
      action: 'If this URL move is permanent, switch to 301 or 308 so search engines consolidate signals at the final URL.',
    })
  }

  if (r.hasHttpToHttpsUpgrade && lastHop && !hasActiveHsts(lastHop.headers.strictTransportSecurity, lastHop.url)) {
    items.push({
      severity: 'info',
      title: 'Add HSTS to skip the HTTP redirect on repeat visits',
      action: 'The final HTTPS response lacks an active Strict-Transport-Security policy (positive max-age). Add HSTS so repeat visitors connect over HTTPS directly.',
    })
  }

  if (lastHop && !lastHop.isRedirect) {
    if (lastHop.headers.xRobotsTag && /\b(?:noindex|none)\b/i.test(lastHop.headers.xRobotsTag)) {
      items.push({
        severity: 'warning',
        title: `Final response sends X-Robots-Tag: ${lastHop.headers.xRobotsTag}`,
        action: 'Search engines will not index the destination URL while noindex is present.',
      })
    }

    if (lastHop.headers.canonical) {
      try {
        const resolvedCanonical = new URL(lastHop.headers.canonical, lastHop.url).toString()
        if (resolvedCanonical !== lastHop.url) {
          items.push({
            severity: 'info',
            title: 'Canonical URL differs from final destination',
            action: `Final page declares canonical ${resolvedCanonical}. Confirm you intend crawlers to index that target instead of ${lastHop.url}.`,
          })
        }
      }
      catch {
        // Ignore unparseable canonical URL strings in diagnosis check.
      }
    }
  }

  return items
})

const shouldShowFixRules = computed(() => {
  const r = result.value
  if (!r || r.loopDetected || r.blockedHop)
    return false
  return r.redirectCount > 1 || r.hasTemporaryRedirect
})

const fixSnippets = computed<Record<FixSnippetTab, string> | null>(() => {
  const r = result.value
  if (!r || !shouldShowFixRules.value)
    return null

  let sourceUrl: URL
  let destUrl: URL
  try {
    sourceUrl = new URL(r.requestedUrl)
    destUrl = new URL(r.finalUrl)
  }
  catch {
    return null
  }

  const sameOrigin = sourceUrl.origin === destUrl.origin
  const sameHost = sourceUrl.host === destUrl.host
  const sourcePath = sourceUrl.pathname || '/'
  const destPath = `${destUrl.pathname || '/'}${destUrl.search}`
  const finalHref = destUrl.toString()

  if (sameOrigin && sourcePath === destPath)
    return null

  const cloudflare = sameOrigin
    ? `${sourcePath} ${destPath} 301`
    : `${sourceUrl.origin}${sourcePath} ${finalHref} 301`

  const nginx = sameOrigin
    ? [
        `location = ${sourcePath} {`,
        `  return 301 ${finalHref};`,
        '}',
      ].join('\n')
    : [
        'server {',
        `  listen ${sourceUrl.protocol === 'http:'
          ? '80'
          : '443 ssl'};`,
        `  server_name ${sourceUrl.hostname};`,
        `  return 301 ${destUrl.origin}$request_uri;`,
        '}',
      ].join('\n')

  const vercelRule = sameOrigin
    ? { source: sourcePath, destination: destPath, statusCode: 301 }
    : sameHost && sourceUrl.protocol === 'http:' && destUrl.protocol === 'https:'
      ? {
          source: '/:path*',
          has: [
            { type: 'header', key: 'x-forwarded-proto', value: 'http' },
          ],
          destination: `${destUrl.origin}/:path*`,
          statusCode: 301,
        }
      : {
          source: '/:path*',
          has: [
            { type: 'host', value: sourceUrl.hostname },
          ],
          destination: `${destUrl.origin}/:path*`,
          statusCode: 301,
        }

  const vercel = JSON.stringify({
    redirects: [vercelRule],
  }, null, 2)

  const nuxt = !sameOrigin && sameHost
    ? [
        '// nuxt.config.ts',
        '// Enforce HTTP to HTTPS at your CDN or reverse proxy (Cloudflare Always Use HTTPS, Nginx, or Vercel).',
        '// Nuxt routeRules match paths regardless of scheme, so redirecting "/" to "https://..." here would loop.',
      ].join('\n')
    : [
        '// nuxt.config.ts',
        'export default defineNuxtConfig({',
        '  routeRules: {',
        `    ${JSON.stringify(sourcePath)}: { redirect: { to: ${JSON.stringify(sameOrigin ? destPath : finalHref)}, statusCode: 301 } },`,
        '  },',
        '})',
      ].join('\n')

  return { cloudflare, nginx, vercel, nuxt }
})

const markdownSummary = computed(() => {
  const r = result.value
  if (!r)
    return ''
  const lines = [
    `## Redirect Chain: ${r.requestedUrl}`,
    `- Final URL: ${r.finalUrl}`,
    `- Redirect hops: ${r.redirectCount}`,
    `- Wasted redirect latency: ${r.wastedRedirectMs} ms`,
    `- Total chain time: ${r.totalDurationMs} ms`,
    '',
    ...r.hops.map(h => `${h.index}. \`${h.status}\` ${h.url} (${h.durationMs} ms)`),
  ]
  return lines.join('\n')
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
    console.warn('[redirect-checker] Failed to copy text', err)
    toast.add({
      title: 'Could not copy',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

function formatHopTrail(res: RedirectTraceResult): string {
  return res.hops.map(h => h.status).join(' -> ')
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Redirect"
      accent="Checker"
      description="Trace redirect hops, status codes, wasted latency, 4-variant canonical consistency, loops, and response headers."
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
              icon="i-carbon-globe"
              class="flex-1"
              :disabled="loading || matrixLoading"
            />
            <div class="flex flex-wrap sm:flex-nowrap gap-2">
              <UButton
                type="submit"
                size="lg"
                color="primary"
                :loading="loading"
                :disabled="!urlInput.trim() || loading || matrixLoading"
                class="min-h-11 flex-1 sm:flex-initial justify-center"
              >
                Trace Redirects
              </UButton>
              <UButton
                type="button"
                size="lg"
                color="neutral"
                variant="outline"
                icon="i-carbon-grid"
                :loading="matrixLoading"
                :disabled="!parseBareHostAndPath(urlInput) || loading || matrixLoading"
                class="min-h-11 flex-1 sm:flex-initial justify-center"
                @click="runCanonicalMatrix"
              >
                Check all 4 canonical variants
              </UButton>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Examples:</span>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1 cursor-pointer"
              :disabled="loading || matrixLoading"
              @click="loadSample('http://unlighthouse.dev')"
            >
              http://unlighthouse.dev
            </button>
            <button
              type="button"
              class="font-mono underline underline-offset-4 hover:text-highlighted min-h-8 px-1 cursor-pointer"
              :disabled="loading || matrixLoading"
              @click="loadSample('http://github.com')"
            >
              http://github.com
            </button>
          </div>
        </form>
      </div>

      <ToolLoadingPill
        v-if="loading"
        message="Tracing redirect hops..."
        color="sky"
        :started-at="startedAt ?? undefined"
      />

      <ToolLoadingPill
        v-else-if="matrixLoading"
        message="Checking all 4 canonical variants (http, https, www, apex)..."
        color="sky"
        :started-at="matrixStartedAt ?? undefined"
      />

      <ToolError :error="error" />

      <!-- 4-Variant Canonical Matrix -->
      <div v-if="matrixRows && !matrixLoading" class="p-4 sm:p-6 border-b border-default space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <UIcon name="i-carbon-grid" class="size-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h2 class="text-sm font-semibold text-highlighted">
              4-Variant Canonical Matrix
            </h2>
          </div>
          <UBadge
            v-if="matrixSummary"
            :color="matrixSummary.clean ? 'success' : 'warning'"
            variant="subtle"
            size="sm"
          >
            {{ matrixSummary.clean
              ? 'All 4 variants resolve cleanly in at most 1 hop'
              : matrixSummary.uniqueTargets.length > 1
                ? `Canonical split (${matrixSummary.uniqueTargets.length} targets)`
                : matrixSummary.hasErrors
                  ? 'One or more variants failed'
                  : 'Multi-hop or temporary redirect detected' }}
          </UBadge>
        </div>

        <p v-if="matrixSummary?.canonicalUrl" class="text-xs text-muted">
          Shared canonical destination: <code class="font-mono text-highlighted break-all">{{ matrixSummary.canonicalUrl }}</code>
        </p>

        <div class="rounded-xl border border-default overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-muted/50 text-muted">
              <tr class="border-b border-default">
                <th class="py-2.5 px-3 font-medium">
                  Variant
                </th>
                <th class="py-2.5 px-3 font-medium">
                  Status chain
                </th>
                <th class="py-2.5 px-3 font-medium">
                  Hops
                </th>
                <th class="py-2.5 px-3 font-medium">
                  Final URL
                </th>
                <th class="py-2.5 px-3 font-medium text-right">
                  Time
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="row in matrixRows" :key="row.url" class="hover:bg-muted/30">
                <td class="py-2.5 px-3 font-mono text-highlighted whitespace-nowrap">
                  {{ row.label }}
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <UBadge
                    v-if="row.result"
                    :color="row.result.loopDetected || row.result.blockedHop ? 'error' : (row.result.redirectCount > 1 || row.result.hasTemporaryRedirect ? 'warning' : 'success')"
                    variant="subtle"
                    size="xs"
                    class="tabular-nums"
                  >
                    {{ formatHopTrail(row.result) }}
                  </UBadge>
                  <UBadge v-else color="error" variant="subtle" size="xs">
                    ERR
                  </UBadge>
                </td>
                <td class="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                  <span
                    v-if="row.result"
                    :class="row.result.redirectCount > 1 ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-default'"
                  >
                    {{ row.result.redirectCount }}
                  </span>
                  <span v-else class="text-rose-700 dark:text-rose-400">Error</span>
                </td>
                <td class="py-2.5 px-3 font-mono break-all">
                  <span v-if="row.result" class="text-default">{{ row.result.finalUrl }}</span>
                  <span v-else class="text-rose-700 dark:text-rose-400">{{ row.error }}</span>
                </td>
                <td class="py-2.5 px-3 text-right font-mono text-muted tabular-nums whitespace-nowrap">
                  {{ row.result ? `${row.result.totalDurationMs} ms` : 'None' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="result && !loading" class="p-4 sm:p-6 space-y-6">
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
          <ToolActionBar
            :json-data="result"
            json-filename="redirect-chain.json"
            :markdown="markdownSummary"
            markdown-label="Copy summary"
          />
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

        <!-- Actionable Diagnosis -->
        <div v-if="diagnoses.length" class="space-y-2.5">
          <UAlert
            v-for="item in diagnoses"
            :key="item.title"
            :color="item.severity"
            variant="subtle"
            :icon="item.severity === 'error' ? 'i-carbon-warning-alt' : item.severity === 'warning' ? 'i-carbon-warning' : 'i-carbon-information'"
            :title="item.title"
            :description="item.action"
          />
        </div>

        <!-- Copy-paste Server Fix Rules -->
        <div v-if="fixSnippets" class="rounded-xl border border-default bg-default p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-highlighted flex items-center gap-2">
                <UIcon name="i-carbon-code" class="size-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Collapse this chain with a single 301 rule
              </h2>
              <p class="text-xs text-muted mt-0.5">
                Redirect directly from the entry URL to <code class="font-mono text-default">{{ result.finalUrl }}</code> in one permanent hop.
              </p>
            </div>
            <UButton
              type="button"
              size="xs"
              color="primary"
              variant="soft"
              :icon="copiedKey === `fix-${activeFixTab}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              class="min-h-11 sm:min-h-8 cursor-pointer"
              @click="copyText(`fix-${activeFixTab}`, fixSnippets[activeFixTab])"
            >
              {{ copiedKey === `fix-${activeFixTab}` ? 'Copied' : 'Copy rule' }}
            </UButton>
          </div>

          <div role="tablist" aria-label="Server config format" class="flex flex-wrap gap-1.5">
            <button
              v-for="tab in fixTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeFixTab === tab.id"
              class="min-h-9 sm:min-h-7 px-3 py-1 rounded-lg text-xs font-medium transition-colors border cursor-pointer"
              :class="activeFixTab === tab.id
                ? 'bg-elevated text-highlighted border-accented shadow-xs'
                : 'bg-transparent text-muted border-transparent hover:text-highlighted hover:bg-muted/60'"
              @click="activeFixTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>

          <div class="rounded-lg border border-default bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] p-3.5 overflow-x-auto">
            <pre class="font-mono text-xs sm:text-sm text-[var(--ul-chalk)] whitespace-pre">{{ fixSnippets[activeFixTab] }}</pre>
          </div>
        </div>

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

              <div class="flex items-start justify-between gap-2">
                <div class="font-mono text-sm text-highlighted break-all">
                  {{ hop.url }}
                </div>
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  :icon="copiedKey === `hop-${hop.index}` ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                  :aria-label="`Copy hop ${hop.index} URL`"
                  class="shrink-0 min-h-9 sm:min-h-7 cursor-pointer"
                  @click="copyText(`hop-${hop.index}`, hop.url)"
                >
                  {{ copiedKey === `hop-${hop.index}` ? 'Copied' : 'Copy' }}
                </UButton>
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

        <ToolNextLinks
          :url="result.finalUrl"
          current-tool-id="redirect-checker"
          :links="nextLinks"
        />
      </div>

      <ToolEmptyState
        v-if="!result && !matrixRows && !loading && !matrixLoading && !error"
        icon="i-carbon-direction-fork"
        message="Enter a URL to trace its redirect chain"
        hint="Inspects up to 10 hops, checks all 4 canonical variants, detects loops, and generates server fix rules."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback
          tool-id="redirect-checker"
          :ready="Boolean(result || matrixRows)"
          :has-error="Boolean(error)"
          :context="{ url: urlInput, redirectCount: result?.redirectCount ?? 0, loopDetected: result?.loopDetected ?? false, hasError: Boolean(error) }"
        />
        <ToolFaq :faqs="faqs" color="sky" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto space-y-4">
        <ToolCliCommand
          :site="result?.finalUrl || urlInput"
          label="Find redirect chains across your entire site"
          description="Run Lighthouse across every route with Unlighthouse to catch Avoid multiple page redirects before deploy."
        />
        <div class="flex flex-wrap gap-3">
          <UButton to="/learn-lighthouse/lcp/redirects" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
            Fix multiple redirects in Lighthouse
          </UButton>
          <UButton to="/learn-lighthouse/best-practices/redirects-http" variant="outline" color="neutral" size="lg" class="min-h-11">
            HTTP to HTTPS guide
          </UButton>
        </div>
      </div>
    </section>
  </div>
</template>
