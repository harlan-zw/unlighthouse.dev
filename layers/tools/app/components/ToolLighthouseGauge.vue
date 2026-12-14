<script setup lang="ts">
interface MetricContribution {
  id: string
  color: string
  weight: number
  score: number
}

const props = defineProps<{
  score: number
  metrics: MetricContribution[]
}>()

const displayScore = computed(() => Math.round(props.score * 100))
const rating = computed(() => calculateRating(props.score))
const scoreColor = computed(() => {
  if (props.score >= 0.9)
    return '#10B981'
  if (props.score >= 0.5)
    return '#F59E0B'
  return '#F43F5E'
})

const size = 200
const strokeWidth = 12
const radius = (size - strokeWidth) / 2
const circumference = 2 * Math.PI * radius
const center = size / 2

const scoreArcLength = computed(() => props.score * circumference * 0.75)
const scoreArcOffset = computed(() => circumference * 0.75 - scoreArcLength.value)

const metricArcs = computed(() => {
  const arcs: { id: string, color: string, offset: number, length: number }[] = []
  let currentOffset = 0

  for (const metric of props.metrics) {
    const contribution = metric.weight * metric.score
    const length = contribution * circumference * 0.75
    arcs.push({
      id: metric.id,
      color: metric.color,
      offset: circumference * 0.75 - currentOffset - length,
      length,
    })
    currentOffset += length
  }

  return arcs
})

const ratingLabel = computed(() => {
  switch (rating.value) {
    case 'pass': return 'Good'
    case 'average': return 'Needs improvement'
    case 'fail': return 'Poor'
    default: return 'Unknown'
  }
})
</script>

<template>
  <div class="relative flex flex-col items-center">
    <svg :width="size + 28" :height="size + 28" :viewBox="`-14 -14 ${size + 28} ${size + 28}`" class="overflow-visible">
      <!-- Background arc -->
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        stroke="currentColor"
        class="text-[var(--ui-border)]"
        :stroke-width="strokeWidth"
        :stroke-dasharray="`${circumference * 0.75} ${circumference}`"
        :stroke-dashoffset="0"
        stroke-linecap="round"
        :transform="`rotate(135 ${center} ${center})`"
      />

      <!-- Metric contribution arcs (outer ring) -->
      <circle
        v-for="arc in metricArcs"
        :key="arc.id"
        :cx="center"
        :cy="center"
        :r="radius + strokeWidth + 4"
        fill="none"
        :stroke="arc.color"
        :stroke-width="4"
        :stroke-dasharray="`${arc.length} ${circumference}`"
        :stroke-dashoffset="arc.offset"
        stroke-linecap="round"
        :transform="`rotate(135 ${center} ${center})`"
        class="opacity-70 transition-[stroke-dasharray,stroke-dashoffset] duration-300 motion-reduce:transition-none"
      />

      <!-- Score arc (main) -->
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        :stroke="scoreColor"
        :stroke-width="strokeWidth"
        :stroke-dasharray="`${scoreArcLength} ${circumference}`"
        :stroke-dashoffset="scoreArcOffset"
        stroke-linecap="round"
        :transform="`rotate(135 ${center} ${center})`"
        class="transition-[stroke-dasharray,stroke-dashoffset,stroke] duration-300 motion-reduce:transition-none"
      />

      <!-- Score text -->
      <text
        :x="center"
        :y="center - 8"
        text-anchor="middle"
        dominant-baseline="middle"
        class="text-4xl font-bold font-mono tabular-nums fill-current"
      >
        {{ displayScore }}
      </text>

      <!-- Rating label -->
      <text
        :x="center"
        :y="center + 20"
        text-anchor="middle"
        dominant-baseline="middle"
        class="text-sm fill-[var(--ui-text-muted)]"
      >
        {{ ratingLabel }}
      </text>
    </svg>
  </div>
</template>
