<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const { packageName } = defineProps<{
  packageName: string
}>()

const runners = { npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx' } as const
type Runner = keyof typeof runners
const runnerNames = Object.keys(runners) as Runner[]

const runner = ref<Runner>('npm')
const site = ref('')
const url = computed(() => {
  const value = site.value.trim().replace(/[^\w.:/?=%-]/g, '') || 'example.com'
  return /^https?:\/\//.test(value)
    ? value
    : `https://${value}`
})
const command = computed(() => `${runners[runner.value]} ${packageName} --site ${url.value}`)
const { copy, copied } = useClipboard({ legacy: true })
</script>

<template>
  <div class="not-prose mb-8 rounded-2xl bg-muted p-4">
    <label for="install-site" class="block mb-1.5 font-semibold text-highlighted">Your site</label>
    <input
      id="install-site"
      v-model="site"
      type="text"
      inputmode="url"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      placeholder="example.com"
      class="w-full h-11 px-3.5 rounded-[10px] border border-default bg-default font-mono text-base text-highlighted placeholder:text-dimmed focus-visible:outline-2 focus-visible:outline-primary"
      @keydown.stop
    >
    <div class="mt-3.5 flex flex-wrap items-center justify-between gap-2">
      <div class="ul-segments !p-0" role="group" aria-label="Package manager">
        <button v-for="name in runnerNames" :key="name" type="button" :aria-pressed="name === runner" @click="runner = name">
          {{ name }}
        </button>
      </div>
      <button type="button" class="ul-primary-button min-w-24" @click="copy(command)">
        {{ copied ? 'Copied' : 'Copy' }}
      </button>
    </div>
    <code class="block mt-3.5 font-mono text-[15px] leading-relaxed text-highlighted [overflow-wrap:anywhere]">{{ command }}</code>
  </div>
</template>
