<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types'
import type { CommentFeedbackSchemaOutput, FeedbackReason, ThumbsFeedbackResponse } from '../../../../types/schemas'
import { useSessionStorage } from '@vueuse/core'
import { CommentFeedbackSchema, TOOL_FEEDBACK_REASONS } from '../../../../types/schemas'

const { toolId, ready, hasError = false, context } = defineProps<{
  toolId: string
  /**
   * Whether the tool has produced a result yet. The one comment this widget
   * collected in three months was "too slow! jeez!", rated with `hasResult:
   * false` while the request was still running. Rating something that has not
   * happened yet cannot say anything useful about it, so the widget waits.
   */
  ready?: boolean
  /** Shows the widget after a failed run so visitors can report load errors. */
  hasError?: boolean
  context?: Record<string, unknown>
}>()

// Defer the persisted read so SSR and the first client render both show the
// default card state; applying a stored dismissal during setup mismatches the
// server HTML during hydration.
const hidden = useSessionStorage(() => `tool-feedback-hidden:${toolId}`, false, { initOnMounted: true })

const thumbSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const commentSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const selectedReason = ref<FeedbackReason | undefined>(undefined)
const reasonStatus = ref<'idle' | 'saving' | 'saved'>('idle')

const toast = useToast()
const route = useRoute()
const thumbsResponse = ref<ThumbsFeedbackResponse>()
const commentField = ref<HTMLElement | null>(null)
const otherUpCount = computed(() => Math.max(0, (thumbsResponse.value?.stats.up ?? 0) - 1))

const state = reactive<Partial<CommentFeedbackSchemaOutput>>({
  comment: undefined,
})

async function focusCommentField() {
  await nextTick()
  commentField.value?.querySelector('textarea')?.focus()
}

function thumbs(vote: 'up' | 'down') {
  thumbSubmissionStatus.value = 'loading'
  $fetch<ThumbsFeedbackResponse>('/api/feedback-thumbs', {
    method: 'POST',
    body: {
      thumbs: vote,
      path: route.path,
      toolId,
      context,
    },
  })
    .then((response) => {
      thumbSubmissionStatus.value = 'submitted'
      thumbsResponse.value = response
      if (vote === 'down') {
        state.comment = ''
        focusCommentField()
      }
    })
    .catch((error: unknown) => {
      thumbSubmissionStatus.value = false
      toast.add({
        title: 'Feedback not sent',
        description: error instanceof Error
          ? error.message
          : 'Could not save feedback. Try again in a moment.',
        color: 'error',
      })
    })
}

async function selectReason(reason: FeedbackReason) {
  if (selectedReason.value === reason || reasonStatus.value === 'saving')
    return

  const previous = selectedReason.value
  selectedReason.value = reason
  reasonStatus.value = 'saving'

  try {
    const response = await $fetch<ThumbsFeedbackResponse>('/api/feedback-thumbs', {
      method: 'POST',
      body: {
        thumbs: 'down',
        path: route.path,
        toolId,
        feedbackId: thumbsResponse.value?.feedbackId,
        reason,
        context,
      },
    })
    thumbsResponse.value = response
    reasonStatus.value = 'saved'
  }
  catch (error: unknown) {
    selectedReason.value = previous
    reasonStatus.value = previous ? 'saved' : 'idle'
    toast.add({
      title: 'Feedback not sent',
      description: error instanceof Error
        ? error.message
        : 'Could not save feedback. Try again in a moment.',
      color: 'error',
    })
  }
}

async function onSubmit(event: FormSubmitEvent<CommentFeedbackSchemaOutput>) {
  commentSubmissionStatus.value = 'loading'
  try {
    await $fetch('/api/feedback', {
      method: 'POST',
      body: {
        ...event.data,
        path: route.path,
        toolId,
        thumbFeedbackId: thumbsResponse.value?.feedbackId,
        reason: selectedReason.value,
        context,
      },
    })
    commentSubmissionStatus.value = 'submitted'
    toast.add({ title: 'Feedback sent', description: 'Thanks for helping improve this tool.', color: 'success' })
  }
  catch (error: unknown) {
    commentSubmissionStatus.value = false
    toast.add({
      title: 'Feedback not sent',
      description: error instanceof Error
        ? error.message
        : 'Could not save feedback. Try again in a moment.',
      color: 'error',
    })
  }
}
</script>

<template>
  <UCard v-if="(ready !== false || hasError) && !hidden" class="mt-6">
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
      <div class="min-w-0">
        <div class="text-sm font-medium text-highlighted">
          Was this tool helpful?
        </div>
        <p class="text-xs text-muted mt-0.5">
          Your feedback helps us improve
        </p>
      </div>

      <div class="col-span-2 row-start-2 flex flex-wrap items-center gap-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <template v-if="thumbSubmissionStatus === 'submitted'">
          <div v-if="thumbsResponse?.thumbs === 'up'" class="flex items-center gap-2 text-success" role="status" aria-live="polite">
            <UIcon name="i-carbon-thumbs-up-filled" class="w-5 h-5" />
            <span class="text-sm">
              <template v-if="otherUpCount > 0">
                Thanks! {{ otherUpCount }} {{ otherUpCount > 1 ? 'others agree' : 'other agrees' }}
              </template>
              <template v-else>
                Thanks for the feedback
              </template>
            </span>
          </div>
          <div v-else class="flex items-center gap-2 text-muted" role="status" aria-live="polite">
            <UIcon name="i-carbon-thumbs-down-filled" class="w-5 h-5" />
            <span class="text-sm">Thanks for the feedback</span>
          </div>
        </template>
        <template v-else>
          <UButton
            type="button"
            class="min-h-11 cursor-pointer sm:min-h-8"
            size="sm"
            color="neutral"
            variant="soft"
            :loading="thumbSubmissionStatus === 'loading'"
            @click="thumbs('up')"
          >
            <UIcon name="i-carbon-thumbs-up" class="w-4 h-4" />
            <span>Useful</span>
          </UButton>
          <UButton
            type="button"
            class="min-h-11 cursor-pointer sm:min-h-8"
            size="sm"
            color="neutral"
            variant="soft"
            :loading="thumbSubmissionStatus === 'loading'"
            @click="thumbs('down')"
          >
            <UIcon name="i-carbon-thumbs-down" class="w-4 h-4" />
            <span>Needs work</span>
          </UButton>
        </template>
      </div>

      <UButton
        type="button"
        variant="ghost"
        color="neutral"
        size="xs"
        icon="i-carbon-close"
        aria-label="Dismiss feedback"
        class="col-start-2 row-start-1 min-h-11 min-w-11 justify-center sm:col-start-3 sm:min-h-8 sm:min-w-8 cursor-pointer"
        @click="hidden = true"
      />
    </div>

    <div
      v-if="thumbSubmissionStatus === 'submitted' && thumbsResponse?.thumbs === 'down' && commentSubmissionStatus !== 'submitted'"
      class="mt-4 pt-4 border-t border-default space-y-4"
    >
      <fieldset class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <legend class="text-xs font-medium text-muted">
            What went wrong?
          </legend>
          <span
            v-if="reasonStatus === 'saved'"
            class="text-xs font-medium text-primary"
            role="status"
            aria-live="polite"
          >
            Saved
          </span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="option in TOOL_FEEDBACK_REASONS"
            :key="option.value"
            type="button"
            :aria-pressed="selectedReason === option.value"
            :disabled="reasonStatus === 'saving'"
            class="inline-flex min-h-11 sm:min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 text-sm font-semibold transition-[color,background-color,border-color,scale] duration-150 ease-out motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-60"
            :class="selectedReason === option.value
              ? 'border-accented bg-(--ui-bg-control) text-highlighted font-medium shadow-2xs'
              : 'border-default bg-elevated text-toned hover:border-accented hover:bg-(--ui-bg-control) hover:text-highlighted'"
            @click="selectReason(option.value)"
          >
            <UIcon
              v-if="selectedReason === option.value"
              name="i-carbon-checkmark"
              class="size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{{ option.label }}</span>
          </button>
        </div>
      </fieldset>

      <UForm :schema="CommentFeedbackSchema" :state="state" class="space-y-3" :validate-on="['change']" @submit="onSubmit">
        <div ref="commentField">
          <UFormField label="Details (optional)" name="comment">
            <UTextarea
              v-model="state.comment"
              placeholder="Add context if you want…"
              class="w-full"
              :rows="2"
            />
          </UFormField>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <UButton
            type="submit"
            size="xs"
            color="primary"
            :loading="commentSubmissionStatus === 'loading'"
            class="min-h-11 w-full justify-center sm:min-h-8 sm:w-auto cursor-pointer"
          >
            {{ commentSubmissionStatus === 'loading' ? 'Submitting…' : 'Submit feedback' }}
          </UButton>
          <UButton
            type="button"
            size="xs"
            variant="ghost"
            color="neutral"
            class="min-h-11 w-full justify-center sm:min-h-8 sm:w-auto cursor-pointer"
            @click="commentSubmissionStatus = 'submitted'"
          >
            Skip
          </UButton>
        </div>
      </UForm>
    </div>
  </UCard>
</template>
