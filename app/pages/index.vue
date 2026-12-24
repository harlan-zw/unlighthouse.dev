<script setup lang="ts">
import type { HeroPulseMode } from '~/sections/landing/LandingHeroStage.vue'
import { usePreferredReducedMotion, useTimeoutFn } from '@vueuse/core'
import { highlightCode } from '~~/shared/rangi'
import { canAttemptHero3D, readHeroEngineRequest } from '~/sections/landing/heroCapability'
import LandingAgentRack from '~/sections/landing/LandingAgentRack.vue'
import LandingCiWorkbench from '~/sections/landing/LandingCiWorkbench.vue'
import LandingEcosystemFooter from '~/sections/landing/LandingEcosystemFooter.vue'
import LandingHeroFallback2D from '~/sections/landing/LandingHeroFallback2D.vue'
import LandingScanField from '~/sections/landing/LandingScanField.vue'
import LandingScanShowcase from '~/sections/landing/LandingScanShowcase.vue'

// The 3D stage owns the first paint. The splash only appears when 3D cannot start.
const heroStageMode = ref<'pending' | '3d' | '2d'>('pending')
const HERO_3D_TIMEOUT_MS = 6000
// The stage chunk loads only after a GPU check passes. Without GPU 3D, the static hero shows at once.
const hero3DAllowed = ref(false)

onMounted(() => {
  canAttemptHero3D(readHeroEngineRequest())
    .then((allowed) => {
      if (allowed)
        hero3DAllowed.value = true
      else
        heroStageMode.value = '2d'
    })
    .catch(() => {
      // A GPU check that throws means no usable 3D, so show the static hero.
      heroStageMode.value = '2d'
    })
})

const LandingHeroStage = defineAsyncComponent({
  loader: () => import('~/sections/landing/LandingHeroStage.vue'),
  onError(_error, _retry, fail) {
    heroStageMode.value = '2d'
    fail()
  },
})

useTimeoutFn(() => {
  if (heroStageMode.value === 'pending')
    heroStageMode.value = '2d'
}, HERO_3D_TIMEOUT_MS, { immediate: import.meta.client })

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-solid-home',
    ariaLabel: 'Home',
  },
})

const seoDescription = 'Scan your site with static checks by default. Run full Google Lighthouse audits with --auditor local. Track scores and enforce budgets in CI.'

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

const demoEager = ref(false)

function jumpToDemo() {
  demoEager.value = true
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

const runtimes: { id: RuntimeId, label: string, icon: string, cmd: string }[] = [
  {
    id: 'cli',
    label: 'CLI',
    icon: 'i-carbon-terminal',
    cmd: 'npx unlighthouse@beta --site https://example.com',
  },
  {
    id: 'ci',
    label: 'CI',
    icon: 'i-carbon-workflow-automation',
    cmd: 'npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --budget 80',
  },
  {
    id: 'mcp',
    label: 'MCP',
    icon: 'i-simple-icons-modelcontextprotocol',
    cmd: 'claude mcp add unlighthouse -- npx -y -p unlighthouse@beta unlighthouse-mcp --site https://example.com',
  },
  {
    id: 'static',
    label: 'Static report',
    icon: 'i-carbon-report',
    cmd: 'npx -p unlighthouse@beta unlighthouse-ci --site https://example.com --build-static',
  },
]

const currentCommand = computed(() => runtimes.find(r => r.id === activeRuntime.value)?.cmd ?? runtimes[0]!.cmd)
const highlightedCurrentCommand = computed(() => highlightCode(currentCommand.value, 'bash'))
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
    <!-- Hero Stage (White + 1F-A Glass Prisms + Obsidian Horizon Dock) -->
    <section
      ref="heroStageRef"
      class="ul-hero-stage"
      @pointermove="onHeroPointerMove"
      @pointerleave="onHeroPointerLeave"
      @click="onHeroClick"
    >
      <!-- Basic architectural wall + bench + rail backdrop that 3D loads directly into -->
      <div
        class="ul-hero-backdrop"
        :class="{ 'ul-hero-backdrop--hidden': heroStageMode === '2d' }"
        aria-hidden="true"
      >
        <div class="ul-hero-backdrop-wall" />
        <div class="ul-hero-backdrop-bench" />
      </div>
      <Transition name="ul-hero-fallback">
        <LandingHeroFallback2D v-if="heroStageMode === '2d'" />
      </Transition>
      <ClientOnly>
        <LandingHeroStage
          v-if="hero3DAllowed"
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
              Unlighthouse v1 starts with static checks and opens Chrome when needed. Add <code>--auditor local</code> for full Lighthouse audits.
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
            <a
              href="https://chromewebstore.google.com/detail/neaagchekgnnkfconkkdefbbgkdefeea"
              target="_blank"
              rel="noopener"
              class="ul-poster-extension"
            >
              <UIcon name="i-logos-chrome" class="size-3.5" aria-hidden="true" />
              <span>Audit any page with the Chrome extension</span>
              <UIcon name="i-carbon-arrow-up-right" class="size-3" aria-hidden="true" />
            </a>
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
              <UIcon :name="r.icon" class="ul-runtime-pill-icon" aria-hidden="true" />
              <span>{{ r.label }}</span>
            </button>
          </div>

          <div class="flex flex-col items-end gap-1.5 max-w-full min-w-0">
            <button
              type="button"
              class="ul-cmd-pill"
              @click="copyCurrentCommand"
            >
              <span class="sr-only">Copy command: </span>
              <span class="text-[#34D399] font-bold shrink-0" aria-hidden="true">$</span>
              <!-- eslint-disable-next-line vue/no-v-html -->
              <span ref="commandTextRef" class="truncate select-all [color-scheme:dark]" :class="highlightedCurrentCommand.className" v-html="highlightedCurrentCommand.html" />
              <span class="ul-cmd-copy">{{ isCurrentCommandCopied ? 'Copied' : 'Copy' }}</span>
            </button>
            <p v-if="copyFailed" role="status" class="text-xs font-mono text-[#A3A8B2] max-w-full break-all">
              Copy manually: <code class="select-all text-[#FAFAFA]">{{ currentCommand }}</code>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Every page of this site as one tile, scored by category -->
    <LandingScanField />

    <!-- Band 1 (Warm Obsidian): Live unlighthouse.dev scan embed -->
    <LandingScanShowcase :eager="demoEager" />

    <!-- Band 2 (White): CI budgets & PR regression workbench -->
    <LandingCiWorkbench />

    <!-- Band 3 (Warm Obsidian): MCP agent seat + unified 3x2 capability rack -->
    <LandingAgentRack />

    <!-- Band 4 (White): Directory + open-source rail + sponsors + closing Anton poster -->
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

.ul-hero-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  transition: opacity 0.35s ease;
  /* Wall meets bench where the 3D camera projects the bench back edge. */
  --ul-horizon: 68.6%;
  container-type: size;
}

/* Narrow stages pull the 3D camera back and raise its target, which moves the horizon. */
@container (max-aspect-ratio: 3 / 2) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 69.8%;
  }
}

@container (max-aspect-ratio: 13 / 10) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 71%;
  }
}

@container (max-aspect-ratio: 11 / 10) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 71.5%;
  }
}

@container (max-aspect-ratio: 9 / 10) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 70.6%;
  }
}

@container (max-aspect-ratio: 7 / 10) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 69.6%;
  }
}

@container (max-aspect-ratio: 11 / 20) {
  .ul-hero-backdrop-wall,
  .ul-hero-backdrop-bench {
    --ul-horizon: 68.9%;
  }
}

.ul-hero-backdrop--hidden {
  opacity: 0;
}

.ul-hero-fallback-enter-active,
.ul-hero-fallback-leave-active {
  transition: opacity 0.6s ease;
}

.ul-hero-fallback-enter-from,
.ul-hero-fallback-leave-to {
  opacity: 0;
}

.ul-hero-backdrop-wall {
  position: absolute;
  inset: 0 0 calc(100% - var(--ul-horizon)) 0;
  background: var(
    --ul-backdrop-wall,
    radial-gradient(62% 72% at 54% 24%, rgba(255, 252, 244, 0.72) 0%, rgba(244, 240, 232, 0.18) 54%, rgba(206, 200, 189, 0) 100%),
    linear-gradient(180deg, #E2DED5 0%, #D7D2C8 68%, #C6C0B4 100%)
  );
}

.ul-hero-backdrop-bench {
  position: absolute;
  top: var(--ul-horizon);
  left: 0;
  right: 0;
  bottom: 0;
  background: var(
    --ul-backdrop-bench,
    linear-gradient(180deg, #EDE9DF 0%, #E7E2D7 74%, #DDD6C8 92%, #CFC7B7 100%)
  );
  box-shadow: inset 0 1px 0 var(--ul-backdrop-bench-edge, rgba(255, 253, 248, 0.7));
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

.ul-poster-extension {
  display: inline-flex;
  white-space: nowrap;
  align-items: center;
  gap: 6px;
  width: fit-content;
  min-height: 44px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ul-fg-muted, rgba(17, 19, 22, 0.74));
  text-decoration: none;
  transition: color 150ms ease;
}

.ul-poster-extension:hover {
  color: var(--ul-fg, #111316);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.ul-poster-extension:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
  border-radius: 4px;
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
  color: var(--ul-pill-ink-fg, #FAFAFA);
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
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 6px 15px 6px 13px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.065) 0%, rgba(255, 255, 255, 0.03) 100%);
  border: 1px solid rgba(255, 255, 255, 0.13);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  color: #B4B9C3;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.15s ease;
}

.ul-runtime-pill-icon {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  opacity: 0.78;
  transition: opacity 0.15s ease, transform 0.14s ease;
}

.ul-runtime-pill:hover {
  color: #FAFAFA;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.11) 0%, rgba(255, 255, 255, 0.05) 100%);
  border-color: rgba(255, 255, 255, 0.28);
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.ul-runtime-pill:hover .ul-runtime-pill-icon {
  opacity: 1;
}

.ul-runtime-pill:active {
  transform: translateY(0) scale(0.97);
}

.ul-runtime-pill--active {
  background-color: #FFFFFF;
  color: #111316;
  border-color: #FFFFFF;
  box-shadow: 0 4px 14px -4px rgba(0, 0, 0, 0.55);
}

.ul-runtime-pill--active:hover {
  background-color: #FAFAFA;
  color: #111316;
  border-color: #FAFAFA;
}

.ul-runtime-pill--active .ul-runtime-pill-icon {
  opacity: 1;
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
  color: #FAFAFA;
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
  color: #FAFAFA;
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
