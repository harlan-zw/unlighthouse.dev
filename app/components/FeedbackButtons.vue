<script lang="ts" setup>
import type { CommentFeedbackSchemaOutput, ThumbsFeedbackResponse } from '~~/types/schemas'
import type { FormSubmitEvent } from '#ui/types'
import { CommentFeedbackSchema } from '~~/types/schemas'

const { editLink } = defineProps<{
  editLink: string
}>()

const thumbSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const commentSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const showCommentForm = ref(false)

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
          : 'Could not submit feedback',
        color: 'error',
      })
    })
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
        : 'Could not submit feedback',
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
            class="group flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-default px-3.5 text-sm font-medium text-toned transition-[color,background-color,border-color,scale] duration-150 ease-out hover:border-success/40 hover:bg-success/10 hover:text-success motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-9 sm:px-3"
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
            class="group flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-default px-3.5 text-sm font-medium text-toned transition-[color,background-color,border-color,scale] duration-150 ease-out hover:border-error/40 hover:bg-error/10 hover:text-error motion-safe:active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-9 sm:px-3"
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

    <div v-if="showCommentForm && commentSubmissionStatus !== 'submitted'" class="mt-5 rounded-xl border border-default bg-elevated p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="text-sm font-semibold text-highlighted">Anything we could improve?</span>
        <button
          aria-label="Dismiss feedback form"
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 rounded-md text-muted hover:text-highlighted hover:bg-default transition-colors motion-reduce:transition-none cursor-pointer"
          @click="showCommentForm = false"
        >
          <UIcon name="i-carbon-close" class="size-4" aria-hidden="true" />
        </button>
      </div>
      <p class="text-sm text-muted mb-4">
        Help us improve this page.
        <NuxtLink :to="editLink" target="_blank" class="text-highlighted underline underline-offset-4">
          Edit this page on GitHub
        </NuxtLink>
        or provide anonymous feedback below.
      </p>
      <UForm :schema="CommentFeedbackSchema" :state="state" class="space-y-3" :validate-on="['change']" @submit="onSubmit">
        <div ref="commentField">
          <UFormField label="Comments" name="comment">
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
