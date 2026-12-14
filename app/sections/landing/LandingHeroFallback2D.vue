<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

const {
  pointerX = 0,
  pointerY = 0,
  pointerActive = false,
  pulseSeq = 0,
  active = false,
} = defineProps<{
  pointerX?: number
  pointerY?: number
  pointerActive?: boolean
  pulseSeq?: number
  active?: boolean
}>()

const reducedMotion = usePreferredReducedMotion()
const pulseActive = ref(false)
let pulseTimer: ReturnType<typeof setTimeout> | undefined

watch(() => pulseSeq, (seq, prev) => {
  if (!active || seq === prev || seq === 0 || reducedMotion.value === 'reduce')
    return
  pulseActive.value = false
  if (pulseTimer)
    clearTimeout(pulseTimer)
  requestAnimationFrame(() => {
    pulseActive.value = true
    pulseTimer = setTimeout(() => {
      pulseActive.value = false
    }, 780)
  })
})

onBeforeUnmount(() => {
  if (pulseTimer)
    clearTimeout(pulseTimer)
})

const stageVars = computed(() => {
  const isReduced = reducedMotion.value === 'reduce'
  const px = isReduced || !pointerActive
    ? 0.22
    : pointerX
  const py = isReduced || !pointerActive
    ? 0.08
    : pointerY

  return {
    '--ul-caustic-shift': `${(-px * 74).toFixed(1)}px`,
    '--ul-caustic-skew': `${(-px * 28).toFixed(1)}deg`,
    '--ul-caustic-stretch': (1 + Math.max(0, py) * 0.44).toFixed(3),
    '--ul-beam-shift': `${(px * 96).toFixed(1)}px`,
    '--ul-beam-rot': `${(-24 + px * 11).toFixed(1)}deg`,
    '--ul-photo-x': isReduced
      ? '0px'
      : `${(-px * 10).toFixed(1)}px`,
    '--ul-photo-y': isReduced
      ? '0px'
      : `${(-py * 5).toFixed(1)}px`,
  } as Record<string, string>
})
</script>

<template>
  <div
    class="ul-fallback-stage"
    :class="{
      'ul-fallback-stage--active': active,
      'ul-fallback-stage--pulse': pulseActive,
    }"
    :style="stageVars"
    aria-hidden="true"
  >
    <!-- Photoreal gallery studio base (Nano Banana dark companion in dark mode, daylight travertine in light mode) -->
    <img
      src="/brand/hero-stage.webp"
      alt=""
      width="1344"
      height="756"
      fetchpriority="high"
      decoding="sync"
      class="ul-fb-photo block dark:hidden"
    >
    <img
      src="/brand/hero-stage-dark.webp"
      alt=""
      width="1344"
      height="756"
      fetchpriority="high"
      decoding="sync"
      class="ul-fb-photo hidden dark:block"
    >

    <!-- Dynamic cursor-steered diagonal gallery spotlight shaft -->
    <div class="ul-fb-wall-shaft" />

    <!-- Cursor-reactive chromatic caustic ribbons projected over the stone foreground -->
    <div class="ul-fb-caustics-group">
      <span class="ul-fb-caustic ul-fb-caustic--cyan" />
      <span class="ul-fb-caustic ul-fb-caustic--emerald" />
      <span class="ul-fb-caustic ul-fb-caustic--amber" />
      <span class="ul-fb-caustic ul-fb-caustic--coral" />
    </div>

    <!-- Chromatic optical strobe sweep flash on click / Horizon Dock runtime switch -->
    <div class="ul-fb-strobe-sweep" />
  </div>
</template>

<style scoped>
.ul-fallback-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  transition: opacity 0.35s ease;
}

.ul-fallback-stage--active {
  opacity: 1;
}

.ul-fb-photo {
  position: absolute;
  inset: -14px;
  width: calc(100% + 28px);
  height: calc(100% + 28px);
  object-fit: cover;
  object-position: center bottom;
  transform: translate3d(var(--ul-photo-x, 0px), var(--ul-photo-y, 0px), 0);
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.ul-fb-wall-shaft {
  position: absolute;
  top: -26%;
  left: 24%;
  width: 44%;
  height: 118%;
  background: linear-gradient(
    90deg,
    rgba(255, 250, 240, 0) 0%,
    rgba(255, 250, 238, 0.26) 48%,
    rgba(255, 250, 240, 0) 100%
  );
  mix-blend-mode: soft-light;
  filter: blur(30px);
  transform: translate3d(var(--ul-beam-shift, 0px), 0, 0) rotate(var(--ul-beam-rot, -24deg));
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

:global(.dark) .ul-fb-wall-shaft {
  background: linear-gradient(
    90deg,
    rgba(196, 214, 245, 0) 0%,
    rgba(196, 214, 245, 0.16) 48%,
    rgba(196, 214, 245, 0) 100%
  );
  mix-blend-mode: screen;
}

.ul-fb-caustics-group {
  position: absolute;
  left: 50%;
  bottom: 10%;
  width: min(640px, 84vw);
  height: 128px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: clamp(16px, 3vw, 44px);
  mix-blend-mode: multiply;
  opacity: 0.44;
  transform-origin: center top;
  transform:
    translate3d(calc(-50% + var(--ul-caustic-shift, 0px)), 0, 0)
    skewX(var(--ul-caustic-skew, 0deg))
    scaleY(var(--ul-caustic-stretch, 1));
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

:global(.dark) .ul-fb-caustics-group {
  mix-blend-mode: screen;
  opacity: 0.78;
}

.ul-fb-caustic {
  flex: 1;
  height: 100%;
  border-radius: 999px;
  filter: blur(22px);
}

.ul-fb-caustic--cyan {
  background: radial-gradient(60% 90% at 50% 15%, rgba(14, 165, 233, 0.88) 0%, rgba(14, 165, 233, 0) 78%);
}

.ul-fb-caustic--emerald {
  background: radial-gradient(60% 90% at 50% 15%, rgba(16, 185, 129, 0.88) 0%, rgba(16, 185, 129, 0) 78%);
}

.ul-fb-caustic--amber {
  background: radial-gradient(60% 90% at 50% 15%, rgba(245, 158, 11, 0.86) 0%, rgba(245, 158, 11, 0) 78%);
}

.ul-fb-caustic--coral {
  background: radial-gradient(60% 90% at 50% 15%, rgba(244, 63, 94, 0.86) 0%, rgba(244, 63, 94, 0) 78%);
}

.ul-fb-strobe-sweep {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: linear-gradient(
    105deg,
    transparent 20%,
    rgba(14, 165, 233, 0.14) 36%,
    rgba(16, 185, 129, 0.18) 48%,
    rgba(245, 158, 11, 0.16) 60%,
    rgba(244, 63, 94, 0.14) 72%,
    transparent 86%
  );
  transform: translateX(-110%);
}

.ul-fallback-stage--pulse .ul-fb-strobe-sweep {
  animation: ul-fb-sweep 760ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes ul-fb-sweep {
  0% {
    opacity: 0;
    transform: translateX(-110%);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateX(110%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ul-fallback-stage,
  .ul-fb-photo,
  .ul-fb-wall-shaft,
  .ul-fb-caustics-group {
    transition: none;
  }

  .ul-fallback-stage--pulse .ul-fb-strobe-sweep {
    animation: none;
  }
}
</style>
