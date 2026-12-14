<script setup lang="ts">
defineOptions({
  inheritAttrs: false,
})

defineProps<{
  class?: any
}>()

const slots = useSlots()
const selectedIndex = ref(0)

const tabs = computed(() => slots.default?.().map((slot, index) => {
  return {
    label: slot.props?.filename || slot.props?.label || `${index}`,
    icon: slot.props?.icon,
    component: slot,
  }
}) || [])

const selectedTab = computed(() => tabs.value.find((_, index) => index === selectedIndex.value))
</script>

<template>
  <div class="my-6 rounded-xl border border-default bg-elevated overflow-hidden">
    <div role="tablist" class="flex items-center gap-1 border-b border-default bg-default px-2 overflow-x-auto">
      <button
        v-for="(tab, index) in tabs"
        :key="index"
        type="button"
        role="tab"
        :aria-selected="selectedIndex === index"
        class="relative min-h-11 sm:min-h-9 px-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        :class="selectedIndex === index ? 'text-highlighted' : 'text-muted hover:text-highlighted'"
        @click="selectedIndex = index"
      >
        <span>{{ tab.label }}</span>
        <span
          v-if="selectedIndex === index"
          class="absolute inset-x-2 bottom-0 h-0.5 bg-primary"
          aria-hidden="true"
        />
      </button>
    </div>

    <div role="tabpanel" class="p-4">
      <component :is="selectedTab?.component" v-if="selectedTab" hide-header />
    </div>
  </div>
</template>
