<script setup lang="ts">
const { data: sponsors } = await useGitHubSponsors()

const people = computed(() => {
  const value = sponsors.value
  if (value?._tag !== 'available')
    return []
  return [
    ...(value.tiers?.top ?? []),
    ...(value.tiers?.gold ?? []),
    ...(value.ungrouped ?? []),
  ].map((entry, index) => ({
    login: entry.login,
    name: entry.name || entry.login,
    avatarUrl: entry.avatarUrl,
    to: entry.websiteUrl || entry.profileUrl,
    named: index < (value.tiers?.top?.length ?? 0),
  }))
})
</script>

<template>
  <section class="flex flex-wrap items-center gap-x-16 gap-y-6">
    <div class="flex-[1_1_300px]">
      <h2 class="ul-landing-heading">
        Free, and funded by its users.
      </h2>
      <a href="https://github.com/sponsors/harlan-zw" target="_blank" rel="noopener" class="mt-2 inline-flex items-center min-h-11 font-semibold text-primary hover:underline underline-offset-4">
        Become a sponsor
      </a>
    </div>
    <ul v-if="people.length" class="flex-[2_1_520px] flex flex-wrap items-center gap-1.5" aria-label="Sponsors">
      <li v-for="person in people" :key="person.login">
        <NuxtLink
          :to="person.to"
          external
          target="_blank"
          :title="person.name"
          class="inline-flex items-center justify-center gap-2.5 min-h-11 min-w-11 rounded-full hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-primary"
          :class="{ 'pr-4': person.named }"
        >
          <NuxtImg v-bind="{ loading: 'lazy', alt: person.named ? '' : person.name } satisfies { loading: 'lazy', alt: string }" width="36" height="36" :src="person.avatarUrl" class="size-9 rounded-full" />
          <span v-if="person.named" class="font-semibold text-highlighted">{{ person.name }}</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
