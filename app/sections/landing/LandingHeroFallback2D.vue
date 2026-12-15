<template>
  <!-- Static hero for browsers without GPU 3D. No pointer, click, or animated effects. -->
  <div class="ul-fallback-stage" aria-hidden="true">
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
      loading="lazy"
      decoding="async"
      class="ul-fb-photo hidden dark:block"
    >

    <!-- Diagonal gallery spotlight shaft -->
    <div class="ul-fb-wall-shaft" />

    <!-- Chromatic caustic ribbons projected over the stone foreground -->
    <div class="ul-fb-caustics-group">
      <span class="ul-fb-caustic ul-fb-caustic--cyan" />
      <span class="ul-fb-caustic ul-fb-caustic--emerald" />
      <span class="ul-fb-caustic ul-fb-caustic--amber" />
      <span class="ul-fb-caustic ul-fb-caustic--coral" />
    </div>
  </div>
</template>

<style scoped>
.ul-fallback-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
}

.ul-fb-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
}

.ul-fb-wall-shaft {
  position: absolute;
  top: -26%;
  left: 24%;
  width: 44%;
  height: 118%;
  background: var(
    --ul-fb-shaft-bg,
    linear-gradient(
      90deg,
      rgba(255, 250, 240, 0) 0%,
      rgba(255, 250, 238, 0.26) 48%,
      rgba(255, 250, 240, 0) 100%
    )
  );
  mix-blend-mode: var(--ul-fb-shaft-blend, soft-light);
  filter: blur(30px);
  transform: translate3d(21.1px, 0, 0) rotate(-21.6deg);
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
  mix-blend-mode: var(--ul-fb-caustics-blend, multiply);
  opacity: var(--ul-fb-caustics-opacity, 0.44);
  transform-origin: center top;
  transform: translate3d(calc(-50% - 16.3px), 0, 0) skewX(-6.2deg) scaleY(1.035);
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
</style>
