<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'

const { yaml, snippet = false } = defineProps<{ yaml: string, snippet?: boolean }>()
const state = ref<'idle' | 'copying' | 'copied' | 'failed'>('idle')
const { start, stop } = useTimeoutFn(() => {
  state.value = 'idle'
}, 2000, { immediate: false })

async function copyYaml() {
  stop()
  state.value = 'copying'
  try {
    // Legacy fallbacks can report success when the browser blocked the write.
    await navigator.clipboard.writeText(yaml)
    state.value = 'copied'
    start()
  }
  catch {
    state.value = 'failed'
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-x-5">
      <UButton
        color="neutral" size="xl" class="min-h-11"
        :variant="snippet ? 'outline' : 'solid'"
        :loading="state === 'copying'" :icon="state === 'copied' ? 'i-carbon-checkmark' : 'i-carbon-copy'"
        @click="copyYaml"
      >
        <span aria-live="polite">{{ state === 'copied' ? 'Copied' : snippet ? 'Copy steps' : 'Copy workflow' }}</span>
      </UButton>
      <slot />
    </div>
    <p v-if="state === 'failed'" role="alert" class="mt-3 text-error">
      Clipboard unavailable. Select and copy the YAML below.
    </p>
    <details :open="state === 'failed'" class="mt-2">
      <summary class="py-3 font-semibold cursor-pointer hover:text-primary">
        {{ snippet ? 'Review steps' : 'Review YAML' }}
      </summary>
      <pre tabindex="0" class="mb-4 max-h-96 overflow-auto rounded-lg bg-muted p-4 text-sm leading-relaxed"><code>{{ yaml }}</code></pre>
    </details>
  </div>
</template>
