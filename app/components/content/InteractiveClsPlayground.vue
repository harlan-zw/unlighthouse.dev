<script setup lang="ts">
interface ShiftEvent {
  id: number
  type: string
  icon: string
  impact: number
  distance: number
  score: number
}

const shifts = ref<ShiftEvent[]>([])
const shiftIdCounter = ref(0)
const protectedMode = ref(false)

const scenarios = [
  {
    id: 'ad',
    label: 'Late ad slot',
    icon: 'i-carbon-advertisement',
    impact: 0.25,
    distance: 0.6,
    description: 'Ad banner loads after content and pushes the article down',
  },
  {
    id: 'image',
    label: 'Unsized image',
    icon: 'i-carbon-image',
    impact: 0.15,
    distance: 0.5,
    description: 'Image without width or height expands when loaded',
  },
  {
    id: 'font',
    label: 'Font swap',
    icon: 'i-carbon-text-font',
    impact: 0.08,
    distance: 0.3,
    description: 'Web font loads and changes text width',
  },
  {
    id: 'dynamic',
    label: 'Injected banner',
    icon: 'i-carbon-notification',
    impact: 0.12,
    distance: 0.4,
    description: 'Consent or promo bar inserts at the top of the page',
  },
]

const activeShifts = ref<Record<string, boolean>>({
  ad: false,
  image: false,
  font: false,
  dynamic: false,
})

const totalCls = computed(() =>
  shifts.value.reduce((sum, s) => sum + s.score, 0),
)

const rating = computed(() => {
  if (totalCls.value <= 0.1)
    return { label: 'Good', color: 'success' as const }
  if (totalCls.value <= 0.25)
    return { label: 'Needs improvement', color: 'warning' as const }
  return { label: 'Poor', color: 'error' as const }
})

const currentExplanation = computed(() => {
  if (protectedMode.value) {
    return 'Protected mode: every slot reserves its dimensions. Trigger events to verify that surrounding content stays still.'
  }
  if (shifts.value.length === 0) {
    return 'Trigger a layout event to see how unexpected movement adds to the simulated CLS score.'
  }
  const lastShift = shifts.value.at(-1)
  if (!lastShift)
    return ''
  return `${lastShift.type}: moved ${(lastShift.distance * 100).toFixed(0)}% of the viewport, affecting ${(lastShift.impact * 100).toFixed(0)}% of visible area.`
})

function triggerShift(scenario: typeof scenarios[0]) {
  if (activeShifts.value[scenario.id])
    return

  activeShifts.value[scenario.id] = true

  if (protectedMode.value)
    return

  const score = +(scenario.impact * scenario.distance).toFixed(4)
  shifts.value.push({
    id: shiftIdCounter.value++,
    type: scenario.label,
    icon: scenario.icon,
    impact: scenario.impact,
    distance: scenario.distance,
    score,
  })
}

function reset() {
  shifts.value = []
  activeShifts.value = {
    ad: false,
    image: false,
    font: false,
    dynamic: false,
  }
}

function toggleProtectedMode() {
  reset()
  protectedMode.value = !protectedMode.value
}
</script>

<template>
  <ClientOnly>
    <div class="not-prose my-6">
      <div class="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <div class="flex items-center gap-2">
          <h3 class="font-semibold text-highlighted">
            CLS simulation
          </h3>
          <UBadge v-if="protectedMode" color="success" variant="subtle" size="xs">
            Reserved space
          </UBadge>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-mono text-xl font-bold tabular-nums text-highlighted">{{ totalCls.toFixed(3) }}</span>
          <UBadge :color="rating.color" variant="subtle" size="sm">
            {{ rating.label }}
          </UBadge>
        </div>
      </div>
      <p class="text-sm text-muted mb-3">
        Conceptual simulation with illustrative impact and distance values. Each shift adds impact fraction × distance fraction.
      </p>

      <div class="rounded-xl border border-default bg-elevated overflow-hidden">
        <div class="grid lg:grid-cols-5 gap-0">
          <!-- Browser simulation -->
          <div class="lg:col-span-3 p-4 border-b lg:border-b-0 lg:border-r border-default">
            <DemoBrowser url="news.example.com/article" label="Illustrative">
              <div class="p-4 min-h-[220px] relative" style="contain: layout;">
                <!-- Dynamic banner injection point -->
                <Transition
                  enter-active-class="transition-all duration-500 ease-out motion-reduce:transition-none"
                  enter-from-class="opacity-0 -translate-y-2 max-h-0"
                  enter-to-class="opacity-100 translate-y-0 max-h-12"
                >
                  <div
                    v-if="activeShifts.dynamic"
                    class="mb-3 p-2 rounded border border-dashed flex items-center justify-center gap-1.5 text-xs"
                    :class="protectedMode ? 'border-default bg-accented text-muted' : 'border-warning/60 bg-warning/10 text-warning'"
                  >
                    <UIcon name="i-carbon-notification" class="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{{ protectedMode ? 'Banner (reserved space)' : 'Consent banner inserted' }}</span>
                  </div>
                </Transition>
                <div
                  v-if="protectedMode && !activeShifts.dynamic"
                  class="mb-3 h-10 rounded border border-dashed border-default flex items-center justify-center text-xs text-muted"
                >
                  Reserved for banner
                </div>

                <!-- Article header -->
                <div class="h-5 bg-[var(--ui-text-highlighted)] rounded w-3/4 mb-2" />
                <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-1/2 mb-4" />

                <!-- Ad injection point -->
                <Transition
                  enter-active-class="transition-all duration-500 ease-out motion-reduce:transition-none"
                  enter-from-class="opacity-0 max-h-0"
                  enter-to-class="opacity-100 max-h-20"
                >
                  <div
                    v-if="activeShifts.ad"
                    class="mb-3 h-16 rounded border border-dashed flex items-center justify-center gap-1.5 text-xs"
                    :class="protectedMode ? 'border-default bg-accented text-muted' : 'border-error/60 bg-error/10 text-error'"
                  >
                    <UIcon name="i-carbon-advertisement" class="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{{ protectedMode ? 'Ad slot (reserved space)' : 'Ad loaded late' }}</span>
                  </div>
                </Transition>
                <div
                  v-if="protectedMode && !activeShifts.ad"
                  class="mb-3 h-16 rounded border border-dashed border-default flex items-center justify-center text-xs text-muted"
                >
                  Reserved for ad slot
                </div>

                <!-- Text content with font shift -->
                <div
                  class="space-y-1.5 mb-4 transition-all duration-300 motion-reduce:transition-none"
                  :class="activeShifts.font && !protectedMode ? 'tracking-wide' : ''"
                >
                  <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-full" />
                  <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-11/12" />
                  <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-full" />
                  <div class="h-3 bg-[var(--ui-text-muted)]/30 rounded w-4/5" />
                </div>

                <!-- Image with/without dimensions -->
                <div
                  class="rounded transition-all duration-500 motion-reduce:transition-none flex items-center justify-center gap-1.5 text-xs"
                  :class="[
                    protectedMode || activeShifts.image ? 'h-20' : 'h-6',
                    activeShifts.image
                      ? protectedMode
                        ? 'border border-dashed border-default bg-accented text-muted'
                        : 'border border-dashed border-info/60 bg-info/10 text-info'
                      : 'bg-accented text-muted',
                  ]"
                >
                  <template v-if="activeShifts.image">
                    <UIcon name="i-carbon-image" class="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{{ protectedMode ? 'Image (dimensions set)' : 'Image expanded' }}</span>
                  </template>
                  <span v-else-if="protectedMode">Reserved for image</span>
                  <span v-else>Loading image...</span>
                </div>

                <!-- Font loaded indicator -->
                <div
                  v-if="activeShifts.font"
                  class="absolute bottom-2 right-2 px-2 py-1 rounded text-xs inline-flex items-center gap-1"
                  :class="protectedMode ? 'bg-accented text-muted' : 'border border-warning/40 bg-elevated text-warning font-medium'"
                >
                  <UIcon name="i-carbon-text-font" class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ protectedMode ? 'Font (metrics matched)' : 'Font swapped' }}</span>
                </div>
              </div>
            </DemoBrowser>

            <!-- Explanation -->
            <div class="mt-3 p-3 bg-default rounded-lg border border-default">
              <p class="text-sm text-default m-0">
                {{ currentExplanation }}
              </p>
            </div>
          </div>

          <!-- Controls -->
          <div class="lg:col-span-2 p-4 flex flex-col">
            <div class="text-xs font-medium text-muted mb-2">
              Trigger layout events
            </div>

            <div class="space-y-2 mb-4">
              <button
                v-for="scenario in scenarios"
                :key="scenario.id"
                type="button"
                class="w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors text-left cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                :class="[
                  activeShifts[scenario.id]
                    ? 'border-default bg-default opacity-60'
                    : 'border-default bg-default hover:border-primary',
                ]"
                :disabled="activeShifts[scenario.id]"
                @click="triggerShift(scenario)"
              >
                <UIcon :name="scenario.icon" class="size-4 text-muted shrink-0 mt-0.5" aria-hidden="true" />
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-medium text-highlighted">{{ scenario.label }}</span>
                    <span v-if="!protectedMode" class="text-xs font-mono tabular-nums text-error">+{{ (scenario.impact * scenario.distance).toFixed(3) }}</span>
                    <span v-else class="text-xs font-mono text-success">0.000</span>
                  </div>
                  <div class="text-xs text-muted mt-0.5">
                    {{ scenario.description }}
                  </div>
                </div>
              </button>
            </div>

            <!-- Shift log -->
            <div v-if="shifts.length > 0" class="mb-4">
              <div class="text-xs font-medium text-muted mb-2">
                Shift log
              </div>
              <div class="space-y-1 max-h-24 overflow-y-auto">
                <div
                  v-for="shift in [...shifts].reverse()"
                  :key="shift.id"
                  class="flex items-center justify-between text-xs p-2 rounded bg-default border border-default"
                >
                  <span class="inline-flex items-center gap-1.5 text-highlighted">
                    <UIcon :name="shift.icon" class="size-3.5 text-muted shrink-0" aria-hidden="true" />
                    {{ shift.type }}
                  </span>
                  <span class="font-mono tabular-nums text-muted">
                    {{ shift.impact.toFixed(2) }} × {{ shift.distance.toFixed(2) }} = <span class="text-error">{{ shift.score.toFixed(4) }}</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="flex-1" />

            <!-- Formula -->
            <div class="p-2.5 bg-default border border-default rounded-lg text-xs mb-3">
              <span class="text-muted">Formula:</span>
              <code class="ml-1.5 font-mono text-highlighted">CLS = impact × distance</code>
            </div>

            <!-- Actions -->
            <div class="flex gap-2">
              <button
                type="button"
                class="flex-1 inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-full border text-sm font-medium transition-colors cursor-pointer"
                :class="protectedMode
                  ? 'border-success/50 bg-success/10 text-success'
                  : 'border-default bg-default text-highlighted hover:border-primary'"
                @click="toggleProtectedMode"
              >
                <UIcon name="i-carbon-security" class="size-4 shrink-0" aria-hidden="true" />
                <span>{{ protectedMode ? 'Reserved space on' : 'Reserve space' }}</span>
              </button>
              <button
                type="button"
                class="inline-flex items-center justify-center min-h-10 px-3.5 rounded-full border border-default bg-default text-sm font-medium text-muted hover:text-highlighted transition-colors cursor-pointer"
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
            <strong class="text-highlighted">Fix:</strong> Set width and height on images, and reserve space for ads and dynamic banners.
          </span>
          <div class="flex items-center gap-3 font-mono tabular-nums text-muted">
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-success" /> ≤0.1</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-warning" /> 0.1 to 0.25</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-error" /> &gt;0.25</span>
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
