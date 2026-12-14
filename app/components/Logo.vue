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

function spark(cx: number, rx: number, ry: number): string {
  const dx = Math.round(rx * 0.14)
  const dy = Math.round(ry * 0.15)
  return `M ${cx} ${128 - ry} Q ${cx + dx} ${128 - dy} ${cx + rx} 128 Q ${cx + dx} ${128 + dy} ${cx} ${128 + ry} Q ${cx - dx} ${128 + dy} ${cx - rx} 128 Q ${cx - dx} ${128 - dy} ${cx} ${128 - ry} Z`
}

// 1F-A Square-Balanced Optical Strobe:
// Standard cut (> 20px): 5 overlapping chromatic sparks (cx 76..180, rx 54, ry 98)
// Small cut (<= 20px): 3 bolder sparks (cx 78, 128, 178) so 16px stays crisp
const standardSparks = [
  {
    d: spark(76, 54, 98),
    role: 'anchor',
  },
  {
    d: spark(102, 54, 98),
    role: 'cyan',
  },
  {
    d: spark(128, 54, 98),
    role: 'emerald',
  },
  {
    d: spark(154, 54, 98),
    role: 'amber',
  },
  {
    d: spark(180, 54, 98),
    role: 'coral',
  },
] as const

const smallSparks = [
  {
    d: spark(78, 60, 98),
    role: 'cyan',
  },
  {
    d: spark(128, 60, 98),
    role: 'emerald',
  },
  {
    d: spark(178, 60, 98),
    role: 'coral',
  },
] as const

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
  font-family: var(--font-display, 'Bricolage Grotesque', 'Hubot Sans', sans-serif);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  white-space: nowrap;
}
</style>
