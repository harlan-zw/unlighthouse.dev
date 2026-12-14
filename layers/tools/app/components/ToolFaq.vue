<script setup lang="ts">
interface FAQ {
  question: string
  answer: string
}

defineProps<{
  faqs: FAQ[]
  color?: 'emerald' | 'blue' | 'green' | 'sky' | 'cyan' | 'red' | 'rose' | 'amber' | 'orange'
}>()
</script>

<template>
  <section class="mt-16">
    <h2 class="text-xl font-semibold text-highlighted mb-5">
      Frequently Asked Questions
    </h2>

    <div class="divide-y divide-default rounded-xl border border-default bg-elevated overflow-hidden">
      <details
        v-for="(faq, index) in faqs"
        :key="index"
        :open="index === 0"
        class="group"
      >
        <summary class="flex items-center justify-between gap-4 min-h-11 px-5 py-4 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden hover:bg-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary">
          <h3 class="flex-1 font-medium text-highlighted leading-snug text-base">
            {{ faq.question }}
          </h3>

          <span class="relative size-5 shrink-0 text-muted" aria-hidden="true">
            <UIcon
              name="i-carbon-add"
              class="absolute inset-0 size-5 transition-opacity duration-150 group-open:opacity-0"
            />
            <UIcon
              name="i-carbon-subtract"
              class="absolute inset-0 size-5 transition-opacity duration-150 opacity-0 group-open:opacity-100"
            />
          </span>
        </summary>

        <div class="px-5 pb-4 pt-0.5">
          <p class="text-muted text-sm sm:text-base leading-relaxed">
            {{ faq.answer }}
          </p>
        </div>
      </details>
    </div>
  </section>
</template>
