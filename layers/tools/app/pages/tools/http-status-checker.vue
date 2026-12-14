<script setup lang="ts">
import type { HttpStatusResponse, HttpStatusRow, HttpStatusUserAgentPreset } from '../../../server/api/tools/http-status.post'
import { useClipboard, watchDebounced } from '@vueuse/core'
import { serializeCsv } from '../../utils/csv'
import { readToolQueryValue, replaceToolQuery } from '../../utils/tool-url'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-http',
    ariaLabel: 'HTTP Status Checker',
  },
})

const faqs = [
  {
    question: 'Which HTTP status codes fail Lighthouse SEO checks?',
    answer: 'Lighthouse expects a 2xx status code for the Page has successful HTTP status code audit. Any 4xx or 5xx response fails the audit and wastes crawl budget.',
  },
  {
    question: 'Why does Cache-Control: no-store trigger a warning?',
    answer: 'The no-store directive blocks CDN caching and prevents Chrome back/forward cache (bfcache). For dynamic HTML, prefer no-cache or private with validation when safe.',
  },
  {
    question: 'When should I turn off Follow redirects?',
    answer: 'Turn off Follow redirects to inspect the immediate 301, 302, 307, or 308 response and its Location header. Keep it on to verify the final status code and destination headers.',
  },
  {
    question: 'Why did a URL return a timeout or blocked error?',
    answer: 'Requests time out after 8 seconds, and private network IPs or localhost targets are blocked. Some firewalls and bot filters also reject automated server-side GET requests. Try switching the User-Agent preset to Chrome Desktop or Googlebot Smartphone.',
  },
]

useToolSeo({
  title: 'HTTP Status Checker: Bulk Response Codes and Headers',
  description: 'Check HTTP status codes, redirect destinations, User-Agent differences, full response headers, caching, compression, X-Robots-Tag, and HSTS or CSP for up to 10 URLs.',
  keywords: [
    'http status checker',
    'bulk http status checker',
    'http response code checker',
    'check http headers',
  ],
  faqs,
})

const { trackUse } = useToolTracking('http-status-checker')
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const urlInput = ref('')
const followRedirects = ref(true)
const userAgent = ref<HttpStatusUserAgentPreset>('default')
const loading = ref(false)
const retryingFailed = ref(false)
const startedAt = ref<number | null>(null)
const error = ref<string | null>(null)
const result = ref<HttpStatusResponse | null>(null)
const expandedUrls = ref<Record<string, boolean>>({})
const showAllHeadersByUrl = ref<Record<string, boolean>>({})
const copiedCurlUrl = ref<string | null>(null)

const userAgentOptions: Array<{ value: HttpStatusUserAgentPreset, label: string, uaHeader: string }> = [
  {
    value: 'default',
    label: 'Default',
    uaHeader: 'UnlighthouseStatusChecker/1.0 (+https://unlighthouse.dev/tools/http-status-checker)',
  },
  {
    value: 'googlebot',
    label: 'Googlebot Smartphone',
    uaHeader: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    value: 'chrome',
    label: 'Chrome Desktop',
    uaHeader: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    value: 'curl',
    label: 'cURL',
    uaHeader: 'curl/8.7.1',
  },
]

function parseQueryUrls(raw: string): string {
  return raw
    .split(/\r?\n|,(?=\s*https?:\/\/)/i)
    .map(u => u.trim())
    .filter(Boolean)
    .slice(0, 10)
    .join('\n')
}

onMounted(() => {
  const fromUrls = readToolQueryValue(route.query.urls)
  const fromSingle = readToolQueryValue(route.query.url)
  const initial = fromUrls || fromSingle
  if (initial) {
    urlInput.value = parseQueryUrls(initial)
    if (urlInput.value.trim())
      void runCheck()
  }
})

watchDebounced(
  urlInput,
  (val) => {
    const normalized = val
      .split(/\r?\n/)
      .map(u => u.trim())
      .filter(Boolean)
      .slice(0, 10)
      .join('\n')
    void replaceToolQuery(router, 'urls', normalized).catch((err) => {
      console.error('[http-status-checker] Failed to sync urls query param', err)
    })
  },
  { debounce: 500 },
)

const urlCount = computed(() => {
  const unique = new Set(
    urlInput.value
      .split(/\r?\n/)
      .map(u => u.trim())
      .filter(Boolean),
  )
  return Math.min(unique.size, 10)
})

const failedRows = computed(() => {
  if (!result.value)
    return []
  return result.value.results.filter(row => Boolean(row.error) || row.finalStatus === null)
})

const firstSite = computed(() => {
  const firstRowUrl = result.value?.results[0]?.finalUrl || result.value?.results[0]?.url
  if (firstRowUrl)
    return firstRowUrl
  const firstLine = urlInput.value.split(/\r?\n/).map(u => u.trim()).find(Boolean)
  return firstLine || undefined
})

function loadSample() {
  urlInput.value = [
    'https://unlighthouse.dev/',
    'https://unlighthouse.dev/tools',
    'https://unlighthouse.dev/does-not-exist-404',
  ].join('\n')
}

async function pasteFromClipboard() {
  if (!import.meta.client)
    return
  const clip = await readClipboardText()
  if (clip._tag === 'Ok')
    urlInput.value = clip.text
  else
    error.value = clip.message
}

function recomputeSummary(rows: HttpStatusRow[]): HttpStatusResponse['summary'] {
  const completedRows = rows.filter(r => !r.error && r.finalStatus !== null)
  const timedRows = completedRows.filter(r => r.durationMs !== null)
  const avgDurationMs = timedRows.length > 0
    ? Math.round(timedRows.reduce((sum, r) => sum + (r.durationMs || 0), 0) / timedRows.length)
    : null
  return {
    total: rows.length,
    ok2xx: completedRows.filter(r => r.finalStatus! >= 200 && r.finalStatus! < 300).length,
    redirect3xx: completedRows.filter(r => r.finalStatus! >= 300 && r.finalStatus! < 400).length,
    client4xx: completedRows.filter(r => r.finalStatus! >= 400 && r.finalStatus! < 500).length,
    server5xx: completedRows.filter(r => r.finalStatus! >= 500).length,
    errorCount: rows.filter(r => Boolean(r.error)).length,
    avgDurationMs,
  }
}

async function runCheck() {
  const urls = urlInput.value
    .split(/\r?\n/)
    .map(u => u.trim())
    .filter(Boolean)
    .slice(0, 10)

  if (urls.length === 0) {
    error.value = 'Enter at least one URL.'
    return
  }

  loading.value = true
  startedAt.value = Date.now()
  error.value = null
  expandedUrls.value = {}
  showAllHeadersByUrl.value = {}
  try {
    result.value = await $fetch<HttpStatusResponse>('/api/tools/http-status', {
      method: 'POST',
      body: {
        urls,
        followRedirects: followRedirects.value,
        userAgent: userAgent.value,
      },
    })
    trackUse()
  }
  catch (err: any) {
    error.value = err?.data?.message || err?.message || 'Could not check HTTP status codes.'
  }
  finally {
    loading.value = false
  }
}

async function retryFailed() {
  if (!result.value || failedRows.value.length === 0 || retryingFailed.value)
    return

  const retryUrls = failedRows.value.map(row => row.url)
  retryingFailed.value = true
  error.value = null
  try {
    const retried = await $fetch<HttpStatusResponse>('/api/tools/http-status', {
      method: 'POST',
      body: {
        urls: retryUrls,
        followRedirects: followRedirects.value,
        userAgent: userAgent.value,
      },
    })
    const updatedByUrl = new Map(retried.results.map(r => [r.url, r]))
    const mergedRows = result.value.results.map(row => updatedByUrl.get(row.url) ?? row)
    result.value = {
      ...result.value,
      followRedirects: retried.followRedirects,
      userAgent: retried.userAgent,
      results: mergedRows,
      summary: recomputeSummary(mergedRows),
    }
    trackUse()
  }
  catch (err: any) {
    error.value = err?.data?.message || err?.message || 'Could not retry failed URLs.'
  }
  finally {
    retryingFailed.value = false
  }
}

function toggleRow(url: string) {
  expandedUrls.value[url] = !expandedUrls.value[url]
}

interface RowDiagnostic {
  label: string
  detail: string
  severity: 'error' | 'warning'
}

const COMPRESSIBLE_CONTENT_TYPE_RE = /^(?:text\/|application\/(?:json|javascript|xml|xhtml\+xml|svg\+xml))/i

function rowDiagnostics(row: HttpStatusRow): RowDiagnostic[] {
  const findings: RowDiagnostic[] = []

  if (row.redirectLimitReached) {
    findings.push({
      label: 'Redirect limit',
      detail: 'Stopped after 5 redirects. Check for a redirect loop or shorten the chain.',
      severity: 'error',
    })
  }

  if (row.finalStatus !== null && row.finalStatus >= 400 && !row.error) {
    findings.push({
      label: row.finalStatus >= 500
        ? '5xx server error'
        : '4xx crawl waste',
      detail: `HTTP ${row.finalStatus} fails the Lighthouse HTTP status SEO audit and wastes crawl budget.`,
      severity: row.finalStatus >= 500
        ? 'error'
        : 'warning',
    })
  }

  const h = row.headers
  if (!h)
    return findings

  if (h.xRobotsTag && /\b(?:noindex|none)\b/i.test(h.xRobotsTag)) {
    findings.push({
      label: 'noindex header',
      detail: `X-Robots-Tag (${h.xRobotsTag}) blocks search engines from indexing this URL.`,
      severity: 'warning',
    })
  }

  if (h.cacheControl && /\bno-store\b/i.test(h.cacheControl)) {
    findings.push({
      label: 'no-store caching',
      detail: 'Cache-Control: no-store blocks CDN caching and Chrome back/forward cache (bfcache).',
      severity: 'warning',
    })
  }

  if (
    row.finalStatus !== null
    && row.finalStatus >= 200
    && row.finalStatus < 300
    && (!h.contentType || COMPRESSIBLE_CONTENT_TYPE_RE.test(h.contentType))
    && (!h.contentEncoding || !/\b(?:br|zstd|gzip)\b/i.test(h.contentEncoding))
  ) {
    findings.push({
      label: 'Uncompressed',
      detail: 'No br, zstd, or gzip Content-Encoding header detected on this text response.',
      severity: 'warning',
    })
  }

  if (h.strictTransportSecurity && !h.hstsEnabled) {
    findings.push({
      label: 'HSTS inactive',
      detail: h.isHttps
        ? 'Strict-Transport-Security has max-age=0 or an invalid max-age directive.'
        : 'Strict-Transport-Security is ignored by browsers on plain HTTP responses.',
      severity: 'warning',
    })
  }

  return findings
}

function statusBadgeColor(row: HttpStatusRow): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (row.redirectLimitReached || row.error || row.finalStatus === null)
    return 'error'
  if (row.finalStatus >= 200 && row.finalStatus < 300)
    return 'success'
  if (row.finalStatus >= 300 && row.finalStatus < 400)
    return 'info'
  if (row.finalStatus >= 400 && row.finalStatus < 500)
    return 'warning'
  return 'error'
}

function formatHostPath(raw: string): string {
  return raw.replace(/^https?:\/\//, '')
}

function isRedirectRow(row: HttpStatusRow): boolean {
  return Boolean(
    row.redirectLimitReached
    || row.redirectCount > 0
    || (row.finalStatus !== null && row.finalStatus >= 300 && row.finalStatus < 400),
  )
}

function quoteShellArg(value: string): string {
  return `'${value.replace(/'/g, '\'\\\'\'')}'`
}

function buildRowCurl(row: HttpStatusRow): string {
  const preset = result.value?.userAgent ?? userAgent.value
  const follow = result.value?.followRedirects ?? followRedirects.value
  const uaMeta = userAgentOptions.find(opt => opt.value === preset)
  const parts = [
    'curl',
    '-sS',
    '-D',
    '-',
    '-o',
    '/dev/null',
    '--globoff',
  ]
  if (follow)
    parts.push('-L')
  if (uaMeta && preset !== 'curl')
    parts.push('-A', quoteShellArg(uaMeta.uaHeader))
  parts.push('-H', quoteShellArg('Accept-Encoding: br, zstd, gzip'))
  parts.push(quoteShellArg(row.url))
  return parts.join(' ')
}

async function copyRowCurl(row: HttpStatusRow) {
  try {
    await copyToClipboard(buildRowCurl(row))
    copiedCurlUrl.value = row.url
    setTimeout(() => {
      if (copiedCurlUrl.value === row.url)
        copiedCurlUrl.value = null
    }, 2000)
  }
  catch (err) {
    console.warn('[http-status-checker] Failed to copy cURL command', err)
    toast.add({
      title: 'Could not copy cURL',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

const statusCsv = computed(() => {
  if (!result.value)
    return ''
  const header = [
    'URL',
    'Final URL',
    'Initial Status',
    'Final Status',
    'Redirects',
    'Duration (ms)',
    'Cache-Control',
    'Content-Encoding',
    'X-Robots-Tag',
    'Server',
    'Strict-Transport-Security',
    'Content-Security-Policy',
    'Error',
  ]
  const rows = result.value.results.map((r: HttpStatusRow) => [
    r.url,
    r.finalUrl ?? '',
    r.initialStatus !== null
      ? String(r.initialStatus)
      : '',
    r.finalStatus !== null
      ? String(r.finalStatus)
      : '',
    String(r.redirectCount),
    r.durationMs !== null
      ? String(r.durationMs)
      : '',
    r.headers?.cacheControl ?? '',
    r.headers?.contentEncoding ?? '',
    r.headers?.xRobotsTag ?? '',
    r.headers?.server ?? '',
    r.headers?.strictTransportSecurity ?? '',
    r.headers?.contentSecurityPolicy ?? '',
    r.error ?? '',
  ])
  return serializeCsv(header, rows)
})

const markdownSummary = computed(() => {
  const res = result.value
  if (!res)
    return ''
  const rows = res.results.map(r =>
    `| ${r.finalStatus ?? 'ERR'} | ${r.url} | ${r.redirectCount} | ${r.durationMs !== null
      ? `${r.durationMs} ms`
      : 'None'} |`,
  )
  return [
    `## HTTP Status Check (${res.summary.total} URLs, UA: ${res.userAgent})`,
    '| Status | URL | Redirects | Time |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n')
})
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="HTTP Status"
      accent="Checker"
      description="Inspect HTTP response codes, redirect destinations, User-Agent differences, full response headers, caching, and security headers for up to 10 URLs."
      color="amber"
    />

    <ToolCard icon="i-carbon-http" title="HTTP Response &amp; Header Inspector" subtitle="Single or bulk (max 10)" color="amber" max-width="max-w-5xl">
      <div class="p-4 sm:p-6 border-b border-default">
        <form class="space-y-4" @submit.prevent="runCheck">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label for="http-status-urls" class="text-sm font-medium text-highlighted">
              URLs (one per line, max 10)
            </label>
            <div class="flex items-center gap-2">
              <UButton
                type="button"
                size="sm"
                variant="ghost"
                color="neutral"
                icon="i-carbon-paste"
                class="min-h-11"
                :disabled="loading"
                @click="pasteFromClipboard"
              >
                Paste
              </UButton>
              <UButton
                type="button"
                size="sm"
                variant="ghost"
                color="neutral"
                class="min-h-11"
                :disabled="loading"
                @click="loadSample"
              >
                Load sample
              </UButton>
            </div>
          </div>

          <UTextarea
            id="http-status-urls"
            v-model="urlInput"
            :rows="4"
            size="md"
            placeholder="https://example.com/&#10;https://example.com/sitemap.xml"
            class="w-full"
            :disabled="loading"
          />

          <!-- User-Agent selector -->
          <div class="space-y-1.5">
            <span class="block text-xs font-medium text-muted">
              User-Agent preset
            </span>
            <div role="group" aria-label="User-Agent preset" class="flex flex-wrap gap-1.5">
              <button
                v-for="opt in userAgentOptions"
                :key="opt.value"
                type="button"
                :aria-pressed="userAgent === opt.value"
                :disabled="loading"
                class="min-h-11 sm:min-h-8 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                :class="userAgent === opt.value
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'border-default bg-default text-muted hover:text-highlighted'"
                @click="userAgent = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-4">
              <USwitch
                v-model="followRedirects"
                label="Follow redirects"
                :disabled="loading"
              />
              <span class="font-mono text-xs text-muted tabular-nums">
                {{ urlCount }} / 10 URLs
              </span>
            </div>

            <UButton
              type="submit"
              size="lg"
              color="primary"
              :loading="loading"
              :disabled="urlCount === 0 || loading"
              class="min-h-11 justify-center"
            >
              Check Status
            </UButton>
          </div>
        </form>
      </div>

      <ToolLoadingPill
        v-if="loading"
        message="Checking HTTP status codes and response headers..."
        color="amber"
        :started-at="startedAt ?? undefined"
      />

      <ToolError :error="error" />

      <div v-if="result && !loading" class="divide-y divide-default">
        <!-- Summary Metrics -->
        <div class="p-4 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span class="font-mono">UA: <strong class="text-highlighted">{{ userAgentOptions.find(o => o.value === result?.userAgent)?.label || result.userAgent }}</strong></span>
              <span class="font-mono">Redirects: <strong class="text-highlighted">{{ result.followRedirects ? 'Followed' : 'Manual' }}</strong></span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UButton
                v-if="failedRows.length > 0"
                type="button"
                size="xs"
                color="warning"
                variant="soft"
                icon="i-carbon-renew"
                :loading="retryingFailed"
                class="min-h-11 sm:min-h-8 cursor-pointer"
                @click="retryFailed"
              >
                Retry failed ({{ failedRows.length }})
              </UButton>
              <ToolActionBar
                :csv-content="statusCsv"
                csv-filename="http-status-check.csv"
                :json-data="result"
                json-filename="http-status-check.json"
                :markdown="markdownSummary"
                markdown-label="Copy summary"
              />
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                2xx OK
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                {{ result.summary.ok2xx }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                3xx Redirect
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-sky-700 dark:text-sky-400 tabular-nums">
                {{ result.summary.redirect3xx }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                4xx Client
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                {{ result.summary.client4xx }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                5xx / Error
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-rose-700 dark:text-rose-400 tabular-nums">
                {{ result.summary.server5xx + result.summary.errorCount }}
              </div>
            </div>
            <div class="rounded-lg border border-default bg-default p-3">
              <div class="text-xs text-muted">
                Avg latency
              </div>
              <div class="mt-1 text-xl font-bold font-mono text-highlighted tabular-nums">
                {{ result.summary.avgDurationMs !== null ? `${result.summary.avgDurationMs} ms` : 'None' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Results Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-default bg-muted/50 text-xs font-semibold text-muted">
                <th class="py-3 px-4">
                  Status
                </th>
                <th class="py-3 px-4">
                  URL
                </th>
                <th class="py-3 px-4">
                  Time
                </th>
                <th class="py-3 px-4">
                  Encoding
                </th>
                <th class="py-3 px-4">
                  Security
                </th>
                <th class="py-3 px-4 text-right">
                  Headers
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default text-sm">
              <template v-for="row in result.results" :key="row.url">
                <tr class="hover:bg-muted/30">
                  <td class="py-3.5 px-4 align-top whitespace-nowrap">
                    <div class="flex items-center gap-1.5">
                      <UBadge :color="statusBadgeColor(row)" variant="subtle" size="sm" class="tabular-nums">
                        {{ row.redirectLimitReached ? `${row.finalStatus ?? '3xx'} limit` : (row.finalStatus ?? 'ERR') }}
                      </UBadge>
                      <span
                        v-if="row.redirectCount > 0 && row.initialStatus && row.initialStatus !== row.finalStatus"
                        class="font-mono text-xs text-muted tabular-nums"
                      >
                        from {{ row.initialStatus }}
                      </span>
                    </div>
                  </td>

                  <td class="py-3.5 px-4 align-top max-w-sm">
                    <div class="font-mono text-xs text-highlighted break-all">
                      {{ formatHostPath(row.url) }}
                    </div>
                    <div
                      v-if="row.finalUrl && row.finalUrl !== row.url"
                      class="mt-1 font-mono text-[11px] text-muted break-all"
                    >
                      Final: {{ formatHostPath(row.finalUrl) }}
                    </div>
                    <div v-if="rowDiagnostics(row).length" class="mt-1.5 flex flex-wrap gap-1.5">
                      <UBadge
                        v-for="diag in rowDiagnostics(row)"
                        :key="diag.label"
                        :color="diag.severity"
                        variant="outline"
                        size="xs"
                      >
                        {{ diag.label }}
                      </UBadge>
                    </div>
                    <p v-if="row.error" class="mt-1 text-xs text-rose-700 dark:text-rose-400">
                      {{ row.error }}
                    </p>
                    <!-- Per-row deep links -->
                    <div class="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <NuxtLink
                        v-if="isRedirectRow(row)"
                        :to="{ path: '/tools/redirect-checker', query: { url: row.url } }"
                        class="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        <UIcon name="i-carbon-direction-fork" class="size-3" aria-hidden="true" />
                        Trace redirects
                      </NuxtLink>
                      <NuxtLink
                        :to="{ path: '/tools/ttfb-checker', query: { url: row.finalUrl || row.url } }"
                        class="inline-flex items-center gap-1 text-muted hover:text-highlighted hover:underline"
                      >
                        TTFB
                      </NuxtLink>
                      <NuxtLink
                        :to="{ path: '/tools/cwv-checker', query: { url: row.finalUrl || row.url } }"
                        class="inline-flex items-center gap-1 text-muted hover:text-highlighted hover:underline"
                      >
                        CWV
                      </NuxtLink>
                    </div>
                  </td>

                  <td class="py-3.5 px-4 align-top whitespace-nowrap font-mono text-xs text-default tabular-nums">
                    {{ row.durationMs !== null ? `${row.durationMs} ms` : 'None' }}
                  </td>

                  <td class="py-3.5 px-4 align-top whitespace-nowrap font-mono text-xs text-default">
                    {{ row.headers?.contentEncoding || 'none' }}
                  </td>

                  <td class="py-3.5 px-4 align-top whitespace-nowrap">
                    <div v-if="row.headers" class="flex items-center gap-1.5">
                      <UBadge
                        :color="row.headers.hstsEnabled ? 'success' : (row.headers.strictTransportSecurity ? 'warning' : 'neutral')"
                        variant="subtle"
                        size="xs"
                      >
                        {{ row.headers.strictTransportSecurity && !row.headers.hstsEnabled ? 'HSTS off' : 'HSTS' }}
                      </UBadge>
                      <UBadge :color="row.headers.contentSecurityPolicy ? 'success' : 'neutral'" variant="subtle" size="xs">
                        CSP
                      </UBadge>
                    </div>
                    <span v-else class="text-xs text-dimmed">None</span>
                  </td>

                  <td class="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <UButton
                      v-if="row.headers || row.allHeaders.length"
                      type="button"
                      size="xs"
                      variant="ghost"
                      color="neutral"
                      :aria-expanded="Boolean(expandedUrls[row.url])"
                      :icon="expandedUrls[row.url] ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                      class="min-h-9 cursor-pointer"
                      @click="toggleRow(row.url)"
                    >
                      {{ expandedUrls[row.url] ? 'Hide' : 'Inspect' }}
                    </UButton>
                  </td>
                </tr>

                <tr v-if="expandedUrls[row.url] && (row.headers || row.allHeaders.length)" class="bg-muted/30">
                  <td colspan="6" class="px-4 py-4 space-y-4">
                    <ul v-if="rowDiagnostics(row).length" class="space-y-1.5 text-xs">
                      <li
                        v-for="diag in rowDiagnostics(row)"
                        :key="diag.label"
                        class="flex items-start gap-2"
                        :class="diag.severity === 'error' ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'"
                      >
                        <UIcon name="i-carbon-warning" class="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span><strong>{{ diag.label }}:</strong> {{ diag.detail }}</span>
                      </li>
                    </ul>

                    <!-- Expanded Header Mode Toggle + Copy as cURL + Deep Links -->
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-default">
                      <div role="group" aria-label="Header view mode" class="inline-flex rounded-lg border border-default p-0.5 bg-default">
                        <button
                          type="button"
                          :aria-pressed="!showAllHeadersByUrl[row.url]"
                          class="min-h-8 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                          :class="!showAllHeadersByUrl[row.url] ? 'bg-muted text-highlighted' : 'text-muted hover:text-highlighted'"
                          @click="showAllHeadersByUrl[row.url] = false"
                        >
                          Key headers
                        </button>
                        <button
                          type="button"
                          :aria-pressed="Boolean(showAllHeadersByUrl[row.url])"
                          class="min-h-8 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                          :class="showAllHeadersByUrl[row.url] ? 'bg-muted text-highlighted' : 'text-muted hover:text-highlighted'"
                          @click="showAllHeadersByUrl[row.url] = true"
                        >
                          All headers ({{ row.allHeaders.length }})
                        </button>
                      </div>

                      <div class="flex flex-wrap items-center gap-2">
                        <UButton
                          type="button"
                          size="xs"
                          variant="outline"
                          color="neutral"
                          :icon="copiedCurlUrl === row.url ? 'i-carbon-checkmark' : 'i-carbon-terminal'"
                          class="min-h-9 sm:min-h-7 cursor-pointer"
                          @click="copyRowCurl(row)"
                        >
                          {{ copiedCurlUrl === row.url ? 'cURL copied' : 'Copy as cURL' }}
                        </UButton>
                        <UButton
                          :to="{ path: '/tools/redirect-checker', query: { url: row.url } }"
                          size="xs"
                          variant="ghost"
                          color="neutral"
                          icon="i-carbon-direction-fork"
                          class="min-h-9 sm:min-h-7"
                        >
                          Redirect Checker
                        </UButton>
                      </div>
                    </div>

                    <!-- Key Security & Cache Headers -->
                    <dl v-if="!showAllHeadersByUrl[row.url] && row.headers" class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt class="text-muted">
                          Cache-Control
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.cacheControl || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          Server
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.server || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          Content-Type
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.contentType || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          X-Robots-Tag
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.xRobotsTag || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          Strict-Transport-Security
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.strictTransportSecurity || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          Content-Security-Policy
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.contentSecurityPolicy || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          X-Frame-Options
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.xFrameOptions || 'Not set' }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-muted">
                          X-Content-Type-Options
                        </dt>
                        <dd class="font-mono text-default break-all mt-0.5">
                          {{ row.headers.xContentTypeOptions || 'Not set' }}
                        </dd>
                      </div>
                    </dl>

                    <!-- Full Response Headers -->
                    <div v-else class="rounded-lg border border-default bg-default p-3 max-h-72 overflow-y-auto">
                      <dl v-if="row.allHeaders.length" class="space-y-1.5 font-mono text-xs">
                        <div v-for="hdr in row.allHeaders" :key="`${hdr.name}-${hdr.value}`" class="break-all">
                          <span class="text-muted">{{ hdr.name }}:</span> <span class="text-highlighted">{{ hdr.value }}</span>
                        </div>
                      </dl>
                      <p v-else class="text-xs text-muted">
                        No response headers recorded for this URL.
                      </p>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-http"
        message="Enter one or more URLs to check HTTP status codes"
        hint="Checks response status, redirects, User-Agent behavior, full headers, caching, compression, and security headers."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback
          tool-id="http-status-checker"
          :ready="!!result"
          :has-error="Boolean(error)"
          :context="{ urlCount: result?.summary.total ?? 0, hasError: Boolean(error) }"
        />
        <ToolFaq :faqs="faqs" color="amber" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto space-y-4">
        <ToolCliCommand
          :site="firstSite"
          label="Catch 4xx and 5xx pages across every route"
          description="Unlighthouse scans your full sitemap and runs Lighthouse SEO and Best Practices audits on every URL."
        />
        <div class="flex flex-wrap gap-3">
          <UButton to="/learn-lighthouse/seo/http-status-code" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
            HTTP status SEO guide
          </UButton>
          <UButton to="/v1/guide/getting-started/installation" variant="outline" color="neutral" size="lg" class="min-h-11">
            Try Unlighthouse v1
          </UButton>
        </div>
      </div>
    </section>
  </div>
</template>
