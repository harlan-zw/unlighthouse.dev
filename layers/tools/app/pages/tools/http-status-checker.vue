<script setup lang="ts">
import type { HttpStatusResponse, HttpStatusRow } from '../../../server/api/tools/http-status.post'
import { serializeCsv } from '../../utils/csv'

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
    answer: 'Requests time out after 8 seconds, and private network IPs or localhost targets are blocked. Some firewalls and bot filters also reject automated server-side GET requests.',
  },
]

useToolSeo({
  title: 'HTTP Status Checker: Bulk Response Codes and Headers',
  description: 'Check HTTP status codes, redirect destinations, caching, compression, X-Robots-Tag, and HSTS or CSP headers for up to 10 URLs.',
  keywords: [
    'http status checker',
    'bulk http status checker',
    'http response code checker',
    'check http headers',
  ],
  faqs,
})

const { trackUse } = useToolTracking('http-status-checker')

const urlInput = ref('')
const followRedirects = ref(true)
const loading = ref(false)
const error = ref<string | null>(null)
const result = ref<HttpStatusResponse | null>(null)
const expandedUrls = ref<Record<string, boolean>>({})

const urlCount = computed(() => {
  const unique = new Set(
    urlInput.value
      .split(/\r?\n/)
      .map(u => u.trim())
      .filter(Boolean),
  )
  return Math.min(unique.size, 10)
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
  error.value = null
  expandedUrls.value = {}
  try {
    result.value = await $fetch<HttpStatusResponse>('/api/tools/http-status', {
      method: 'POST',
      body: {
        urls,
        followRedirects: followRedirects.value,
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

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
  URL.revokeObjectURL(href)
}

function exportCsv() {
  if (!result.value)
    return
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
  const csv = serializeCsv(header, rows)
  downloadFile(csv, 'http-status-check.csv', 'text/csv;charset=utf-8')
}

function exportJson() {
  if (!result.value)
    return
  downloadFile(JSON.stringify(result.value, null, 2), 'http-status-check.json', 'application/json')
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="HTTP Status"
      accent="Checker"
      description="Inspect HTTP response codes, redirect destinations, latency, caching, and security headers for up to 10 URLs."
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

      <ToolError :error="error" />

      <div v-if="result" class="divide-y divide-default">
        <!-- Summary Metrics -->
        <div class="p-4 sm:p-6 grid grid-cols-2 sm:grid-cols-5 gap-3">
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
                      v-if="row.headers"
                      type="button"
                      size="xs"
                      variant="ghost"
                      color="neutral"
                      :aria-expanded="Boolean(expandedUrls[row.url])"
                      :icon="expandedUrls[row.url] ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
                      class="min-h-9"
                      @click="toggleRow(row.url)"
                    >
                      {{ expandedUrls[row.url] ? 'Hide' : 'Inspect' }}
                    </UButton>
                  </td>
                </tr>

                <tr v-if="expandedUrls[row.url] && row.headers" class="bg-muted/30">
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
                    <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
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
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>

        <!-- Export actions -->
        <div class="px-4 sm:px-6 py-3 bg-muted/40 flex flex-wrap items-center gap-2">
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-carbon-download"
            class="min-h-11"
            @click="exportCsv"
          >
            Export CSV
          </UButton>
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-carbon-code"
            class="min-h-11"
            @click="exportJson"
          >
            Export JSON
          </UButton>
        </div>
      </div>

      <ToolEmptyState
        v-if="!result && !loading && !error"
        icon="i-carbon-http"
        message="Enter one or more URLs to check HTTP status codes"
        hint="Checks response status, redirects, caching, compression, and security headers."
      />
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-5xl mx-auto">
        <ToolFeedback tool-id="http-status-checker" :ready="!!result" :has-error="!!error" :context="{ urlCount: result?.summary.total ?? 0, hasError: !!error }" />
        <ToolFaq :faqs="faqs" color="amber" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-5xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted mb-2">
            Catch 4xx and 5xx pages across every route
          </h2>
          <p class="text-sm sm:text-base text-muted mb-5 max-w-2xl">
            Unlighthouse scans your full sitemap and runs Lighthouse SEO and Best Practices audits on every URL.
          </p>
          <div class="rounded-lg bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] border border-default p-4 mb-5 font-mono text-sm overflow-x-auto">
            <span class="text-emerald-400 font-bold">$</span>
            <span class="text-[var(--ul-chalk)]"> npx unlighthouse@beta</span>
            <span class="text-amber-400"> --site</span>
            <span class="text-sky-400"> example.com</span>
          </div>
          <div class="flex flex-wrap gap-3">
            <UButton to="/learn-lighthouse/seo/http-status-code" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
              HTTP status SEO guide
            </UButton>
            <UButton to="/v1/guide/getting-started/installation" variant="outline" color="neutral" size="lg" class="min-h-11">
              Try Unlighthouse v1
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
