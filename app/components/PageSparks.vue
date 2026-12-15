<script setup lang="ts">
const { progress, isLoading } = useLoadingIndicator({ throttle: 0, hideDelay: 450 })

const sparks = SPARK_ROLES.map((role, index) => ({
  role,
  d: sparkPath(64 + index * 108, 58, 98),
  litAt: index * 20,
}))
</script>

<template>
  <div class="ul-page-sparks" :class="{ 'ul-page-sparks--on': isLoading }" aria-hidden="true">
    <svg width="112" height="46" viewBox="0 20 560 216" fill="none">
      <path
        v-for="(spark, index) in sparks"
        :key="spark.role"
        :d="spark.d"
        :class="{ lit: isLoading && progress >= spark.litAt }"
        :style="{ '--spark': `var(--ul-spark-${spark.role})`, 'transitionDelay': `${index * 45}ms` }"
      />
    </svg>
  </div>
</template>

<style scoped>
.ul-page-sparks {
  position: fixed;
  z-index: 100;
  top: 10px;
  left: 50%;
  padding: 4px 14px;
  border-radius: 14px;
  background: var(--ui-bg);
  box-shadow: 0 4px 24px rgb(0 0 0 / 12%);
  opacity: 0;
  transform: translate(-50%, -12px);
  transition: opacity 160ms ease, transform 160ms ease;
  pointer-events: none;
}

.ul-page-sparks--on {
  opacity: 1;
  transform: translate(-50%, 0);
}

path {
  fill: var(--ui-bg-accented);
  transform: scale(0.82);
  transform-box: fill-box;
  transform-origin: center;
  transition: fill 140ms ease, transform 220ms ease-out;
}

path.lit {
  fill: var(--spark);
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .ul-page-sparks,
  path,
  path.lit {
    transform: none;
  }

  .ul-page-sparks {
    margin-left: -70px;
  }
}
</style>
