<script setup lang="ts">
import type { HeroPulseMode } from './heroOpticalPhysics'
import { canAttemptHero3D, readHeroEngineRequest } from './heroCapability'
import { PRISM_WORLD_X, STAGE_HALF_WIDTH } from './heroOpticalPhysics'
import LandingHeroFallback2D from './LandingHeroFallback2D.vue'
import { SCORE_CATEGORIES } from './siteScan'

const {
  selected,
  pointerX,
  pointerY,
  pointerActive,
  pulseSeq,
  pulseMode,
} = defineProps<{
  selected: number
  pointerX: number
  pointerY: number
  pointerActive: boolean
  pulseSeq: number
  pulseMode: HeroPulseMode
}>()

const emit = defineEmits<{
  select: [index: number]
  positions: [centers: number[]]
}>()

const PHOTO_CENTERS = [0.163, 0.341, 0.512, 0.678, 0.843]
const STAGE_CENTERS = PRISM_WORLD_X.map(x => 0.5 + x / (2 * STAGE_HALF_WIDTH))

// The photo shows from the first paint. The 3D stage replaces it after its first frame.
const mode = ref<'3d' | '2d'>('2d')
const allow3D = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const stagePointer = ref<{ x: number, y: number } | null>(null)

const LandingHeroStage = defineAsyncComponent(() => import('./LandingHeroStage.vue'))

onMounted(() => {
  canAttemptHero3D(readHeroEngineRequest())
    .then((allowed) => {
      allow3D.value = allowed
    })
    .catch(() => {
      // A GPU check that throws means no usable 3D, so the photo stays.
    })
})

const centers = computed(() => mode.value === '2d'
  ? PHOTO_CENTERS
  : STAGE_CENTERS)
watch(centers, value => emit('positions', value), { immediate: true })

function onPointerMove(event: PointerEvent) {
  const rect = rootRef.value?.getBoundingClientRect()
  if (!rect?.width || !rect.height)
    return
  stagePointer.value = {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
  }
}
</script>

<template>
  <div
    ref="rootRef"
    class="relative w-full aspect-[42/25]"
    aria-hidden="true"
    @pointermove="onPointerMove"
    @pointerleave="stagePointer = null"
  >
    <Transition name="ul-prisms">
      <LandingHeroFallback2D v-if="mode === '2d'" :selected="selected" :color="SCORE_CATEGORIES[selected]!.color" />
    </Transition>
    <ClientOnly>
      <LandingHeroStage
        v-if="allow3D"
        :pointer-x="stagePointer?.x ?? pointerX"
        :pointer-y="stagePointer?.y ?? pointerY"
        :pointer-active="Boolean(stagePointer) || pointerActive"
        :over-stage="Boolean(stagePointer)"
        :selected="selected"
        :pulse-seq="pulseSeq"
        :pulse-mode="pulseMode"
        @mode-change="mode = $event"
      />
    </ClientOnly>
    <!-- Pointer shortcut only. The labelled category buttons do the same for keyboard and screen readers. -->
    <button
      v-for="(category, index) in SCORE_CATEGORIES"
      :key="category.id"
      type="button"
      tabindex="-1"
      :title="category.label"
      class="absolute inset-y-[8%] z-3 w-[14.5%] -translate-x-1/2 cursor-pointer"
      :style="{ left: `${centers[index]! * 100}%` }"
      @click="emit('select', index)"
    />
  </div>
</template>

<style scoped>
.ul-prisms-enter-active,
.ul-prisms-leave-active {
  transition: opacity 0.3s ease;
}

.ul-prisms-enter-from,
.ul-prisms-leave-to {
  opacity: 0;
}
</style>
