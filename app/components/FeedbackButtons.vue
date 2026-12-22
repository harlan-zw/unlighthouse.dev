<script lang="ts" setup>
import type { CommentFeedbackSchemaOutput, FeedbackReason, ThumbsFeedbackResponse } from '~~/types/schemas'
import type { FormSubmitEvent } from '#ui/types'
import { CommentFeedbackSchema, DOC_FEEDBACK_REASONS } from '~~/types/schemas'

const { editLink } = defineProps<{
  editLink: string
}>()

const thumbSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const commentSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const showCommentForm = ref(false)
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

watch(() => route.path, () => {
  thumbSubmissionStatus.value = false
  commentSubmissionStatus.value = false
  showCommentForm.value = false
  selectedReason.value = undefined
  reasonStatus.value = 'idle'
  thumbsResponse.value = undefined
  state.comment = undefined
})

async function focusCommentField() {
  await nextTick()
  commentField.value?.querySelector('textarea')?.focus()
}

function thumbs(vote: 'up' | 'down') {
  thumbSubmissionStatus.value = 'loading'
  $fetch<ThumbsFeedbackResponse>('/api/feedback-thumbs', {
    method: 'POST',
    body: { thumbs: vote, path: route.path },
  })
    .then((response) => {
      thumbSubmissionStatus.value = 'submitted'
      thumbsResponse.value = response
      showCommentForm.value = true
      if (vote === 'down')
        focusCommentField()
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
        feedbackId: thumbsResponse.value?.feedbackId,
        reason,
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
        thumbFeedbackId: thumbsResponse.value?.feedbackId,
        reason: selectedReason.value,
      },
    })
    commentSubmissionStatus.value = 'submitted'
    showCommentForm.value = false
    toast.add({ title: 'Feedback sent', description: 'Thanks for helping improve this page.', color: 'success' })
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
  <div class="pt-6 border-t border-default">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span class="text-sm font-medium text-muted">
          Was this page helpful?
        </span>
        <div
          v-if="thumbSubmissionStatus === 'submitted' && thumbsResponse"
          class="flex items-center gap-2 text-sm text-toned"
          role="status"
          aria-live="polite"
        >
          <UIcon
            :name="thumbsResponse.thumbs === 'up' ? 'i-carbon-thumbs-up' : 'i-carbon-thumbs-down'"
            class="size-4 text-primary"
          />
          <span>Thanks for the feedback!</span>
          <span
            v-if="thumbsResponse.thumbs === 'up' && otherUpCount > 0"
            class="text-dimmed"
          >{{ otherUpCount }} {{ otherUpCount > 1 ? 'others agree' : 'other agrees' }}</span>
        </div>
        <div
          v-else
          class="flex items-center gap-2"
          :class="thumbSubmissionStatus === 'loading' && 'pointer-events-none opacity-50'"
        >
          <button
            type="button"
            :disabled="thumbSubmissionStatus === 'loading'"
            class="group flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-default px-3.5 text-sm font-medium text-toned transition-[color,background-color,border-color,scale] duration-150 ease-out hover:border-success/40 hover:bg-success/10 hover:text-success motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-9 sm:px-3"
            @click="thumbs('up')"
          >
            <UIcon
              name="i-carbon-thumbs-up"
              class="size-4 shrink-0 transition-transform duration-150 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-px motion-reduce:transition-none"
            />
            Yes
          </button>
          <button
            type="button"
            :disabled="thumbSubmissionStatus === 'loading'"
            class="group flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-default px-3.5 text-sm font-medium text-toned transition-[color,background-color,border-color,scale] duration-150 ease-out hover:border-error/40 hover:bg-error/10 hover:text-error motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-9 sm:px-3"
            @click="thumbs('down')"
          >
            <UIcon
              name="i-carbon-thumbs-down"
              class="size-4 shrink-0 transition-transform duration-150 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-y-px motion-reduce:transition-none"
            />
            No
          </button>
        </div>
      </div>

      <button
        v-if="!showCommentForm && commentSubmissionStatus !== 'submitted'"
        type="button"
        class="min-h-11 sm:min-h-0 text-sm text-muted hover:text-highlighted underline underline-offset-4 transition-colors motion-reduce:transition-none cursor-pointer"
        @click="showCommentForm = true; focusCommentField()"
      >
        Leave a comment
      </button>
    </div>

    <div v-if="showCommentForm && commentSubmissionStatus !== 'submitted'" class="mt-5 rounded-xl border border-default bg-elevated p-4 sm:p-5 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-semibold text-highlighted">Anything we could improve?</span>
        <button
          aria-label="Dismiss feedback form"
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 rounded-full text-muted hover:text-highlighted hover:bg-default transition-colors motion-reduce:transition-none cursor-pointer"
          @click="showCommentForm = false"
        >
          <UIcon name="i-carbon-close" class="size-4" aria-hidden="true" />
        </button>
      </div>

      <fieldset v-if="thumbsResponse?.thumbs === 'down'" class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <legend class="text-xs font-medium text-muted">
            What missed the mark?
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
            v-for="option in DOC_FEEDBACK_REASONS"
            :key="option.value"
            type="button"
            :aria-pressed="selectedReason === option.value"
            :disabled="reasonStatus === 'saving'"
            class="inline-flex min-h-11 sm:min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-[color,background-color,border-color,scale] duration-150 ease-out motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-60"
            :class="selectedReason === option.value
              ? 'border-transparent bg-inverted text-inverted font-medium shadow-2xs'
              : 'border-default bg-default text-toned hover:border-accented hover:bg-muted/50 hover:text-highlighted'"
            @click="selectReason(option.value)"
          >
            <UIcon
              v-if="selectedReason === option.value"
              name="i-carbon-checkmark"
              class="size-3.5 shrink-0 text-[#34D399] dark:text-[#047857]"
              aria-hidden="true"
            />
            <span>{{ option.label }}</span>
          </button>
        </div>
      </fieldset>

      <p class="text-sm text-muted">
        <NuxtLink :to="editLink" target="_blank" class="text-highlighted underline underline-offset-4">
          Edit this page on GitHub
        </NuxtLink>
        or leave an anonymous note below.
      </p>

      <UForm :schema="CommentFeedbackSchema" :state="state" class="space-y-3" :validate-on="['change']" @submit="onSubmit">
        <div ref="commentField">
          <UFormField :label="thumbsResponse?.thumbs === 'down' ? 'Details (optional)' : 'Comment'" name="comment">
            <UTextarea v-model="state.comment" class="w-full" />
          </UFormField>
        </div>
        <UButton type="submit" size="sm" color="primary" :loading="commentSubmissionStatus === 'loading'">
          {{ commentSubmissionStatus === 'loading' ? 'Submitting…' : 'Submit' }}
        </UButton>
      </UForm>
    </div>
  </div>
</template>
