<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

// Demo is slowed down 2x for visibility
const SLOWDOWN_FACTOR = 2
const reducedMotion = usePreferredReducedMotion()

const cartCount = ref(0)
const isProcessing = ref(false)
const lastInp = ref<number | null>(null)
const showFeedback = ref(false)

const mainThreadBlocks = ref<{ id: number, type: string, width: number, label: string }[]>([])
const blockId = ref(0)

let feedbackTimer: ReturnType<typeof setTimeout> | null = null
let clearBlocksTimer: ReturnType<typeof setTimeout> | null = null
let activeRaf: number | null = null
let runToken = 0

function clearTimers() {
  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
    feedbackTimer = null
  }
  if (clearBlocksTimer) {
    clearTimeout(clearBlocksTimer)
    clearBlocksTimer = null
  }
  if (activeRaf !== null) {
    cancelAnimationFrame(activeRaf)
    activeRaf = null
  }
}

interface ScenarioBlock {
  type: string
  duration: number
  label: string
}

interface Scenario {
  id: string
  label: string
  icon: string
  delay: number
  description: string
  whatHappens: string
  blocks: ScenarioBlock[]
}

const scenarios: Scenario[] = [
  {
    id: 'optimized',
    label: 'Optimized',
    icon: 'i-carbon-flash',
    delay: 50,
    description: 'Fast event handler with minimal main-thread work',
    whatHappens: 'Click fires -> handler runs (20ms) -> browser paints (30ms).',
    blocks: [
      { type: 'handler', duration: 20, label: 'Handler' },
      { type: 'paint', duration: 30, label: 'Paint' },
    ],
  },
  {
    id: 'sync-js',
    label: 'Heavy JavaScript',
    icon: 'i-carbon-code',
    delay: 450,
    description: 'Synchronous work blocks the main thread',
    whatHappens: 'Click fires -> JavaScript sorts 10,000 items (350ms) -> handler (50ms) -> paint (50ms).',
    blocks: [
      { type: 'js', duration: 350, label: 'Sorting array' },
      { type: 'handler', duration: 50, label: 'Handler' },
      { type: 'paint', duration: 50, label: 'Paint' },
    ],
  },
  {
    id: 'dom-thrash',
    label: 'Layout thrashing',
    icon: 'i-carbon-renew',
    delay: 320,
    description: 'Forced synchronous layout recalculations',
    whatHappens: 'Click fires -> read layout (60ms) -> write style (60ms) -> read layout (60ms) -> handler (40ms) -> repaint (100ms).',
    blocks: [
      { type: 'layout', duration: 60, label: 'Read layout' },
      { type: 'layout', duration: 60, label: 'Write style' },
      { type: 'layout', duration: 60, label: 'Read layout' },
      { type: 'handler', duration: 40, label: 'Handler' },
      { type: 'paint', duration: 100, label: 'Repaint' },
    ],
  },
  {
    id: 'third-party',
    label: 'Third-party script',
    icon: 'i-carbon-analytics',
    delay: 400,
    description: 'Analytics script runs ahead of the click handler',
    whatHappens: 'Click fires -> analytics script (250ms) -> handler (50ms) -> paint (100ms).',
    blocks: [
      { type: 'third-party', duration: 250, label: 'Analytics' },
      { type: 'handler', duration: 50, label: 'Handler' },
      { type: 'paint', duration: 100, label: 'Paint' },
    ],
  },
]

const selectedScenario = ref<Scenario>(scenarios[0]!)

function getRating(ms: number) {
  if (ms <= 200)
    return { label: 'Good', color: 'success' as const }
  if (ms <= 500)
    return { label: 'Needs improvement', color: 'warning' as const }
  return { label: 'Poor', color: 'error' as const }
}

const currentExplanation = computed(() => {
  if (isProcessing.value) {
    const currentBlock = mainThreadBlocks.value.at(-1)
    if (currentBlock) {
      const labels: Record<string, string> = {
        'handler': 'Running the click handler...',
        'paint': 'Browser painting the update...',
        'js': 'JavaScript blocking the main thread...',
        'layout': 'Forced layout recalculation...',
        'third-party': 'Third-party script running...',
      }
      return labels[currentBlock.type] || 'Processing...'
    }
    return 'Processing click...'
  }
  if (lastInp.value !== null) {
    const rating = getRating(lastInp.value)
    if (rating.color === 'success')
      return `${lastInp.value}ms feels immediate to visitors.`
    if (rating.color === 'warning')
      return `${lastInp.value}ms creates a noticeable delay before feedback appears.`
    return `${lastInp.value}ms stalls the interface long enough that visitors may click again.`
  }
  return 'Click "Add to Cart" to see the simulated delay before the next paint.'
})

async function addToCart() {
  if (isProcessing.value)
    return

  const scenario = selectedScenario.value
  if (!scenario)
    return

  clearTimers()
  const token = ++runToken
  isProcessing.value = true
  showFeedback.value = false
  mainThreadBlocks.value = []

  const totalDuration = scenario.blocks.reduce((sum, b) => sum + b.duration, 0)

  if (reducedMotion.value === 'reduce') {
    mainThreadBlocks.value = scenario.blocks.map(block => ({
      id: blockId.value++,
      type: block.type,
      width: (block.duration / totalDuration) * 100,
      label: block.label,
    }))
  }
  else {
    for (const block of scenario.blocks) {
      if (token !== runToken)
        return

      const id = blockId.value++
      mainThreadBlocks.value.push({
        id,
        type: block.type,
        width: 0,
        label: block.label,
      })

      const blockIndex = mainThreadBlocks.value.length - 1
      const targetWidth = (block.duration / totalDuration) * 100
      const animDuration = block.duration * SLOWDOWN_FACTOR
      const blockStart = performance.now()

      await new Promise<void>((resolve) => {
        function animateBlock() {
          if (token !== runToken) {
            resolve()
            return
          }
          const progress = Math.min(1, (performance.now() - blockStart) / animDuration)
          if (mainThreadBlocks.value[blockIndex]) {
            mainThreadBlocks.value[blockIndex].width = targetWidth * progress
          }

          if (progress < 1) {
            activeRaf = requestAnimationFrame(animateBlock)
          }
          else {
            activeRaf = null
            resolve()
          }
        }
        activeRaf = requestAnimationFrame(animateBlock)
      })
    }
  }

  if (token !== runToken)
    return

  showFeedback.value = true
  cartCount.value++
  lastInp.value = scenario.delay
  isProcessing.value = false

  feedbackTimer = setTimeout(() => {
    showFeedback.value = false
  }, 1000)

  clearBlocksTimer = setTimeout(() => {
    mainThreadBlocks.value = []
  }, 2000)
}

function reset() {
  runToken++
  clearTimers()
  isProcessing.value = false
  cartCount.value = 0
  lastInp.value = null
  mainThreadBlocks.value = []
  showFeedback.value = false
}

onUnmounted(() => {
  runToken++
  clearTimers()
})

const blockColors: Record<string, string> = {
  'handler': 'bg-[#10B981] text-[#07080A]',
  'paint': 'bg-[#0EA5E9] text-[#07080A]',
  'js': 'bg-[#F43F5E] text-[#07080A]',
  'layout': 'bg-[#F59E0B] text-[#07080A]',
  'third-party': 'bg-zinc-700 text-white',
}
</script>

<template>
  <ClientOnly>
    <div class="not-prose my-6">
      <div class="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <h3 class="font-semibold text-highlighted">
          INP simulation
        </h3>
        <div v-if="lastInp !== null" class="flex items-center gap-2">
          <span class="font-mono text-xl font-bold tabular-nums text-highlighted">{{ lastInp }}ms</span>
          <UBadge :color="getRating(lastInp).color" variant="subtle" size="sm">
            {{ getRating(lastInp).label }}
          </UBadge>
        </div>
      </div>
      <p class="text-sm text-muted mb-3">
        Conceptual simulation with illustrative timings, slowed 2× so each main-thread task is visible.
      </p>

      <div class="rounded-xl border border-default bg-elevated overflow-hidden">
        <div class="grid lg:grid-cols-5 gap-0">
          <!-- Browser simulation -->
          <div class="lg:col-span-3 p-4 border-b lg:border-b-0 lg:border-r border-default">
            <DemoBrowser url="shop.example.com/headphones" label="2× slowed">
              <div class="p-4">
                <!-- Product card -->
                <div class="flex gap-4 mb-4">
                  <div class="size-20 bg-elevated border border-default rounded-lg flex items-center justify-center shrink-0">
                    <UIcon name="i-carbon-headphones" class="size-8 text-muted" aria-hidden="true" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="font-medium text-highlighted mb-0.5">
                      Wireless Headphones
                    </div>
                    <div class="text-sm font-mono text-muted mb-3">
                      $99.00
                    </div>

                    <button
                      type="button"
                      class="px-4 py-2 rounded-full font-semibold text-sm transition-all relative overflow-hidden bg-inverted text-inverted cursor-pointer disabled:cursor-wait"
                      :class="[
                        isProcessing
                          ? 'scale-95 opacity-80'
                          : 'hover:opacity-90 active:scale-95',
                      ]"
                      :disabled="isProcessing"
                      @click="addToCart"
                    >
                      <span :class="showFeedback ? 'opacity-0' : ''">
                        Add to Cart
                      </span>

                      <Transition
                        enter-active-class="transition-all duration-150 motion-reduce:transition-none"
                        enter-from-class="opacity-0 scale-110"
                        enter-to-class="opacity-100 scale-100"
                        leave-active-class="transition-opacity duration-200 motion-reduce:transition-none"
                        leave-from-class="opacity-100"
                        leave-to-class="opacity-0"
                      >
                        <span
                          v-if="showFeedback"
                          class="absolute inset-0 flex items-center justify-center gap-1 bg-[#10B981] text-[#07080A] font-semibold rounded-full"
                        >
                          <UIcon name="i-carbon-checkmark" class="size-4" aria-hidden="true" />
                          <span>Added</span>
                        </span>
                      </Transition>
                    </button>
                  </div>
                </div>

                <!-- Cart status -->
                <div class="flex items-center justify-between text-sm text-muted mb-4">
                  <span>Cart: {{ cartCount }} item{{ cartCount !== 1 ? 's' : '' }}</span>
                  <button v-if="cartCount > 0" type="button" class="text-xs underline underline-offset-4 hover:text-highlighted cursor-pointer" @click="reset">
                    Clear
                  </button>
                </div>

                <!-- Main Thread Visualization -->
                <div class="space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-muted">Main thread</span>
                    <span v-if="isProcessing" class="text-warning flex items-center gap-1">
                      <span class="size-1.5 rounded-full bg-warning animate-pulse motion-reduce:animate-none" /> Blocked
                    </span>
                    <span v-else class="text-muted">Idle</span>
                  </div>

                  <div class="h-10 bg-elevated border border-default rounded-lg overflow-hidden flex relative">
                    <div
                      v-for="block in mainThreadBlocks"
                      :key="block.id"
                      class="h-full transition-all duration-75 motion-reduce:transition-none flex items-center justify-center shrink-0"
                      :class="blockColors[block.type] ?? 'bg-zinc-700 text-white'"
                      :style="{ width: `${block.width}%` }"
                    >
                      <span v-if="block.width > 20" class="text-xs font-semibold truncate px-2">
                        {{ block.label }}
                      </span>
                    </div>

                    <div
                      v-if="mainThreadBlocks.length === 0"
                      class="absolute inset-0 flex items-center justify-center text-xs text-muted"
                    >
                      Waiting for click...
                    </div>
                  </div>

                  <!-- Legend -->
                  <div class="flex flex-wrap gap-3 text-xs">
                    <div class="flex items-center gap-1.5">
                      <div class="size-2 rounded-sm bg-[#10B981]" />
                      <span class="text-muted">Handler</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <div class="size-2 rounded-sm bg-[#0EA5E9]" />
                      <span class="text-muted">Paint</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <div class="size-2 rounded-sm bg-[#F43F5E]" />
                      <span class="text-muted">JavaScript</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <div class="size-2 rounded-sm bg-[#F59E0B]" />
                      <span class="text-muted">Layout</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <div class="size-2 rounded-sm bg-zinc-700" />
                      <span class="text-muted">Third-party</span>
                    </div>
                  </div>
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

          <!-- Scenario selector -->
          <div class="lg:col-span-2 p-4 flex flex-col">
            <div class="text-xs font-medium text-muted mb-2">
              Choose a scenario
            </div>

            <div class="space-y-2 mb-4">
              <button
                v-for="scenario in scenarios"
                :key="scenario.id"
                type="button"
                class="w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                :class="[
                  selectedScenario.id === scenario.id
                    ? 'border-primary bg-default'
                    : 'border-default bg-default hover:border-accented',
                ]"
                @click="selectedScenario = scenario; reset()"
              >
                <UIcon :name="scenario.icon" class="size-4 text-muted shrink-0 mt-0.5" aria-hidden="true" />
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-medium text-highlighted">{{ scenario.label }}</span>
                    <span
                      class="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded"
                      :class="getRating(scenario.delay).color === 'success' ? 'bg-success/10 text-success' : getRating(scenario.delay).color === 'warning' ? 'bg-warning/10 text-warning' : 'bg-error/10 text-error'"
                    >
                      {{ scenario.delay }}ms
                    </span>
                  </div>
                  <div class="text-xs text-muted mt-0.5">
                    {{ scenario.description }}
                  </div>
                </div>
              </button>
            </div>

            <div class="flex-1" />

            <!-- Sequence -->
            <div class="p-3 bg-default border border-default rounded-lg text-xs mb-3">
              <div class="text-muted mb-1">
                Sequence
              </div>
              <div class="text-highlighted">
                {{ selectedScenario.whatHappens }}
              </div>
            </div>

            <button
              type="button"
              class="w-full inline-flex items-center justify-center min-h-10 px-3 rounded-full border border-default bg-default text-sm font-medium text-muted hover:text-highlighted transition-colors cursor-pointer"
              @click="reset"
            >
              Reset
            </button>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 py-3 bg-default border-t border-default flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="text-muted">
            <strong class="text-highlighted">Fix:</strong> Break up long tasks, defer third-party scripts, and avoid forced reflows.
          </span>
          <div class="flex items-center gap-3 font-mono tabular-nums text-muted">
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-success" /> ≤200ms</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-warning" /> 200 to 500ms</span>
            <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-error" /> &gt;500ms</span>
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
