<script setup lang="ts">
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
    answer: 'Pass the Authorization header in extraHeaders inside unlighthouse.config.ts. Load the header from an environment variable such as process.env.STAGING_AUTH_HEADER before committing the file.',
  },
]

useToolSeo({
  title: 'Basic Auth Header Generator and Decoder: cURL, fetch, Unlighthouse',
  description: 'Encode or decode HTTP Basic Auth headers client-side with UTF-8 support. Copy Raw Header, cURL, fetch, and unlighthouse.config.ts snippets.',
  keywords: [
    'basic auth header',
    'basic auth generator',
    'basic auth decoder',
    'authorization basic header',
  ],
  faqs,
})

type Mode = 'encode' | 'decode'
type SnippetTab = 'raw' | 'curl' | 'fetch' | 'unlighthouse'

const mode = ref<Mode>('encode')
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const targetUrl = ref('https://staging.example.com')
const activeTab = ref<SnippetTab>('raw')

const decodeInput = ref('')
const copiedKey = ref<string | null>(null)

const encoded = computed(() => {
  if (!username.value && !password.value)
    return null
  return encodeBasicAuth(username.value, password.value)
})

const snippets = computed(() => {
  if (!encoded.value)
    return null
  return buildBasicAuthSnippets(encoded.value.headerValue, targetUrl.value)
})

const decoded = computed(() => {
  if (!decodeInput.value.trim())
    return null
  return decodeBasicAuth(decodeInput.value)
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
]

const activeSnippet = computed(() => {
  if (!snippets.value)
    return ''
  return snippets.value[activeTab.value]
})

async function copyText(key: string, value: string) {
  if (!import.meta.client || !value)
    return
  await navigator.clipboard.writeText(value)
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key)
      copiedKey.value = null
  }, 2000)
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
      description="Encode or decode HTTP Basic Auth headers in your browser. Copy snippets for cURL, fetch, and Unlighthouse."
      color="emerald"
    />

    <ToolCard icon="i-carbon-password" title="HTTP Basic Authentication" subtitle="Runs in browser" color="emerald" max-width="max-w-4xl">
      <!-- Mode Bar -->
      <div class="p-4 sm:p-6 border-b border-default flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Basic Auth mode" class="inline-flex rounded-lg border border-default p-0.5 bg-muted">
          <button
            type="button"
            :aria-pressed="mode === 'encode'"
            class="min-h-11 px-4 py-2 rounded-md text-sm font-medium transition-colors"
            :class="mode === 'encode' ? 'bg-elevated text-highlighted shadow-xs' : 'text-muted hover:text-highlighted'"
            @click="mode = 'encode'"
          >
            Encode
          </button>
          <button
            type="button"
            :aria-pressed="mode === 'decode'"
            class="min-h-11 px-4 py-2 rounded-md text-sm font-medium transition-colors"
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
                  class="p-1.5 text-muted hover:text-highlighted"
                  @click="showPassword = !showPassword"
                >
                  <UIcon :name="showPassword ? 'i-carbon-view-off' : 'i-carbon-view'" class="size-4" aria-hidden="true" />
                </button>
              </template>
            </UInput>
          </div>
        </div>

        <div>
          <label for="basic-auth-url" class="block text-sm font-medium text-highlighted mb-1.5">
            Target URL for snippets
          </label>
          <UInput
            id="basic-auth-url"
            v-model="targetUrl"
            placeholder="https://staging.example.com"
            size="lg"
            icon="i-carbon-earth"
            class="w-full"
          />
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
                class="min-h-11 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors border"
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
              class="min-h-11"
              @click="copyText(activeTab, activeSnippet)"
            >
              {{ copiedKey === activeTab ? 'Copied' : 'Copy snippet' }}
            </UButton>
          </div>

          <div class="rounded-xl border border-default bg-[var(--ul-ink)] dark:bg-[var(--ul-obsidian)] p-4 overflow-x-auto">
            <pre class="font-mono text-sm text-[var(--ul-chalk)] whitespace-pre-wrap break-all">{{ activeSnippet }}</pre>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span class="font-mono break-all">Base64 token: {{ encoded.token }}</span>
            <button
              type="button"
              class="font-medium text-primary hover:underline min-h-8 px-1"
              @click="copyText('token', encoded.token)"
            >
              {{ copiedKey === 'token' ? 'Token copied' : 'Copy raw Base64' }}
            </button>
          </div>

          <p v-if="activeTab === 'unlighthouse'" class="text-xs text-muted">
            Store staging tokens in an environment variable (for example, <code class="font-mono">process.env.STAGING_AUTH_HEADER</code>) before committing <code class="font-mono">unlighthouse.config.ts</code>.
          </p>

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
          hint="Supports UTF-8 characters and outputs Raw Header, cURL, fetch(), and unlighthouse.config.ts."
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

        <UAlert
          v-if="decoded && decoded._tag === 'err'"
          color="error"
          variant="subtle"
          icon="i-carbon-warning-alt"
          :title="decoded.reason"
        />

        <div v-else-if="decoded && decoded._tag === 'ok'" class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-default">
          <div class="rounded-xl border border-default bg-default p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-medium text-muted">Username</span>
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                :icon="copiedKey === 'decoded-user' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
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

        <ToolEmptyState
          v-else
          icon="i-carbon-password"
          message="Paste an Authorization: Basic header to decode it"
          hint="Accepts the full header line, Basic prefix, or raw Base64 token."
        />
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-4xl mx-auto">
        <ToolFeedback tool-id="basic-auth-generator" :ready="hasOutput" :context="{ mode }" />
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
