<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const {
  site,
  label = 'Scan every route with Unlighthouse',
  description,
} = defineProps<{
  site?: string
  label?: string
  description?: string
}>()

const toast = useToast()
const { copy, copied } = useClipboard({ copiedDuring: 2000 })

const SAFE_HOSTNAME_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*|\[[0-9a-f:.]+\])$/i

const normalizedOrigin = computed(() => {
  const raw = site?.trim()
  if (!raw)
    return 'https://example.com'
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw)
      ? raw
      : `https://${raw}`)
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      && parsed.origin !== 'null'
      && SAFE_HOSTNAME_RE.test(parsed.hostname)
    ) {
      return parsed.origin
    }
    return 'https://example.com'
  }
  catch {
    return 'https://example.com'
  }
})

const command = computed(() => `npx unlighthouse@beta --site '${normalizedOrigin.value}'`)

async function copyCommand() {
  try {
    await copy(command.value)
  }
  catch (error) {
    console.warn('[ToolCliCommand] Failed to copy CLI command', error)
    toast.add({
      title: 'Could not copy command',
      description: 'Select and copy the command manually.',
      color: 'error',
    })
  }
}
</script>

<template>
  <div class="rounded-xl border border-default bg-elevated p-4 sm:p-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="min-w-0 space-y-1">
        <div class="flex items-center gap-2 text-sm font-semibold text-highlighted">
          <CategorySpark role="emerald" :size="14" />
          <span>{{ label }}</span>
        </div>
        <p v-if="description" class="text-xs sm:text-sm text-muted leading-relaxed">
          {{ description }}
        </p>
      </div>

      <div class="flex items-center gap-2 rounded-lg border border-default bg-default px-3 py-2 min-w-0">
        <UIcon name="i-carbon-terminal" class="size-4 shrink-0 text-muted" aria-hidden="true" />
        <code class="font-mono text-xs sm:text-sm text-highlighted truncate select-all">{{ command }}</code>
        <UButton
          type="button"
          size="xs"
          color="neutral"
          variant="soft"
          class="ml-auto shrink-0 cursor-pointer min-h-9 sm:min-h-7"
          :icon="copied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
          :aria-label="copied ? 'Command copied' : 'Copy Unlighthouse CLI command'"
          @click="copyCommand"
        >
          {{ copied ? 'Copied' : 'Copy' }}
        </UButton>
      </div>
    </div>
  </div>
</template>
