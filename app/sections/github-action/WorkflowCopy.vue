<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { highlightCode } from '~~/shared/rangi'

const { yaml, file } = defineProps<{ yaml: string, file?: string }>()
const highlighted = computed(() => highlightCode(yaml, 'yaml'))
const state = ref<'idle' | 'copying' | 'copied' | 'failed'>('idle')
const expanded = ref(false)
const { start, stop } = useTimeoutFn(() => {
  state.value = 'idle'
}, 2000, { immediate: false })

watch(() => yaml, () => {
  stop()
  state.value = 'idle'
})

async function copyYaml() {
  const source = yaml
  stop()
  state.value = 'copying'
  try {
    await navigator.clipboard.writeText(source)
    if (source === yaml) {
      state.value = 'copied'
      start()
    }
  }
  catch {
    if (source === yaml)
      state.value = 'failed'
  }
}
</script>

<template>
  <div class="rounded-lg border border-default bg-elevated overflow-hidden">
    <div class="flex flex-wrap justify-between items-center gap-x-2 gap-y-1 px-3 py-2 border-b border-default">
      <a
        v-if="file" :download="file" :href="`data:text/yaml;charset=utf-8,${encodeURIComponent(yaml)}`"
        :aria-label="`Download ${file}`" class="inline-flex items-center min-h-11 gap-1.5 text-sm text-toned hover:underline hover:text-highlighted"
      >
        <UIcon name="i-carbon-download" aria-hidden="true" />
        <code class="wrap-anywhere">{{ file }}</code>
      </a>
      <span v-else class="font-semibold">Build steps</span>
      <UButton
        color="neutral" size="lg" class="min-h-11" :loading="state === 'copying'"
        :icon="state === 'copied' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
        @click="copyYaml"
      >
        <span aria-live="polite">{{ state === 'copied' ? 'Copied' : file ? 'Copy workflow' : 'Copy steps' }}</span>
      </UButton>
    </div>
    <p v-if="state === 'failed'" role="alert" class="px-4 pt-3 text-error">
      Clipboard unavailable. Select and copy the YAML below.
    </p>
    <pre tabindex="0" :aria-label="file ?? 'Build steps'" class="scheme-light dark:scheme-dark overflow-auto p-4 font-mono text-sm leading-6 focus-visible:outline-inset focus-visible:outline-2" :class="expanded ? 'max-h-[65vh] whitespace-pre-wrap wrap-anywhere' : 'max-h-48'"><code :class="highlighted.className" v-html="highlighted.html" /></pre>
    <button
      type="button" class="w-full flex items-center justify-center gap-2 min-h-12 text-sm font-semibold border-t border-default text-toned hover:bg-muted hover:text-highlighted cursor-pointer"
      :aria-expanded="expanded" @click="expanded = !expanded"
    >
      {{ expanded ? 'Collapse YAML' : 'Expand YAML' }}
      <UIcon :name="expanded ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'" aria-hidden="true" />
    </button>
  </div>
</template>
