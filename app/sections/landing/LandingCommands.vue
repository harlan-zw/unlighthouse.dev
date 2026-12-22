<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { highlightCode } from '~~/shared/rangi'

const { bar } = defineProps<{
  bar: number
}>()

const ways = computed(() => [
  {
    id: 'terminal',
    label: 'Terminal',
    command: 'npx unlighthouse@beta --site https://example.com',
    note: 'Finds your pages, scans them and opens the report in your browser.',
  },
  {
    id: 'ci',
    label: 'CI',
    command: `npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --auditor local --budget ${bar}`,
    note: `Runs full Lighthouse in Chrome and exits with code 1 when a score is below ${bar}.`,
  },
  {
    id: 'agent',
    label: 'Coding agent',
    command: 'claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
    note: 'Gives your agent the scan and its audit tools over MCP.',
  },
])
const activeId = ref('terminal')
const active = computed(() => ways.value.find(way => way.id === activeId.value)!)
const highlighted = computed(() => highlightCode(active.value.command, 'bash'))
const { copy, copied } = useClipboard({ legacy: true })
</script>

<template>
  <section>
    <div class="flex flex-wrap items-end justify-between gap-5">
      <h2 class="ul-landing-heading">
        Run it where you work.
      </h2>
      <div class="ul-segments" role="group" aria-label="Where to run">
        <button v-for="way in ways" :key="way.id" type="button" :aria-pressed="way.id === activeId" @click="activeId = way.id">
          {{ way.label }}
        </button>
      </div>
    </div>
    <div class="mt-7 rounded-xl bg-muted p-5 sm:p-8 flex flex-wrap items-center gap-x-8 gap-y-3">
      <!-- eslint-disable-next-line vue/no-v-html -->
      <code class="flex-[999_1_min(100%,420px)] min-w-0 font-mono text-[15px] leading-relaxed [overflow-wrap:anywhere]" :class="highlighted.className" v-html="highlighted.html" />
      <button type="button" class="ul-primary-button min-w-26" @click="copy(active.command)">
        {{ copied ? 'Copied' : 'Copy' }}
      </button>
      <p class="basis-full text-muted">
        {{ active.note }}
      </p>
    </div>
  </section>
</template>
