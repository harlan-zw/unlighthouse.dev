<script setup lang="ts">
defineOptions({
  inheritAttrs: false,
})

defineProps<{
  verbose?: boolean
}>()

const colorMode = useColorMode()

// Computed

const isDark = computed({
  get() {
    return colorMode.value === 'dark'
  },
  set() {
    colorMode.preference = colorMode.value === 'dark'
      ? 'light'
      : 'dark'
  },
})
</script>

<template>
  <UButton
    color="neutral"
    class="cursor-pointer"
    variant="ghost"
    v-bind="{
      ...$attrs,
    }"
    :aria-label="`Switch to ${isDark ? 'light' : 'dark'} mode`"
    @click="isDark = !isDark"
  >
    <UIcon name="i-carbon-sun" class="size-4.5 hidden dark:inline-block" aria-hidden="true" />
    <UIcon name="i-carbon-moon" class="size-4.5 inline-block dark:hidden" aria-hidden="true" />
    <span v-if="verbose" class="hidden dark:inline">Light mode</span>
    <span v-if="verbose" class="inline dark:hidden">Dark mode</span>
  </UButton>
</template>
