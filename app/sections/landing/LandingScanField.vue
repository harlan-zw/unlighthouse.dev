<script setup lang="ts">
import type { HeroPulseMode } from './heroOpticalPhysics'
import type { ScoreCategoryId } from './siteScan'
import { useElementSize } from '@vueuse/core'
import { sparkPath } from '~/utils/sparks'
import LandingPrisms from './LandingPrisms.vue'
import { lowestPages, pagesBelow, PASSING_SCORE, SCANNED_PAGES, SCORE_CATEGORIES, SITE_SCAN } from './siteScan'

const category = defineModel<ScoreCategoryId>('category', { required: true })
const selected = defineModel<number>('selected', { required: true })

const SWEEP_MS = 2400
const SWEEP_LIMIT = 92
const BEAM_DEGREES = 16
const RACK_WIDTH = 400
const BEAM_SOURCE_DEPTH = 40
const DESKTOP_COLUMNS = 26
const MOBILE_COLUMNS = 14

// A failing page shows the spark of the logo, so the shape and the colour both mark it.
const sparkMask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="${sparkPath(128, 88, 116)}"/></svg>`)}")`

const fieldRef = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(fieldRef, { width: 1232, height: 336 })

const columns = computed(() => width.value < 640
  ? MOBILE_COLUMNS
  : DESKTOP_COLUMNS)
const rows = computed(() => SCANNED_PAGES.length / columns.value)
const categoryIndex = computed(() => SCORE_CATEGORIES.findIndex(item => item.id === category.value))
const activeCategory = computed(() => SCORE_CATEGORIES[categoryIndex.value]!)

const prismCenters = ref<number[]>([])
const beamX = computed(() => {
  const center = prismCenters.value[categoryIndex.value] ?? 0.5
  return width.value / 2 + (center - 0.5) * Math.min(RACK_WIDTH, width.value)
})

function angleTo(x: number, y: number): number {
  return Math.atan2(x - beamX.value, height.value + BEAM_SOURCE_DEPTH - y) * 180 / Math.PI
}

const tileAngles = computed(() => SCANNED_PAGES.map((_, index) => angleTo(
  (Math.floor(index / rows.value) + 0.5) / columns.value * width.value,
  (index % rows.value + 0.5) / rows.value * height.value,
)))

// The scan is a CSS animation, so it starts with the first paint and not after hydration.
const scanning = ref(true)
const scanRun = ref(0)
const beamRef = ref<HTMLElement | null>(null)
const aimAngle = ref<number | null>(null)
const beamAngle = computed(() => aimAngle.value ?? tileAngles.value[selected.value]!)

const tiles = computed(() => SCANNED_PAGES.map((page, index) => {
  const angle = tileAngles.value[index]!
  return {
    low: page.scores[category.value] < PASSING_SCORE,
    lit: Math.abs(angle - beamAngle.value) < BEAM_DEGREES / 2,
    scannedAt: `${Math.round((angle + SWEEP_LIMIT) / (2 * SWEEP_LIMIT) * SWEEP_MS)}ms`,
  }
}))

const beamStyle = computed(() => ({
  '--beam-angle': `${(beamAngle.value - BEAM_DEGREES / 2).toFixed(1)}deg`,
  '--sweep-from': `${-SWEEP_LIMIT - BEAM_DEGREES / 2}deg`,
  '--sweep-to': `${SWEEP_LIMIT - BEAM_DEGREES / 2}deg`,
  '--sweep-time': `${SWEEP_MS}ms`,
  'background': `conic-gradient(from var(--beam-angle) at ${beamX.value.toFixed(1)}px calc(100% + ${BEAM_SOURCE_DEPTH}px), color-mix(in srgb, ${activeCategory.value.color} 16%, transparent) 0 ${BEAM_DEGREES}deg, transparent ${BEAM_DEGREES}deg)`,
}))

const page = computed(() => SCANNED_PAGES[selected.value]!)
const pageScore = computed(() => page.value.scores[category.value])
const summary = computed(() => {
  const low = pagesBelow(category.value, PASSING_SCORE)
  return low
    ? `${low} of ${SCANNED_PAGES.length} pages need ${activeCategory.value.inText} work`
    : `Every page is at ${PASSING_SCORE} or above for ${activeCategory.value.inText}`
})

const pulseSeq = ref(0)
const pulseMode = ref<HeroPulseMode>('sweep')

/** Covers a scan that ended before hydration, and reduced motion, where no animation runs. */
function finishIfStill() {
  if (!beamRef.value?.getAnimations().length)
    scanning.value = false
}

async function scan() {
  selected.value = lowestPages(category.value, 1)[0]!
  aimAngle.value = null
  pulseMode.value = 'sweep'
  pulseSeq.value += 1
  scanRun.value += 1
  scanning.value = true
  await nextTick()
  finishIfStill()
}

function selectCategory(index: number) {
  scanning.value = false
  // The parent owns `category`, so the model still holds the old value here.
  const next = SCORE_CATEGORIES[index]!.id
  category.value = next
  selected.value = lowestPages(next, 1)[0]!
  aimAngle.value = null
  pulseMode.value = 'select'
  pulseSeq.value += 1
}

const pointer = ref<{ x: number, y: number } | null>(null)

function aim(event: PointerEvent) {
  const rect = fieldRef.value?.getBoundingClientRect()
  if (!rect?.width || scanning.value)
    return
  const x = Math.min(0.999, Math.max(0, (event.clientX - rect.left) / rect.width))
  const y = Math.min(0.999, Math.max(0, (event.clientY - rect.top) / rect.height))
  pointer.value = { x: x * 2 - 1, y: y * 2 - 1 }
  aimAngle.value = angleTo(x * width.value, y * height.value)
  selected.value = Math.floor(x * columns.value) * rows.value + Math.floor(y * rows.value)
}

function releaseAim() {
  pointer.value = null
  aimAngle.value = null
}

onMounted(finishIfStill)
</script>

<template>
  <div :style="{ '--tone': activeCategory.color, '--spark': sparkMask }">
    <div class="mt-10 lg:mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div class="ul-segments" role="group" aria-label="Score to show">
        <button
          v-for="(item, index) in SCORE_CATEGORIES"
          :key="item.id"
          type="button"
          :aria-pressed="item.id === category"
          @click="selectCategory(index)"
        >
          {{ item.label }}
        </button>
      </div>
      <p class="flex items-center gap-2 text-sm text-muted">
        <span class="ul-tile size-4" aria-hidden="true" />{{ PASSING_SCORE }} or above
        <span class="ul-tile ul-tile--low size-4 ml-3" aria-hidden="true" />Below {{ PASSING_SCORE }}
      </p>
    </div>

    <div class="ul-field" role="img" :aria-label="summary" @pointermove="aim" @pointerdown="aim" @pointerleave="releaseAim">
      <div :key="scanRun" ref="beamRef" class="absolute inset-0" :class="{ 'ul-beam--scan': scanning }" :style="beamStyle" @animationend="scanning = false" />
      <div :key="scanRun" ref="fieldRef" class="ul-field-grid" :class="{ 'ul-field-grid--scan': scanning }">
        <div
          v-for="(tile, index) in tiles"
          :key="index"
          class="ul-tile aspect-square min-[688px]:aspect-[4/3]"
          :class="{ 'ul-tile--low': tile.low, 'ul-tile--lit': !scanning && tile.lit, 'ul-tile--selected': !scanning && index === selected }"
          :style="{ '--scanned-at': tile.scannedAt }"
        />
      </div>
    </div>

    <div class="ul-field-base">
      <div class="pt-6 flex flex-col items-start gap-2">
        <p class="font-display font-semibold text-2xl leading-tight tracking-[-0.025em] text-balance text-highlighted">
          {{ scanning ? `Scanning ${SCANNED_PAGES.length} pages` : summary }}
        </p>
        <p class="text-default">
          {{ activeCategory.meaning }}
        </p>
        <p class="text-sm text-muted">
          This is our own site on {{ SITE_SCAN.scannedOn }}. The scan took {{ SITE_SCAN.seconds }} seconds.
        </p>
        <div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" class="ul-outline-button" :disabled="scanning" @click="scan">
            {{ scanning ? 'Scanning' : 'Scan again' }}
          </button>
          <a :href="SITE_SCAN.reportUrl" target="_blank" rel="noopener" class="inline-flex items-center min-h-11 font-semibold text-highlighted underline underline-offset-4 decoration-accented hover:decoration-current transition-colors">
            Open the full report
          </a>
        </div>
      </div>

      <LandingPrisms
        class="ul-field-rack"
        :selected="categoryIndex"
        :pointer-x="pointer?.x ?? 0"
        :pointer-y="pointer?.y ?? 0"
        :pointer-active="Boolean(pointer)"
        :pulse-seq="pulseSeq"
        :pulse-mode="pulseMode"
        @select="selectCategory"
        @positions="prismCenters = $event"
      />

      <div class="pt-6 min-w-0 flex flex-col gap-1.5 min-[900px]:items-end min-[900px]:text-right">
        <template v-if="scanning">
          <p class="font-mono text-sm">
            https://unlighthouse.dev
          </p>
          <p class="text-muted">
            Pages report in as the light passes.
          </p>
        </template>
        <template v-else>
          <NuxtLink :to="page.path" class="font-mono text-sm text-default hover:underline underline-offset-4 [overflow-wrap:anywhere]">
            {{ page.path }}
          </NuxtLink>
          <p class="font-display font-semibold text-[64px] leading-none tracking-[-0.05em] text-highlighted">
            {{ pageScore }}
          </p>
          <p class="text-muted">
            {{ activeCategory.label }} score{{ pageScore < PASSING_SCORE ? `, below ${PASSING_SCORE}` : '' }}
          </p>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ul-field {
  position: relative;
  margin-top: 12px;
  padding: 4px 0 14px;
  overflow: hidden;
  cursor: crosshair;
  touch-action: pan-y;
}

.ul-field-grid {
  position: relative;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(13, auto);
  grid-template-columns: repeat(14, minmax(0, 1fr));
  gap: 4px;
}

.ul-tile {
  position: relative;
  border-radius: 5px;
  background: var(--ul-tile);
  transition: background-color 0.25s ease;
}

.ul-tile--lit {
  background: color-mix(in srgb, var(--tone) 24%, var(--ul-tile));
}

.ul-tile--low::after {
  position: absolute;
  inset: 0;
  background: var(--tone);
  mask: var(--spark) center / contain no-repeat;
  content: '';
}

.ul-tile--selected {
  outline: 2px solid var(--ui-text-highlighted);
  outline-offset: 2px;
}

.ul-beam--scan {
  animation: ul-sweep var(--sweep-time) linear;
}

.ul-field-grid--scan .ul-tile--low::after {
  animation: ul-ignite 0.45s var(--scanned-at) cubic-bezier(0.2, 0.9, 0.3, 1.3) backwards;
}

@property --beam-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

@keyframes ul-sweep {
  from { --beam-angle: var(--sweep-from); }
  to { --beam-angle: var(--sweep-to); }
}

@keyframes ul-ignite {
  from { opacity: 0; transform: scale(0); }
}

.ul-field-base {
  display: grid;
  gap: 0 24px;
  border-top: 1px solid var(--ui-border-accented);
}

.ul-field-rack {
  order: -1;
  width: 100%;
  max-width: 400px;
  margin-inline: auto;
}

@media (min-width: 688px) {
  .ul-field-grid {
    grid-template-rows: repeat(7, auto);
    grid-template-columns: repeat(26, minmax(0, 1fr));
    gap: 6px;
  }
}

@media (min-width: 900px) {
  .ul-field-base {
    grid-template-columns: minmax(0, 1fr) 400px minmax(0, 1fr);
  }

  .ul-field-rack {
    order: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ul-tile {
    transition: none;
  }

  .ul-beam--scan,
  .ul-field-grid--scan .ul-tile--low::after {
    animation: none;
  }
}
</style>
