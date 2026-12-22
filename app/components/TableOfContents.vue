<script setup lang="ts">
import type { TocLink } from '@harlan-zw/comark-content'
import type { PropType } from 'vue'

defineOptions({
  inheritAttrs: false,
})

defineProps({
  links: {
    type: Array as PropType<TocLink[]>,
    default: () => [],
  },
  class: {
    type: [String, Object, Array] as PropType<any>,
    default: undefined,
  },
  ui: {
    type: Object as PropType<Partial<typeof config>>,
    default: () => ({}),
  },
})

const emit = defineEmits(['move'])

const config = {
  wrapper: 'space-y-2',
  base: 'block text-sm leading-snug',
  active: 'text-highlighted font-medium',
  inactive: 'text-muted hover:text-highlighted transition-colors',
  depth: 'ml-3',
}

async function scrollToHeading(id: string) {
  const encodedId = encodeURIComponent(id)
  await navigateTo(`#${encodedId}`)
  emit('move', id)
}
</script>

<template>
  <ul v-if="links?.length" :class="config.wrapper" class="border-l border-default pl-4">
    <li v-for="link in links" :key="link.text" :class="[config.wrapper, link.depth === 3 && config.depth]">
      <a
        :href="`#${link.id}`"
        :class="[config.base, config.inactive]"
        class="text-sm"
        @click.prevent="scrollToHeading(link.id)"
      >
        {{ link.text }}
      </a>
    </li>
  </ul>
</template>
