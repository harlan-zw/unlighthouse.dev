<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const {
  shareUrl,
  markdown,
  markdownLabel = 'Copy Markdown',
  jsonData,
  jsonFilename = 'report.json',
  csvContent,
  csvFilename = 'report.csv',
} = defineProps<{
  shareUrl?: string
  markdown?: string
  markdownLabel?: string
  jsonData?: unknown
  jsonFilename?: string
  csvContent?: string
  csvFilename?: string
}>()

const toast = useToast()
const { copy: copyShare, copied: shareCopied } = useClipboard({ copiedDuring: 2000 })
const { copy: copyMd, copied: markdownCopied } = useClipboard({ copiedDuring: 2000 })

async function handleCopyShareLink() {
  const target = shareUrl || (import.meta.client
    ? window.location.href
    : '')
  if (!target)
    return
  try {
    await copyShare(target)
  }
  catch (error) {
    console.warn('[ToolActionBar] Failed to copy share link', error)
    toast.add({
      title: 'Could not copy link',
      description: 'Copy the URL directly from your address bar.',
      color: 'error',
    })
  }
}

async function handleCopyMarkdown() {
  if (!markdown)
    return
  try {
    await copyMd(markdown)
  }
  catch (error) {
    console.warn('[ToolActionBar] Failed to copy Markdown', error)
    toast.add({
      title: 'Could not copy Markdown',
      description: 'Clipboard access was blocked by the browser.',
      color: 'error',
    })
  }
}

function downloadBlob(content: string, mimeType: string, filename: string) {
  if (!import.meta.client)
    return
  const blob = new Blob([content], { type: mimeType })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  link.click()
  URL.revokeObjectURL(objectUrl)
}

function handleExportJson() {
  if (jsonData === undefined)
    return
  downloadBlob(JSON.stringify(jsonData, null, 2), 'application/json;charset=utf-8', jsonFilename)
}

function handleExportCsv() {
  if (!csvContent)
    return
  downloadBlob(csvContent, 'text/csv;charset=utf-8', csvFilename)
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <UButton
      type="button"
      size="xs"
      color="neutral"
      variant="outline"
      class="cursor-pointer min-h-11 sm:min-h-8"
      :icon="shareCopied ? 'i-carbon-checkmark' : 'i-carbon-link'"
      @click="handleCopyShareLink"
    >
      {{ shareCopied ? 'Link copied' : 'Copy share link' }}
    </UButton>

    <UButton
      v-if="markdown"
      type="button"
      size="xs"
      color="neutral"
      variant="outline"
      class="cursor-pointer min-h-11 sm:min-h-8"
      :icon="markdownCopied ? 'i-carbon-checkmark' : 'i-carbon-copy'"
      @click="handleCopyMarkdown"
    >
      {{ markdownCopied ? 'Copied' : markdownLabel }}
    </UButton>

    <UButton
      v-if="jsonData !== undefined"
      type="button"
      size="xs"
      color="neutral"
      variant="outline"
      class="cursor-pointer min-h-11 sm:min-h-8"
      icon="i-carbon-download"
      @click="handleExportJson"
    >
      Export JSON
    </UButton>

    <UButton
      v-if="csvContent"
      type="button"
      size="xs"
      color="neutral"
      variant="outline"
      class="cursor-pointer min-h-11 sm:min-h-8"
      icon="i-carbon-document-download"
      @click="handleExportCsv"
    >
      Export CSV
    </UButton>

    <slot />
  </div>
</template>
