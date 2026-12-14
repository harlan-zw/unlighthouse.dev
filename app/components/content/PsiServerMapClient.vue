<script setup lang="ts">
import { WorldMapTopoJSON } from '@unovis/ts/maps'
import { VisSingleContainer, VisTopoJSONMap } from '@unovis/vue'

const PSI_SERVERS = [
  {
    id: 'oregon',
    label: 'Oregon',
    latitude: 45.84,
    longitude: -119.7,
    region: 'US West',
  },
  {
    id: 'south-carolina',
    label: 'S. Carolina',
    latitude: 33.84,
    longitude: -81.16,
    region: 'US East',
  },
  {
    id: 'netherlands',
    label: 'Netherlands',
    latitude: 52.37,
    longitude: 4.89,
    region: 'Europe',
  },
  {
    id: 'taiwan',
    label: 'Taiwan',
    latitude: 25.03,
    longitude: 121.57,
    region: 'Asia Pacific',
  },
]

const userLocation = ref<{ latitude: number, longitude: number } | null>(null)
const locating = ref(false)
const locationError = ref('')

const mapPoints = computed(() => {
  const points = PSI_SERVERS.map(s => ({
    ...s,
    color: '#10B981',
    radius: 8,
    isServer: true,
  }))
  if (userLocation.value) {
    points.push({
      id: 'user',
      label: 'You',
      latitude: userLocation.value.latitude,
      longitude: userLocation.value.longitude,
      region: '',
      color: '#0EA5E9',
      radius: 10,
      isServer: false,
    })
  }
  return points
})

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Rough straight-line RTT estimate (~0.012ms per km + 10ms base)
function estimatePing(distanceKm: number) {
  return Math.round(distanceKm * 0.012 + 10)
}

const distances = computed(() => {
  if (!userLocation.value)
    return []
  return PSI_SERVERS.map((s) => {
    const km = haversineDistance(userLocation.value!.latitude, userLocation.value!.longitude, s.latitude, s.longitude)
    return {
      ...s,
      km: Math.round(km),
      ping: estimatePing(km),
    }
  }).sort((a, b) => a.km - b.km)
})

const closestServer = computed(() => distances.value[0] ?? null)

const mapLinks = computed(() => {
  if (!userLocation.value)
    return []
  return PSI_SERVERS.map(s => ({
    id: `user-${s.id}`,
    source: 'user',
    target: s.id,
    width: s.id === closestServer.value?.id
      ? 2
      : 0.5,
    color: s.id === closestServer.value?.id
      ? '#10B981'
      : 'rgba(16,185,129,0.24)',
  }))
})

const mapData = computed(() => ({
  points: mapPoints.value,
  links: mapLinks.value,
}))

function locateMe() {
  locating.value = true
  locationError.value = ''
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation.value = { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
      locating.value = false
    },
    (err) => {
      locationError.value = err.code === 1
        ? 'Location permission denied.'
        : 'Could not determine location.'
      locating.value = false
    },
    { timeout: 10000 },
  )
}
</script>

<template>
  <div class="rounded-xl border border-default overflow-hidden bg-elevated">
    <!-- Map -->
    <div class="h-[360px] relative">
      <VisSingleContainer :data="mapData" :height="360">
        <VisTopoJSONMap
          :topojson="WorldMapTopoJSON"
          :point-label="(d: any) => d.label"
          :point-color="(d: any) => d.color"
          :point-radius="(d: any) => d.radius"
          :point-id="(d: any) => d.id"
          :longitude="(d: any) => d.longitude"
          :latitude="(d: any) => d.latitude"
          :link-width="(d: any) => d.width"
          :link-color="(d: any) => d.color"
          :link-source="(d: any) => d.source"
          :link-target="(d: any) => d.target"
          :disable-zoom="true"
          :zoom-factor="1.2"
        />
      </VisSingleContainer>
    </div>

    <!-- Controls -->
    <div class="p-4 border-t border-default">
      <div v-if="!userLocation" class="flex items-center gap-3 flex-wrap">
        <UButton
          icon="i-carbon-location"
          :loading="locating"
          size="sm"
          variant="soft"
          @click="locateMe"
        >
          Estimate nearest region
        </UButton>
        <span v-if="locationError" class="text-sm text-error">{{ locationError }}</span>
        <span v-else class="text-sm text-muted">
          Estimates straight-line distance to documented PageSpeed Insights regions.
        </span>
      </div>

      <!-- Distance results -->
      <div v-else class="space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 text-sm font-medium text-highlighted">
            <UIcon name="i-carbon-location" class="size-4 text-primary shrink-0" aria-hidden="true" />
            <span>
              Nearest region estimate: <strong class="text-primary">{{ closestServer?.label }}</strong> ({{ closestServer?.region }})
            </span>
          </div>
          <button
            type="button"
            class="text-xs font-medium text-muted hover:text-highlighted underline underline-offset-4 cursor-pointer"
            @click="userLocation = null"
          >
            Reset
          </button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div
            v-for="d in distances"
            :key="d.id"
            class="rounded-lg p-3 text-sm border bg-default"
            :class="d.id === closestServer?.id
              ? 'border-primary'
              : 'border-default'"
          >
            <div class="font-semibold text-highlighted flex items-center gap-1.5">
              <span
                class="size-2 rounded-full shrink-0"
                :class="d.id === closestServer?.id ? 'bg-primary' : 'bg-[var(--ui-border-accented)]'"
              />
              {{ d.label }}
            </div>
            <div class="text-xs font-mono tabular-nums text-muted mt-1">
              {{ d.km.toLocaleString() }} km &middot; ~{{ d.ping }}ms est.
            </div>
          </div>
        </div>
        <p class="text-xs text-muted m-0">
          Straight-line distance model. Actual Google routing can differ by network path.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
:deep(.unovis-topojson-map .feature) {
  fill: rgba(16, 185, 129, 0.1);
  stroke: rgba(16, 185, 129, 0.22);
  stroke-width: 0.5;
}
:deep(.unovis-topojson-map .point-label) {
  fill: var(--ui-text-highlighted);
  font-size: 11px;
  font-weight: 600;
}
</style>
