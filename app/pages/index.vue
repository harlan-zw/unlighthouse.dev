<script setup lang="ts">
import type { HeroPulseMode } from '~/sections/landing/LandingHeroStage.vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import LandingAgentRack from '~/sections/landing/LandingAgentRack.vue'
import LandingCiWorkbench from '~/sections/landing/LandingCiWorkbench.vue'
import LandingEcosystemFooter from '~/sections/landing/LandingEcosystemFooter.vue'
import LandingHeroFallback2D from '~/sections/landing/LandingHeroFallback2D.vue'
import LandingHeroStage from '~/sections/landing/LandingHeroStage.vue'
import LandingScanShowcase from '~/sections/landing/LandingScanShowcase.vue'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-solid-home',
    ariaLabel: 'Home',
  },
})

const seoDescription = 'Scan every route with Google Lighthouse 13 or fast Rust static checks. Review scores, CI score budgets, and regressions in one dashboard.'

useSeoMeta({
  // The title already names the brand, so skip the site name suffix.
  titleTemplate: '%s',
  title: 'Unlighthouse: Site-Wide Google Lighthouse Audits',
  description: seoDescription,
})

defineOgImage('NuxtSeoSatori', {
  title: 'Unlighthouse',
  description: seoDescription,
  theme: '#10b981',
})

const { data: stats } = await useFetch('/api/stats/summary.json', {
  key: 'stats-summary',
})

const { data: sponsors } = await useGitHubSponsors()

const reducedMotion = usePreferredReducedMotion()

const heroStageRef = ref<HTMLElement | null>(null)
const heroPointerX = ref(0)
const heroPointerY = ref(0)
const heroPointerActive = ref(false)
const heroPulseSeq = ref(0)
const heroPulseMode = ref<HeroPulseMode>('sweep')
const heroPulseOriginX = ref<number | undefined>(undefined)
const heroStageMode = ref<'pending' | '3d' | '2d'>('pending')

function onHeroPointerMove(event: PointerEvent) {
  const el = heroStageRef.value
  if (!el)
    return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0)
    return
  heroPointerX.value = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1))
  heroPointerY.value = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1))
  heroPointerActive.value = true
}

function onHeroPointerLeave() {
  heroPointerActive.value = false
}

function onHeroClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button, input, code'))
    return
  const el = heroStageRef.value
  if (el) {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0)
      heroPulseOriginX.value = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1))
  }
  heroPulseMode.value = 'sweep'
  heroPulseSeq.value += 1
}

function selectRuntime(id: RuntimeId) {
  activeRuntime.value = id
  heroPulseOriginX.value = undefined
  heroPulseMode.value = id
  heroPulseSeq.value += 1
}

function jumpToDemo() {
  if (import.meta.client) {
    document.getElementById('demo')?.scrollIntoView({
      behavior: reducedMotion.value === 'reduce'
        ? 'auto'
        : 'smooth',
      block: 'start',
    })
  }
}

type RuntimeId = 'cli' | 'ci' | 'mcp' | 'static'
const activeRuntime = ref<RuntimeId>('cli')

const runtimes: { id: RuntimeId, label: string, cmd: string }[] = [
  { id: 'cli', label: 'CLI', cmd: 'npx unlighthouse@beta --site https://example.com' },
  { id: 'ci', label: 'CI', cmd: 'npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --budget 80' },
  { id: 'mcp', label: 'MCP', cmd: 'claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com' },
  { id: 'static', label: 'Static report', cmd: 'npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --build-static' },
]

const currentCommand = computed(() => runtimes.find(r => r.id === activeRuntime.value)?.cmd ?? runtimes[0]!.cmd)
const lastCopiedCommand = ref('')
const copyFailed = ref(false)
const commandTextRef = ref<HTMLElement | null>(null)
let copyResetTimer: ReturnType<typeof setTimeout> | undefined

const isCurrentCommandCopied = computed(() => lastCopiedCommand.value === currentCommand.value && !copyFailed.value)

watch(activeRuntime, () => {
  copyFailed.value = false
})

onBeforeUnmount(() => {
  if (copyResetTimer)
    clearTimeout(copyResetTimer)
})

function selectCommandText() {
  if (!import.meta.client || !commandTextRef.value)
    return
  const range = document.createRange()
  range.selectNodeContents(commandTextRef.value)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

async function copyCurrentCommand() {
  const command = currentCommand.value
  copyFailed.value = false
  if (copyResetTimer)
    clearTimeout(copyResetTimer)

  try {
    if (!import.meta.client || !navigator.clipboard?.writeText)
      throw new Error('Clipboard API unavailable')
    await navigator.clipboard.writeText(command)
    lastCopiedCommand.value = command
    heroPulseMode.value = 'cli'
    heroPulseSeq.value += 1
    copyResetTimer = setTimeout(() => {
      if (lastCopiedCommand.value === command)
        lastCopiedCommand.value = ''
    }, 2000)
  }
  catch {
    lastCopiedCommand.value = ''
    copyFailed.value = true
    await nextTick()
    selectCommandText()
  }
}
</script>

<template>
  <div>
    <!-- Hero Stage (Warm Chalk + 1F-A Glass Prisms + Obsidian Horizon Dock) -->
    <section
      ref="heroStageRef"
      class="ul-hero-stage"
      @pointermove="onHeroPointerMove"
      @pointerleave="onHeroPointerLeave"
      @click="onHeroClick"
    >
      <img
        src="/brand/hero-stage.webp"
        alt="Five overlapping translucent glass 4-point star prisms (obsidian, cyan, emerald, amber, coral) mounted on a matte-black rail over a pale travertine bench"
        width="1344"
        height="756"
        fetchpriority="high"
        class="ul-hero-photo ul-hero-photo--light"
        :class="{ 'ul-hero-photo--hidden': heroStageMode !== 'pending' }"
      >
      <img
        src="/brand/hero-stage-dark.webp"
        alt=""
        aria-hidden="true"
        width="1344"
        height="756"
        fetchpriority="high"
        class="ul-hero-photo ul-hero-photo--dark"
        :class="{ 'ul-hero-photo--hidden': heroStageMode !== 'pending' }"
      >
      <ClientOnly>
        <LandingHeroFallback2D
          :pointer-x="heroPointerX"
          :pointer-y="heroPointerY"
          :pointer-active="heroPointerActive"
          :pulse-seq="heroPulseSeq"
          :active="heroStageMode === '2d'"
        />
        <LandingHeroStage
          :pointer-x="heroPointerX"
          :pointer-y="heroPointerY"
          :pointer-active="heroPointerActive"
          :pulse-seq="heroPulseSeq"
          :pulse-mode="heroPulseMode"
          :pulse-origin-x="heroPulseOriginX"
          @mode-change="heroStageMode = $event"
        />
      </ClientOnly>

      <div class="ul-hero-inner">
        <div class="ul-poster-lockup">
          <h1 class="ul-poster-giant">
            <span class="ul-poster-lh-row">
              <img
                src="/lighthouse-logo.svg"
                alt=""
                aria-hidden="true"
                width="96"
                height="96"
                class="ul-poster-lh-logo"
              >
              <span>LIGHTHOUSE FOR</span>
            </span>
            <span class="ul-poster-line-2">YOUR ENTIRE SITE.</span>
          </h1>

          <div class="ul-poster-aside">
            <p class="ul-poster-copy">
              Scan every route with Google Lighthouse 13 or fast Rust static checks. Inspect scores, CI budgets, and regressions in one dashboard.
            </p>
            <div class="ul-poster-actions">
              <NuxtLink to="/v1/guide/getting-started/installation" class="ul-hero-pill-ink">
                <span>Try v1 beta</span>
              </NuxtLink>
              <button type="button" class="ul-hero-pill-outline" @click="jumpToDemo">
                <span>Inspect demo report</span>
                <UIcon name="i-carbon-arrow-down" class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div class="ul-hero-bench-spacer" aria-hidden="true" />
      </div>

      <!-- Warm Obsidian Horizon Command Dock -->
      <div class="ul-horizon-dock">
        <div class="ul-horizon-inner">
          <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Unlighthouse commands">
            <button
              v-for="r in runtimes"
              :key="r.id"
              type="button"
              class="ul-runtime-pill"
              :class="{ 'ul-runtime-pill--active': activeRuntime === r.id }"
              :aria-pressed="activeRuntime === r.id"
              @click="selectRuntime(r.id)"
            >
              {{ r.label }}
            </button>
          </div>

          <div class="flex flex-col items-end gap-1.5 max-w-full min-w-0">
            <button
              type="button"
              class="ul-cmd-pill"
              :aria-label="`Copy command: ${currentCommand}`"
              @click="copyCurrentCommand"
            >
              <span class="text-[#34D399] font-bold shrink-0" aria-hidden="true">$</span>
              <span ref="commandTextRef" class="truncate select-all">{{ currentCommand }}</span>
              <span class="ul-cmd-copy">{{ isCurrentCommandCopied ? 'Copied' : 'Copy' }}</span>
            </button>
            <p v-if="copyFailed" role="status" class="text-xs font-mono text-[#A3A8B2] max-w-full break-all">
              Copy manually: <code class="select-all text-[#F2EFE8]">{{ currentCommand }}</code>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Band 1 (Warm Obsidian): 4-stage pipeline + machined report showcase -->
    <LandingScanShowcase />

    <!-- Band 2 (Warm Chalk): CI budgets & PR regression workbench -->
    <LandingCiWorkbench />

    <!-- Band 3 (Warm Obsidian): MCP agent seat + unified 3x2 capability rack -->
    <LandingAgentRack />

    <!-- Band 4 (Warm Chalk): Directory + open-source rail + sponsors + closing Anton poster -->
    <LandingEcosystemFooter :stats="stats" :sponsors="sponsors" />
  </div>
</template>

<style scoped>
.ul-hero-stage {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: var(--ul-hero-bg, #DDDAD2);
  color: var(--ul-fg, #111316);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.ul-hero-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.4s ease;
}

.ul-hero-photo--light {
  opacity: 1;
}

.ul-hero-photo--dark {
  opacity: 0;
}

:global(.dark) .ul-hero-photo--light {
  opacity: 0;
}

:global(.dark) .ul-hero-photo--dark {
  opacity: 1;
}

.ul-hero-photo--hidden {
  opacity: 0 !important;
}

.ul-hero-inner {
  position: relative;
  z-index: 5;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: clamp(78px, 7.5vw, 102px) clamp(20px, 3.5vw, 48px) 0;
}

.ul-poster-lockup {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(28px, 4.5vw, 64px);
  width: 100%;
}

.ul-poster-giant {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.04em;
  font-family: var(--font-poster, 'Anton', sans-serif);
  font-weight: 400;
  font-size: clamp(3.15rem, 6.2vw, 5.75rem);
  line-height: 0.9;
  letter-spacing: -0.015em;
  text-transform: uppercase;
  color: var(--ul-fg, #111316);
  transform: rotate(-1.2deg);
  margin: 0;
  user-select: none;
}

.ul-poster-lh-row {
  display: inline-flex;
  align-items: center;
  gap: 0.16em;
  white-space: nowrap;
}

.ul-poster-lh-logo {
  width: 0.78em;
  height: 0.78em;
  flex-shrink: 0;
  display: block;
  transform: translateY(-0.02em) rotate(-3deg);
  filter: drop-shadow(0 8px 18px rgba(5, 53, 193, 0.22));
}

.ul-poster-line-2 {
  display: block;
  white-space: nowrap;
}

.ul-poster-aside {
  flex: 0 1 380px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  padding: 6px 0;
}

.ul-poster-copy {
  margin: 0;
  font-size: 16px;
  line-height: 1.54;
  font-weight: 500;
  color: var(--ul-fg, #111316);
}

.ul-poster-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding-top: 2px;
}

.ul-hero-pill-ink {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 12px 24px;
  border-radius: 999px;
  background: var(--ul-pill-ink-bg, #111316);
  color: var(--ul-pill-ink-fg, #F2EFE8);
  border: 1px solid var(--ul-pill-ink-bg, #111316);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.ul-hero-pill-ink:hover {
  transform: translateY(-1px);
  opacity: 0.92;
}

.ul-hero-pill-ink:focus-visible {
  outline: 2px solid #10B981;
  outline-offset: 2px;
}

.ul-hero-pill-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 46px;
  padding: 12px 22px;
  border-radius: 999px;
  background: var(--ul-pill-bg, rgba(255, 255, 255, 0.84));
  border: 1px solid var(--ul-pill-border, rgba(17, 19, 22, 0.18));
  color: var(--ul-fg, #111316);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}

.ul-hero-pill-outline:hover {
  background: var(--ul-pill-bg-hover, #FFFFFF);
  border-color: var(--ul-pill-border-hover, rgba(17, 19, 22, 0.42));
  transform: translateY(-1px);
}

.ul-hero-pill-outline:focus-visible {
  outline: 2px solid #10B981;
  outline-offset: 2px;
}

.ul-hero-bench-spacer {
  height: clamp(270px, 36vw, 460px);
}

/* Warm Obsidian Horizon Dock bridging hero travertine into Band 1 */
.ul-horizon-dock {
  position: relative;
  z-index: 3;
  width: 100%;
  background: #07080A;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

.ul-horizon-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 14px clamp(16px, 3vw, 32px);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
}

.ul-runtime-pill {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #A3A8B2;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.ul-runtime-pill:hover {
  color: #F2EFE8;
  border-color: rgba(255, 255, 255, 0.25);
}

.ul-runtime-pill--active {
  background: #F2EFE8;
  color: #111316;
  border-color: #F2EFE8;
}

.ul-runtime-pill:focus-visible {
  outline: 2px solid #34D399;
  outline-offset: 2px;
}

.ul-cmd-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  max-width: 100%;
  padding: 6px 8px 6px 14px;
  border-radius: 999px;
  background: #0D1016;
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-family: var(--font-mono, 'Fira Code', monospace);
  font-size: 12.5px;
  color: #F2EFE8;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.ul-cmd-pill:hover {
  border-color: rgba(255, 255, 255, 0.3);
}

.ul-cmd-pill:focus-visible {
  outline: 2px solid #34D399;
  outline-offset: 2px;
}

.ul-cmd-copy {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: #F2EFE8;
  font-family: var(--font-sans, 'Bricolage Grotesque', sans-serif);
  font-size: 11.5px;
  font-weight: 600;
  flex-shrink: 0;
}

@media (max-width: 960px) {
  .ul-poster-lockup {
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 20px;
  }

  .ul-poster-giant {
    align-items: center;
    font-size: clamp(2.55rem, 10vw, 4.1rem);
  }

  .ul-poster-lh-row {
    justify-content: center;
  }

  .ul-poster-aside {
    flex: 0 1 auto;
    align-items: center;
    text-align: center;
    max-width: 480px;
    gap: 18px;
    padding: 4px 0 8px;
  }

  .ul-poster-actions {
    justify-content: center;
  }

  .ul-hero-bench-spacer {
    height: clamp(260px, 52vw, 390px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ul-poster-giant {
    transform: none;
  }

  .ul-hero-pill-ink,
  .ul-hero-pill-outline {
    transition: none;
  }

  .ul-hero-pill-ink:hover,
  .ul-hero-pill-outline:hover {
    transform: none;
  }
}
</style>
