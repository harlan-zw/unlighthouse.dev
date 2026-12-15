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
    <div class="border-b border-default p-2">
      <div role="tablist" class="ul-segments">
        <button
          v-for="(tab, index) in tabs"
          :key="index"
          type="button"
          role="tab"
          :aria-selected="selectedIndex === index"
          @click="selectedIndex = index"
        >
          <span>{{ tab.label }}</span>
        </button>
      </div>
    </div>

    <div role="tabpanel" class="p-4">
      <component :is="selectedTab?.component" v-if="selectedTab" hide-header />
    </div>
  </div>
</template>
