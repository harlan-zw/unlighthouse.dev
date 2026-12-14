<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { buildBasicAuthSnippets, decodeBasicAuth, encodeBasicAuth } from '../../utils/basic-auth'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-password',
    ariaLabel: 'Basic Auth Generator',
  },
})

const faqs = [
  {
    question: 'Are my username and password sent to any server?',
    answer: 'No. Encoding and decoding run locally in your browser using TextEncoder and Base64. No credentials leave your device.',
  },
  {
    question: 'Is HTTP Basic Authentication encrypted?',
    answer: 'No. Base64 encodes credentials for HTTP headers, and anyone who reads the header can decode it immediately. Always serve Basic Auth over HTTPS so TLS encrypts credentials in transit.',
  },
  {
    question: 'Why does fetch() with Basic Auth fail with a 401 on CORS requests?',
    answer: 'Browsers send an unauthenticated OPTIONS preflight before cross-origin requests with an Authorization header. Configure your server to allow OPTIONS and return Access-Control-Allow-Headers: Authorization.',
  },
  {
    question: 'How do I scan a Basic Auth staging site with Unlighthouse?',
    answer: 'Pass the Authorization header in extraHeaders inside unlighthouse.config.ts. Keep "Use environment variable" enabled so the config reads process.env.UNLIGHTHOUSE_AUTH_HEADER instead of committing plaintext Base64.',
  },
]

useToolSeo({
  title: 'Basic Auth Header Generator and Decoder: cURL, fetch, Unlighthouse, Playwright',
  description: 'Encode or decode HTTP Basic Auth headers client-side with UTF-8 support. Copy Raw Header, cURL, fetch, unlighthouse.config.ts, Playwright, Lighthouse CLI, and HTTPie snippets.',
  keywords: [
    'basic auth header',
    'basic auth generator',
    'basic auth decoder',
    'authorization basic header',
  ],
  faqs,
})

type Mode = 'encode' | 'decode'
type SnippetTab = 'raw' | 'curl' | 'fetch' | 'unlighthouse' | 'playwright' | 'lighthouse' | 'httpie'

const toast = useToast()
const { copy: copyToClipboard } = useClipboard({ copiedDuring: 2000 })

const mode = ref<Mode>('encode')
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const targetUrl = ref('https://staging.example.com')
const useEnvVar = ref(true)
const activeTab = ref<SnippetTab>('unlighthouse')

const decodeInput = ref('')
const copiedKey = ref<string | null>(null)

const encoded = computed(() => {
  if (!username.value && !password.value)
    return null
  return encodeBasicAuth(username.value, password.value)
})

function sanitizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed)
    return 'https://staging.example.com'
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
  try {
    const parsed = new URL(withScheme)
    const serialized = parsed.toString()
    if (parsed.pathname === '/' && !parsed.search && !parsed.hash && !trimmed.endsWith('/'))
      return serialized.slice(0, -1)
    return serialized
  }
  catch {
    return 'https://staging.example.com'
  }
}

function quoteShellArg(value: string): string {
  return `'${value.replace(/'/g, '\'\\\'\'')}'`
}

function escapeJsSingleQuoted(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')
}

const envExportLine = computed(() => {
  if (!encoded.value)
    return ''
  return `export UNLIGHTHOUSE_AUTH_HEADER=${quoteShellArg(encoded.value.headerValue)}`
})

const snippets = computed<Record<SnippetTab, string> | null>(() => {
  if (!encoded.value)
    return null

  const headerValue = encoded.value.headerValue
  const base = buildBasicAuthSnippets(headerValue, targetUrl.value)
  const url = sanitizeUrl(targetUrl.value)
  const escapedUrlJs = escapeJsSingleQuoted(url)
  const escapedHeaderJs = escapeJsSingleQuoted(headerValue)

  if (useEnvVar.value) {
    return {
      raw: base.raw,
      curl: `curl --globoff -H "Authorization: $UNLIGHTHOUSE_AUTH_HEADER" ${quoteShellArg(url)}`,
      fetch: [
        `fetch('${escapedUrlJs}', {`,
        '  headers: {',
        '    Authorization: process.env.UNLIGHTHOUSE_AUTH_HEADER || \'\',',
        '  },',
        '})',
      ].join('\n'),
      unlighthouse: [
        `import { defineUnlighthouseConfig } from 'unlighthouse/config'`,
        '',
        'export default defineUnlighthouseConfig({',
        `  site: '${escapedUrlJs}',`,
        '  extraHeaders: {',
        '    Authorization: process.env.UNLIGHTHOUSE_AUTH_HEADER || \'\',',
        '  },',
        '})',
      ].join('\n'),
      playwright: [
        `import { defineConfig } from '@playwright/test'`,
        '',
        'export default defineConfig({',
        '  use: {',
        `    baseURL: '${escapedUrlJs}',`,
        '    extraHTTPHeaders: {',
        '      Authorization: process.env.UNLIGHTHOUSE_AUTH_HEADER || \'\',',
        '    },',
        '  },',
        '})',
      ].join('\n'),
      lighthouse: `npx lighthouse ${quoteShellArg(url)} --extra-headers="{\\"Authorization\\":\\"$UNLIGHTHOUSE_AUTH_HEADER\\"}"`,
      httpie: `http GET ${quoteShellArg(url)} "Authorization:$UNLIGHTHOUSE_AUTH_HEADER"`,
    }
  }

  return {
    raw: base.raw,
    curl: base.curl,
    fetch: base.fetch,
    unlighthouse: base.unlighthouse,
    playwright: [
      `import { defineConfig } from '@playwright/test'`,
      '',
      'export default defineConfig({',
      '  use: {',
      `    baseURL: '${escapedUrlJs}',`,
      '    extraHTTPHeaders: {',
      `      Authorization: '${escapedHeaderJs}',`,
      '    },',
      '  },',
      '})',
    ].join('\n'),
    lighthouse: `npx lighthouse ${quoteShellArg(url)} --extra-headers=${quoteShellArg(JSON.stringify({ Authorization: headerValue }))}`,
    httpie: `http GET ${quoteShellArg(url)} ${quoteShellArg(`Authorization:${headerValue}`)}`,
  }
})

const decoded = computed(() => {
  if (!decodeInput.value.trim())
    return null
  return decodeBasicAuth(decodeInput.value)
})

const decodeError = computed<string | null>(() => {
  if (mode.value !== 'decode')
    return null
  return decoded.value?._tag === 'err'
    ? decoded.value.reason
    : null
})

const hasOutput = computed(() => {
  if (mode.value === 'encode')
    return Boolean(encoded.value)
  return decoded.value?._tag === 'ok'
})

const tabItems: Array<{ id: SnippetTab, label: string }> = [
  { id: 'raw', label: 'Raw Header' },
  { id: 'curl', label: 'cURL' },
  { id: 'fetch', label: 'fetch()' },
  { id: 'unlighthouse', label: 'unlighthouse.config.ts' },
  { id: 'playwright', label: 'Playwright' },
  { id: 'lighthouse', label: 'Lighthouse CLI' },
  { id: 'httpie', label: 'HTTPie' },
]

const activeSnippet = computed(() => {
  if (!snippets.value)
    return ''
  return snippets.value[activeTab.value]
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
    console.warn('[basic-auth-generator] Failed to copy snippet', err)
    toast.add({
      title: 'Could not copy',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

function loadDecodedIntoEncode() {
  if (decoded.value?._tag !== 'ok')
    return
  username.value = decoded.value.username
  password.value = decoded.value.password
  mode.value = 'encode'
}

function loadSample() {
  if (mode.value === 'encode') {
    username.value = 'staging'
    password.value = 'preview-token-2026'
    targetUrl.value = 'https://staging.example.com'
  }
  else {
    decodeInput.value = 'Authorization: Basic c3RhZ2luZzpwcmV2aWV3LXRva2VuLTIwMjY='
  }
}

function clearInputs() {
  if (mode.value === 'encode') {
    username.value = ''
    password.value = ''
  }
  else {
    decodeInput.value = ''
  }
}
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero
      title="Basic Auth"
      accent="Generator"
      description="Encode or decode HTTP Basic Auth headers in your browser. Copy snippets for cURL, fetch, Unlighthouse, Playwright, Lighthouse CLI, and HTTPie."
      color="emerald"
    />

    <ToolCard icon="i-carbon-password" title="HTTP Basic Authentication" subtitle="Runs in browser" color="emerald" max-width="max-w-4xl">
      <!-- Mode Bar -->
      <div class="p-4 sm:p-6 border-b border-default flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Basic Auth mode" class="inline-flex rounded-lg border border-default p-0.5 bg-muted">
          <button
            type="button"
            :aria-pressed="mode === 'encode'"
            class="min-h-11 px-4 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer"
            :class="mode === 'encode' ? 'bg-elevated text-highlighted shadow-xs' : 'text-muted hover:text-highlighted'"
            @click="mode = 'encode'"
          >
            Encode
          </button>
          <button
            type="button"
            :aria-pressed="mode === 'decode'"
            class="min-h-11 px-4 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer"
            :class="mode === 'decode' ? 'bg-elevated text-highlighted shadow-xs' : 'text-muted hover:text-highlighted'"
            @click="mode = 'decode'"
          >
            Decode
          </button>
        </div>

        <div class="flex items-center gap-2">
          <UButton type="button" size="sm" variant="ghost" color="neutral" class="min-h-11" @click="loadSample">
            Load sample
          </UButton>
          <UButton type="button" size="sm" variant="ghost" color="neutral" class="min-h-11" @click="clearInputs">
            Clear
          </UButton>
        </div>
      </div>

      <!-- Encode View -->
      <div v-if="mode === 'encode'" class="p-4 sm:p-6 space-y-6">
        <p class="text-xs text-muted flex items-center gap-1.5">
          <UIcon name="i-carbon-locked" class="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          Runs locally in your browser. Credentials never leave this page.
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="basic-auth-username" class="block text-sm font-medium text-highlighted mb-1.5">
              Username
            </label>
            <UInput
              id="basic-auth-username"
              v-model="username"
              placeholder="staging"
              size="lg"
              autocomplete="off"
              class="w-full"
            />
          </div>

          <div>
            <label for="basic-auth-password" class="block text-sm font-medium text-highlighted mb-1.5">
              Password
            </label>
            <UInput
              id="basic-auth-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Enter password"
              size="lg"
              autocomplete="off"
              class="w-full"
            >
              <template #trailing>
                <button
                  type="button"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  class="p-1.5 text-muted hover:text-highlighted cursor-pointer"
                  @click="showPassword = !showPassword"
                >
                  <UIcon :name="showPassword ? 'i-carbon-view-off' : 'i-carbon-view'" class="size-4" aria-hidden="true" />
                </button>
              </template>
            </UInput>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div class="flex-1">
            <label for="basic-auth-url" class="block text-sm font-medium text-highlighted mb-1.5">
              Target URL for snippets
            </label>
            <UInput
              id="basic-auth-url"
              v-model="targetUrl"
              placeholder="https://staging.example.com"
              size="lg"
              icon="i-carbon-globe"
              class="w-full"
            />
          </div>

          <div class="pb-1.5">
            <USwitch
              v-model="useEnvVar"
              label="Use environment variable"
              description="Safer for committed configs"
            />
          </div>
        </div>

        <UAlert
          v-if="encoded?.hasColonInUsername"
          color="warning"
          variant="subtle"
          icon="i-carbon-warning"
          title="Username contains a colon"
          description="RFC 7617 forbids colons in Basic Auth usernames. Servers split credentials on the first colon."
        />

        <!-- Generated Header & Snippets -->
        <div v-if="encoded && snippets" class="space-y-4 pt-2 border-t border-default">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Snippet format" class="flex flex-wrap gap-1.5">
              <button
                v-for="tab in tabItems"
                :key="tab.id"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.id"
                class="min-h-11 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors border cursor-pointer"
                :class="activeTab === tab.id
                  ? 'bg-default text-highlighted border-accented shadow-xs'
                  : 'bg-transparent text-muted border-transparent hover:text-highlighted hover:bg-muted/60'"
                @click="activeTab = tab.id"
              >
                {{ tab.label }}
              </button>
            </div>

            <UButton
              type="button"
              size="sm"
              color="primary"
              :icon="copiedKey === activeTab ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              class="min-h-11 cursor-pointer"
              @click="copyText(activeTab, activeSnippet)"
            >
              {{ copiedKey === activeTab ? 'Copied' : 'Copy snippet' }}
            </UButton>
          </div>

          <div class="rounded-xl border border-default bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] p-4 overflow-x-auto">
            <pre class="font-mono text-sm text-[var(--ul-chalk)] whitespace-pre-wrap break-all">{{ activeSnippet }}</pre>
          </div>

          <!-- Env var export helper when env mode is ON -->
          <div
            v-if="useEnvVar && activeTab !== 'raw'"
            class="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div class="min-w-0 space-y-0.5">
              <span class="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 block">
                Set the environment variable locally or in CI:
              </span>
              <code class="font-mono text-xs text-highlighted break-all">{{ envExportLine }}</code>
            </div>
            <UButton
              type="button"
              size="xs"
              color="neutral"
              variant="outline"
              :icon="copiedKey === 'env-export' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
              class="shrink-0 min-h-9 sm:min-h-7 cursor-pointer"
              @click="copyText('env-export', envExportLine)"
            >
              {{ copiedKey === 'env-export' ? 'Copied' : 'Copy export' }}
            </UButton>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span class="font-mono break-all">Base64 token: {{ encoded.token }}</span>
            <button
              type="button"
              class="font-medium text-primary hover:underline min-h-8 px-1 cursor-pointer"
              @click="copyText('token', encoded.token)"
            >
              {{ copiedKey === 'token' ? 'Token copied' : 'Copy raw Base64' }}
            </button>
          </div>

          <div class="rounded-xl border border-default bg-muted/40 p-4 space-y-2 text-xs text-muted">
            <p class="font-semibold text-highlighted">
              Security and debugging notes
            </p>
            <ul class="space-y-1.5 list-disc pl-4">
              <li>
                <strong>HTTPS required:</strong> Base64 is reversible encoding. Anyone who intercepts the header can decode it, so serve Basic Auth over HTTPS only.
              </li>
              <li>
                <strong>CORS preflight:</strong> Browsers omit <code class="font-mono text-default">Authorization</code> on <code class="font-mono text-default">OPTIONS</code> preflight requests. Return <code class="font-mono text-default">204</code> with <code class="font-mono text-default">Access-Control-Allow-Headers: Authorization</code> so cross-origin <code class="font-mono text-default">fetch()</code> calls succeed.
              </li>
              <li>
                <strong>Browser credential caching:</strong> Browsers cache Basic Auth credentials per realm until the session ends or the server returns <code class="font-mono text-default">401</code>.
              </li>
            </ul>
          </div>
        </div>

        <ToolEmptyState
          v-else
          icon="i-carbon-password"
          message="Enter a username and password to generate your header"
          hint="Supports UTF-8 characters and outputs Raw Header, cURL, fetch(), unlighthouse.config.ts, Playwright, Lighthouse CLI, and HTTPie."
        />
      </div>

      <!-- Decode View -->
      <div v-else class="p-4 sm:p-6 space-y-5">
        <p class="text-xs text-muted flex items-center gap-1.5">
          <UIcon name="i-carbon-locked" class="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          Decoding runs locally in your browser. Nothing is sent over the network.
        </p>

        <div>
          <label for="basic-auth-decode-input" class="block text-sm font-medium text-highlighted mb-1.5">
            Authorization header or Base64 token
          </label>
          <UTextarea
            id="basic-auth-decode-input"
            v-model="decodeInput"
            :rows="3"
            size="md"
            placeholder="Authorization: Basic dXNlcjpwYXNz or dXNlcjpwYXNz"
            class="w-full"
          />
        </div>

        <ToolError :error="decodeError" />

        <div v-if="decoded && decoded._tag === 'ok'" class="space-y-4 pt-2 border-t border-default">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="rounded-xl border border-default bg-default p-4 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-muted">Username</span>
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  :icon="copiedKey === 'decoded-user' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                  class="cursor-pointer"
                  @click="copyText('decoded-user', decoded.username)"
                >
                  {{ copiedKey === 'decoded-user' ? 'Copied' : 'Copy' }}
                </UButton>
              </div>
              <div class="font-mono text-sm text-highlighted break-all">
                {{ decoded.username || '(empty)' }}
              </div>
            </div>

            <div class="rounded-xl border border-default bg-default p-4 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-muted">Password</span>
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  :icon="copiedKey === 'decoded-pass' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
                  class="cursor-pointer"
                  @click="copyText('decoded-pass', decoded.password)"
                >
                  {{ copiedKey === 'decoded-pass' ? 'Copied' : 'Copy' }}
                </UButton>
              </div>
              <div class="font-mono text-sm text-highlighted break-all">
                {{ decoded.password || '(empty)' }}
              </div>
            </div>
          </div>

          <div class="flex justify-end">
            <UButton
              type="button"
              size="sm"
              color="primary"
              variant="soft"
              icon="i-carbon-arrow-right"
              class="min-h-11 cursor-pointer"
              @click="loadDecodedIntoEncode"
            >
              Load into Encode &amp; snippets
            </UButton>
          </div>
        </div>

        <ToolEmptyState
          v-else-if="!decodeError"
          icon="i-carbon-password"
          message="Paste an Authorization: Basic header to decode it"
          hint="Accepts the full header line, Basic prefix, or raw Base64 token."
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback
          tool-id="basic-auth-generator"
          :ready="hasOutput"
          :has-error="Boolean(decodeError)"
          :context="{ mode }"
        />
        <ToolFaq :faqs="faqs" color="emerald" />
      </div>
    </section>

    <section class="px-3 sm:px-6 lg:px-8 pb-16">
      <div class="max-w-4xl mx-auto">
        <div class="rounded-2xl bg-elevated border border-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted mb-2">
            Audit password-protected staging sites automatically
          </h2>
          <p class="text-sm sm:text-base text-muted mb-5 max-w-2xl">
            Unlighthouse passes custom headers or login cookies to every discovered route during a Lighthouse scan.
          </p>
          <div class="flex flex-wrap gap-3">
            <UButton to="/v1/guide/getting-started/installation" color="neutral" size="lg" trailing-icon="i-carbon-arrow-right" class="min-h-11">
              Try Unlighthouse v1
            </UButton>
            <UButton to="/learn-lighthouse/playwright/authentication" variant="outline" color="neutral" size="lg" class="min-h-11">
              Authenticated Lighthouse guide
            </UButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
