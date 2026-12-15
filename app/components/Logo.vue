<script setup lang="ts">
import { NuxtLink } from '#components'

const {
  size = 26,
  showWordmark = true,
  mono = false,
  to = '/',
} = defineProps<{
  size?: number
  showWordmark?: boolean
  mono?: boolean
  to?: string | false
}>()

// 1F-A Square-Balanced Optical Strobe:
// Standard cut (> 20px): 5 overlapping chromatic sparks (cx 76..180, rx 54, ry 98)
// Small cut (<= 20px): 3 bolder sparks (cx 78, 128, 178) so 16px stays crisp
const standardSparks = SPARK_ROLES.map((role, index) => ({
  role,
  d: sparkPath(76 + index * 26, 54, 98),
}))
const smallSparks = (['cyan', 'emerald', 'coral'] as const).map((role, index) => ({
  role,
  d: sparkPath(78 + index * 50, 60, 98),
}))

const activeSparks = computed(() => size <= 20
  ? smallSparks
  : standardSparks)
</script>

<template>
  <component
    :is="to === false ? 'span' : NuxtLink"
    :to="to === false ? undefined : to"
    class="ul-logo navbar-logo"
    :class="{ 'ul-logo--mono': mono }"
    :aria-label="to === false ? undefined : 'Unlighthouse home'"
  >
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      class="ul-mark shrink-0 block"
    >
      <path
        v-for="s in activeSparks"
        :key="s.role"
        :d="s.d"
        :class="`ul-spark ul-spark--${s.role}`"
      />
    </svg>
    <span
      v-if="showWordmark"
      class="ul-wordmark"
      :style="{ fontSize: `${Math.max(16, Math.round(size * 0.73))}px` }"
    >
      unlighthouse
    </span>
  </component>
</template>

<style scoped>
.ul-logo {
  display: inline-flex;
  align-items: center;
  gap: 0.48em;
  min-height: 44px;
  color: var(--ul-fg, #111316);
  text-decoration: none;
  user-select: none;
}

.ul-mark {
  isolation: isolate;
}

.ul-spark {
  mix-blend-mode: var(--ul-spark-blend, multiply);
}

.ul-spark--anchor {
  fill: var(--ul-spark-anchor, #111316);
  mix-blend-mode: normal;
}

.ul-spark--cyan {
  fill: var(--ul-spark-cyan, #0EA5E9);
}

.ul-spark--emerald {
  fill: var(--ul-spark-emerald, #10B981);
}

.ul-spark--amber {
  fill: var(--ul-spark-amber, #F59E0B);
}

.ul-spark--coral {
  fill: var(--ul-spark-coral, #F43F5E);
}

.ul-logo--mono .ul-spark {
  fill: currentColor;
  mix-blend-mode: normal;
}

.ul-wordmark {
  font-family: var(--font-brand);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  white-space: nowrap;
}
</style>
