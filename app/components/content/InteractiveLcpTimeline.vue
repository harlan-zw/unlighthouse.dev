<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

const reducedMotion = usePreferredReducedMotion()

const phases = [
  {
    id: 'ttfb',
    label: 'TTFB',
    color: '#CFE9DF',
    description: 'Server responds',
  },
  {
    id: 'loadDelay',
    label: 'Discovery',
    color: '#A5D8C5',
    description: 'Find LCP resource',
  },
  {
    id: 'loadDuration',
    label: 'Download',
    color: '#79C5AB',
    description: 'Fetch the image',
  },
  {
    id: 'renderDelay',
    label: 'Render',
    color: '#4CB08F',
    description: 'Paint to screen',
  },
]

const timings = ref({
  ttfb: 600,
  loadDelay: 150,
  loadDuration: 800,
  renderDelay: 50,
})

const isPlaying = ref(false)
const currentPhase = ref(-1)
const elapsedTime = ref(0)
const animationFrame = ref<number | null>(null)
const startTime = ref(0)

const total = computed(() =>
  timings.value.ttfb + timings.value.loadDelay + timings.value.loadDuration + timings.value.renderDelay,
)

const rating = computed(() => {
  if (total.value <= 2500)
    return { label: 'Good', color: 'success' as const, bg: 'bg-success/10 text-success' }
  if (total.value <= 4000)
    return { label: 'Needs improvement', color: 'warning' as const, bg: 'bg-warning/10 text-warning' }
  return { label: 'Poor', color: 'error' as const, bg: 'bg-error/10 text-error' }
})

const phaseEndTimes = computed(() => {
  let cumulative = 0
  return phases.map((phase) => {
    cumulative += timings.value[phase.id as keyof typeof timings.value]
    return cumulative
  })
})

const pageState = computed(() => {
  if (!isPlaying.value && currentPhase.value === -1)
    return 'idle'
  if (currentPhase.value === 0)
    return 'connecting'
  if (currentPhase.value === 1)
    return 'parsing'
  if (currentPhase.value === 2)
    return 'loading'
  if (currentPhase.value === 3)
    return 'rendering'
  return 'complete'
})

const currentStepExplanation = computed(() => {
  switch (pageState.value) {
    case 'connecting': return 'Browser sent request and waits for the first HTML byte.'
    case 'parsing': return 'HTML arrived. Browser parses markup and discovers the hero image.'
    case 'loading': return 'LCP element found. Browser downloads the hero image bytes.'
    case 'rendering': return 'Image downloaded. Browser decodes and paints pixels to screen.'
    case 'complete': return `Main content painted after ${(total.value / 1000).toFixed(2)}s.`
    default: return 'Click "Simulate load" to step through the four LCP phases.'
  }
})

const lcpProgress = computed(() => {
  if (currentPhase.value < 2)
    return 0
  if (currentPhase.value > 2)
    return 100
  const phaseStart = phaseEndTimes.value[1] || 0
  const phaseDuration = timings.value.loadDuration
  const phaseElapsed = elapsedTime.value - phaseStart
  return Math.min(100, Math.max(0, (phaseElapsed / phaseDuration) * 100))
})

function animate(timestamp: number) {
  if (!startTime.value)
    startTime.value = timestamp

  const elapsed = timestamp - startTime.value
  elapsedTime.value = Math.min(elapsed, total.value)

  let phase = -1
  for (let i = 0; i < phaseEndTimes.value.length; i++) {
    const endTime = phaseEndTimes.value[i]
    if (endTime !== undefined && elapsed < endTime) {
      phase = i
      break
    }
  }
  currentPhase.value = phase === -1
    ? 3
    : phase

  if (elapsed < total.value) {
    animationFrame.value = requestAnimationFrame(animate)
  }
  else {
    isPlaying.value = false
    currentPhase.value = 4
  }
}

function play() {
  if (isPlaying.value)
    return
  reset()
  if (reducedMotion.value === 'reduce') {
    elapsedTime.value = total.value
    currentPhase.value = 4
    return
  }
  isPlaying.value = true
  startTime.value = 0
  animationFrame.value = requestAnimationFrame(animate)
}

function reset() {
  if (animationFrame.value) {
    cancelAnimationFrame(animationFrame.value)
    animationFrame.value = null
  }
  isPlaying.value = false
  currentPhase.value = -1
  elapsedTime.value = 0
  startTime.value = 0
}

const presets = [
  {
    label: 'Fast',
    ttfb: 200,
    loadDelay: 50,
    loadDuration: 400,
    renderDelay: 50,
    tip: 'CDN + preloaded image',
  },
  {
    label: 'Typical',
    ttfb: 600,
    loadDelay: 150,
    loadDuration: 800,
    renderDelay: 50,
    tip: 'Standard origin load',
  },
  {
    label: 'Slow server',
    ttfb: 2000,
    loadDelay: 100,
    loadDuration: 600,
    renderDelay: 50,
    tip: 'High TTFB bottleneck',
  },
  {
    label: 'Large image',
    ttfb: 400,
    loadDelay: 100,
    loadDuration: 2500,
    renderDelay: 50,
    tip: 'Uncompressed hero',
  },
]

function applyPreset(preset: typeof presets[0]) {
  reset()
  timings.value = {
    ttfb: preset.ttfb,
    loadDelay: preset.loadDelay,
    loadDuration: preset.loadDuration,
    renderDelay: preset.renderDelay,
  }
}

function getPresetColor(ms: number) {
  if (ms <= 2500)
    return 'text-success'
  if (ms <= 4000)
    return 'text-warning'
  return 'text-error'
}

onUnmounted(() => {
  if (animationFrame.value)
    cancelAnimationFrame(animationFrame.value)
})
</script>

<template>
  <ClientOnly>
    <div class="not-prose my-6">
      <div class="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <h3 class="font-semibold text-highlighted">
          LCP timeline simulation
        </h3>
        <div v-if="pageState === 'complete' || elapsedTime > 0" class="flex items-center gap-2">
          <span class="font-mono text-xl font-bold tabular-nums text-highlighted">{{ (elapsedTime / 1000).toFixed(2) }}s</span>
          <UBadge v-if="pageState === 'complete'" :color="rating.color" variant="subtle" size="sm">
            {{ rating.label }}
          </UBadge>
        </div>
      </div>
      <p class="text-sm text-muted mb-3">
        Conceptual simulation showing how TTFB, resource discovery, download, and render time add up to LCP.
      </p>

      <div class="rounded-xl border border-default bg-elevated overflow-hidden">
        <div class="grid lg:grid-cols-5 gap-0">
          <!-- Browser simulation -->
          <div class="lg:col-span-3 p-4 border-b lg:border-b-0 lg:border-r border-default">
            <DemoBrowser
              url="shop.example.com/product"
              :status="pageState === 'idle' ? 'idle' : pageState === 'complete' ? 'complete' : 'loading'"
            >
              <div class="h-44 p-4 relative overflow-hidden">
                <!-- Idle state -->
                <div
                  class="absolute inset-4 transition-opacity duration-200 motion-reduce:transition-none"
                  :class="pageState === 'idle' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="space-y-3">
                    <div class="h-5 bg-accented rounded w-1/3" />
                    <div class="h-3 bg-accented rounded w-2/3" />
                    <div class="h-20 bg-accented rounded w-full flex items-center justify-center">
                      <span class="text-xs text-muted">Hero image</span>
                    </div>
                  </div>
                </div>

                <!-- Connecting -->
                <div
                  class="absolute inset-0 flex items-center justify-center transition-opacity duration-200 motion-reduce:transition-none"
                  :class="pageState === 'connecting' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="flex flex-col items-center gap-2">
                    <div class="size-8 border-2 border-default border-t-info rounded-full animate-spin motion-reduce:animate-none" />
                    <span class="text-xs text-info font-medium">Waiting for server...</span>
                  </div>
                </div>

                <!-- Parsing -->
                <div
                  class="absolute inset-4 transition-opacity duration-200 motion-reduce:transition-none"
                  :class="pageState === 'parsing' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="space-y-3">
                    <div class="h-5 bg-[var(--ui-text-highlighted)] rounded w-1/3 animate-pulse motion-reduce:animate-none" />
                    <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-2/3" />
                    <div class="h-20 bg-elevated border border-dashed border-accented rounded flex items-center justify-center gap-1.5">
                      <UIcon name="i-carbon-search" class="size-3.5 text-primary" aria-hidden="true" />
                      <span class="text-xs text-highlighted font-medium">Discovering LCP element...</span>
                    </div>
                  </div>
                </div>

                <!-- Loading -->
                <div
                  class="absolute inset-4 transition-opacity duration-200 motion-reduce:transition-none"
                  :class="pageState === 'loading' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="space-y-3">
                    <div class="h-5 bg-[var(--ui-text-highlighted)] rounded w-1/3" />
                    <div class="h-3 bg-[var(--ui-text-muted)]/50 rounded w-2/3" />
                    <div class="h-20 bg-accented rounded overflow-hidden relative">
                      <div
                        class="absolute inset-y-0 left-0 bg-warning/30 transition-all duration-100 motion-reduce:transition-none"
                        :style="{ width: `${lcpProgress}%` }"
                      />
                      <div class="absolute inset-0 flex items-center justify-center gap-1.5">
                        <UIcon name="i-carbon-download" class="size-3.5 text-highlighted" aria-hidden="true" />
                        <span class="text-xs font-mono tabular-nums text-highlighted font-medium">
                          Downloading {{ Math.round(lcpProgress) }}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Rendering -->
                <div
                  class="absolute inset-4 transition-opacity duration-200 motion-reduce:transition-none"
                  :class="pageState === 'rendering' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="space-y-3">
                    <div class="h-5 bg-[var(--ui-text-highlighted)] rounded w-1/3" />
                    <div class="h-3 bg-[var(--ui-text-muted)]/50 rounded w-2/3" />
                    <div class="h-20 bg-error/15 border border-dashed border-error/50 rounded flex items-center justify-center gap-1.5">
                      <UIcon name="i-carbon-paint-brush" class="size-3.5 text-error" aria-hidden="true" />
                      <span class="text-xs text-error font-medium">Painting frame...</span>
                    </div>
                  </div>
                </div>

                <!-- Complete -->
                <div
                  class="absolute inset-4 transition-opacity duration-300 motion-reduce:transition-none"
                  :class="pageState === 'complete' ? 'opacity-100' : 'opacity-0 pointer-events-none'"
                >
                  <div class="space-y-3">
                    <div class="h-5 bg-[var(--ui-text-highlighted)] rounded w-1/3" />
                    <div class="h-3 bg-[var(--ui-text-muted)]/50 rounded w-2/3" />
                    <div
                      class="h-20 rounded flex items-center justify-center border border-dashed transition-colors"
                      :class="rating.color === 'success' ? 'border-success bg-success/10' : rating.color === 'warning' ? 'border-warning bg-warning/10' : 'border-error bg-error/10'"
                    >
                      <div class="text-center">
                        <div class="text-lg font-bold font-mono tabular-nums text-highlighted">
                          {{ (total / 1000).toFixed(2) }}s
                        </div>
                        <div class="text-xs text-muted">
                          LCP complete
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </DemoBrowser>

            <!-- Step explanation -->
            <div class="mt-3 p-3 bg-default rounded-lg border border-default min-h-[52px]">
              <div class="flex items-start gap-2.5">
                <span
                  class="size-5 rounded-full flex items-center justify-center text-xs font-mono shrink-0 mt-0.5"
                  :class="pageState === 'complete' ? rating.bg : 'bg-elevated text-muted border border-default'"
                >
                  <UIcon v-if="pageState === 'idle'" name="i-carbon-information" class="size-3.5" aria-hidden="true" />
                  <UIcon v-else-if="pageState === 'complete'" name="i-carbon-checkmark" class="size-3.5" aria-hidden="true" />
                  <span v-else>{{ currentPhase + 1 }}</span>
                </span>
                <p class="text-sm text-default m-0">
                  {{ currentStepExplanation }}
                </p>
              </div>
            </div>
          </div>

          <!-- Controls -->
          <div class="lg:col-span-2 p-4 flex flex-col">
            <!-- Timeline -->
            <div class="mb-4">
              <div class="text-xs font-medium text-muted mb-2">
                Phase breakdown
              </div>
              <div class="h-6 rounded-md overflow-hidden flex bg-default border border-default">
                <div
                  v-for="(phase, i) in phases"
                  :key="phase.id"
                  class="h-full transition-all duration-150 motion-reduce:transition-none flex items-center justify-center relative group"
                  :style="{
                    width: `${(timings[phase.id as keyof typeof timings] / total) * 100}%`,
                    backgroundColor: currentPhase >= i ? phase.color : 'transparent',
                    opacity: currentPhase === i ? 1 : currentPhase > i ? 0.8 : 0.25,
                  }"
                >
                  <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-inverted text-[var(--ui-bg)] text-xs font-mono rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                    {{ phase.label }}: {{ timings[phase.id as keyof typeof timings] }}ms
                  </div>
                </div>
              </div>
              <div class="flex justify-between gap-2 mt-1.5 text-xs text-muted flex-wrap">
                <div v-for="phase in phases" :key="phase.id" class="flex items-center gap-1">
                  <div class="size-2 rounded-sm" :style="{ backgroundColor: phase.color }" />
                  <span>{{ phase.label }}</span>
                </div>
              </div>
            </div>

            <!-- Presets -->
            <div class="mb-4">
              <div class="text-xs font-medium text-muted mb-2">
                Illustrative presets
              </div>
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="preset in presets"
                  :key="preset.label"
                  type="button"
                  class="p-2.5 rounded-lg border border-default bg-default hover:border-primary transition-colors text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  @click="applyPreset(preset)"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-sm font-medium text-highlighted">{{ preset.label }}</span>
                    <span
                      class="text-xs font-mono tabular-nums"
                      :class="getPresetColor(preset.ttfb + preset.loadDelay + preset.loadDuration + preset.renderDelay)"
                    >
                      {{ ((preset.ttfb + preset.loadDelay + preset.loadDuration + preset.renderDelay) / 1000).toFixed(1) }}s
                    </span>
                  </div>
                  <div class="text-xs text-muted mt-0.5">
                    {{ preset.tip }}
                  </div>
                </button>
              </div>
            </div>

            <div class="flex-1" />

            <!-- Actions -->
            <div class="flex gap-2">
              <button
                type="button"
                class="flex-1 inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-full text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default"
                :class="isPlaying ? 'bg-default border border-default text-muted' : 'bg-inverted text-inverted hover:opacity-90'"
                :disabled="isPlaying"
                @click="play"
              >
                <UIcon name="i-carbon-play-filled-alt" class="size-4 shrink-0" aria-hidden="true" />
                <span>{{ isPlaying ? 'Simulating...' : 'Simulate load' }}</span>
              </button>
              <button
                type="button"
                class="inline-flex items-center justify-center min-h-10 px-3.5 rounded-full border border-default bg-default text-sm font-medium text-muted hover:text-highlighted transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default"
                :disabled="currentPhase === -1"
                @click="reset"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 py-3 bg-default border-t border-default flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="text-muted">
            <strong class="text-highlighted">Fix:</strong> Reduce TTFB with caching, preload the LCP image, and serve modern formats.
          </span>
          <div class="flex items-center gap-3 font-mono tabular-nums text-muted">
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-success" /> ≤2.5s</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-warning" /> 2.5 to 4s</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-error" /> &gt;4s</span>
          </div>
        </div>
      </div>
    </div>

    <template #fallback>
      <div class="rounded-xl border border-default bg-elevated h-96 flex items-center justify-center">
        <div class="flex items-center gap-2 text-muted text-sm">
          <div class="size-4 border-2 border-current border-t-transparent rounded-full animate-spin motion-reduce:animate-none" />
          <span>Loading simulation...</span>
        </div>
      </div>
    </template>
  </ClientOnly>
</template>
