<script lang="ts" setup>
import type { CommentFeedbackSchemaOutput, ThumbsFeedbackResponse } from '~~/types/schemas'
import type { FormSubmitEvent } from '#ui/types'
import { useTimeoutFn } from '@vueuse/core'
import { CommentFeedbackSchema } from '~~/types/schemas'

defineProps<{
  editLink: string
}>()

const thumbSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const commentSubmissionStatus = ref<false | 'loading' | 'submitted'>(false)
const showCommentForm = ref(false)

const toast = useToast()
const route = useRoute()
const thumbsResponse = ref<ThumbsFeedbackResponse>()

const state = reactive<Partial<CommentFeedbackSchemaOutput>>({
  comment: undefined,
})

function thumbsNextStep(val: ThumbsFeedbackResponse) {
  useTimeoutFn(() => {
    thumbSubmissionStatus.value = 'submitted'
    thumbsResponse.value = val
    showCommentForm.value = true
  }, 300)
}

function thumbs(thumbs: 'up' | 'down') {
  thumbSubmissionStatus.value = 'loading'
  $fetch<ThumbsFeedbackResponse>('/api/feedback-thumbs', {
    method: 'POST',
    body: { thumbs, path: route.path },
  })
    .then(thumbsNextStep)
    .catch((error) => {
      thumbSubmissionStatus.value = false
      toast.add({ title: 'Error', description: error.message, color: 'error' })
    })
}

async function onSubmit(event: FormSubmitEvent<CommentFeedbackSchemaOutput>) {
  commentSubmissionStatus.value = 'loading'
  $fetch('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      ...event.data,
      path: route.path,
      thumbFeedbackId: thumbsResponse.value?.feedbackId,
    }),
  })
    .then(() => {
      commentSubmissionStatus.value = 'submitted'
      showCommentForm.value = false
      toast.add({ title: 'Feedback sent', description: 'Thanks for helping improve this page.', color: 'success' })
    })
    .catch((error) => {
      commentSubmissionStatus.value = false
      toast.add({ title: 'Error', description: error.message, color: 'error' })
    })
}
</script>

<template>
  <div class="pt-6 border-t border-default">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <span class="text-sm font-medium text-highlighted">
          Was this page helpful?
        </span>
        <template v-if="thumbSubmissionStatus === 'loading'">
          <UIcon name="i-carbon-in-progress" class="size-5 text-muted animate-spin motion-reduce:animate-none" />
        </template>
        <template v-else-if="thumbSubmissionStatus === 'submitted' && thumbsResponse">
          <div class="flex items-center gap-2 text-sm text-muted">
            <UIcon :name="thumbsResponse.thumbs === 'up' ? 'i-carbon-thumbs-up' : 'i-carbon-thumbs-down'" class="size-4 text-primary" />
            <span v-if="thumbsResponse.thumbs === 'up' && thumbsResponse.stats.up > 0">
              {{ thumbsResponse.stats.up }} {{ thumbsResponse.stats.up > 1 ? 'people agree' : 'person agrees' }}
            </span>
            <span v-else-if="thumbsResponse.thumbs === 'down' && thumbsResponse.stats.down > 0">
              {{ thumbsResponse.stats.down }} {{ thumbsResponse.stats.down > 1 ? 'people agree' : 'person agrees' }}
            </span>
            <span v-else>Thanks for the vote.</span>
          </div>
        </template>
        <div v-else class="flex items-center gap-2">
          <UTooltip text="Helpful">
            <button
              aria-label="This page was helpful"
              type="button"
              class="inline-flex items-center justify-center min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 rounded-lg border border-default bg-elevated text-muted hover:text-success hover:border-success/50 hover:bg-success/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              @click="thumbs('up')"
            >
              <UIcon name="i-carbon-thumbs-up" class="size-4" />
            </button>
          </UTooltip>
          <UTooltip text="Needs work">
            <button
              aria-label="This page needs improvement"
              type="button"
              class="inline-flex items-center justify-center min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 rounded-lg border border-default bg-elevated text-muted hover:text-error hover:border-error/50 hover:bg-error/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              @click="thumbs('down')"
            >
              <UIcon name="i-carbon-thumbs-down" class="size-4" />
            </button>
          </UTooltip>
        </div>
      </div>

      <button
        v-if="!showCommentForm && commentSubmissionStatus !== 'submitted'"
        type="button"
        class="text-sm text-muted hover:text-highlighted underline underline-offset-4 transition-colors cursor-pointer"
        @click="showCommentForm = true"
      >
        Leave a comment
      </button>
    </div>

    <div v-if="showCommentForm && commentSubmissionStatus !== 'submitted'" class="mt-5 rounded-xl border border-default bg-elevated p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="text-sm font-semibold text-highlighted">What could be clearer?</span>
        <button
          aria-label="Dismiss feedback form"
          type="button"
          class="inline-flex items-center justify-center size-8 rounded-md text-muted hover:text-highlighted hover:bg-default transition-colors cursor-pointer"
          @click="showCommentForm = false"
        >
          <UIcon name="i-carbon-close" class="size-4" />
        </button>
      </div>
      <p class="text-sm text-muted mb-4">
        <NuxtLink :to="editLink" target="_blank" class="text-highlighted underline underline-offset-4">
          Edit this page on GitHub
        </NuxtLink>
        or send an anonymous note below.
      </p>
      <UForm :schema="CommentFeedbackSchema" :state="state" class="space-y-3" :validate-on="['change']" @submit="onSubmit">
        <UFormField label="Comment" name="comment">
          <UTextarea v-model="state.comment" class="w-full" />
        </UFormField>
        <UButton type="submit" size="sm" color="primary" :loading="commentSubmissionStatus === 'loading'">
          Send feedback
        </UButton>
      </UForm>
    </div>
  </div>
</template>
