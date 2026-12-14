<script setup lang="ts">
import type * as THREE from 'three'
import type { HeroPulseMode, OpticalInputState } from './heroOpticalPhysics'
import type { WebGPUOpticalController } from './heroOpticalWebGPU'
import { usePreferredReducedMotion } from '@vueuse/core'
import { createOpticalPhysics } from './heroOpticalPhysics'
import {
  BENCH_OVERLAY_VERTEX_SHADER,
  CAUSTICS_FRAGMENT_SHADER,
  DUST_FRAGMENT_SHADER,
  DUST_VERTEX_SHADER,
  PRISM_FRAGMENT_SHADER,
  PRISM_VERTEX_SHADER,
  SHADOW_FRAGMENT_SHADER,
  VOLUMETRIC_BEAM_FRAGMENT_SHADER,
  VOLUMETRIC_BEAM_VERTEX_SHADER,
  WALL_FRAGMENT_SHADER,
  WALL_VERTEX_SHADER,
} from './heroOpticalShaders'
import {
  createBrushedRailTextures,
  createPlasterTexture,
  createStudioEnvMap,
  createTravertineTextures,
} from './heroOpticalTextures'

export type { HeroPulseMode } from './heroOpticalPhysics'
export type HeroRenderEngine = 'pending' | 'webgpu' | 'webgl' | '2d'

const {
  pointerX = 0,
  pointerY = 0,
  pointerActive = false,
  pulseSeq = 0,
  pulseMode = 'sweep',
  pulseOriginX,
} = defineProps<{
  pointerX?: number
  pointerY?: number
  pointerActive?: boolean
  pulseSeq?: number
  pulseMode?: HeroPulseMode
  pulseOriginX?: number
}>()

const emit = defineEmits<{
  modeChange: [mode: '3d' | '2d']
}>()

const containerRef = ref<HTMLElement | null>(null)
const canvasReady = ref(false)
const webglFailed = ref(false)
const activeEngine = ref<HeroRenderEngine>('pending')

const colorMode = useColorMode()
const reducedMotion = usePreferredReducedMotion()
const isDark = computed(() => colorMode.value === 'dark')

interface PrismSpec {
  id: string
  colorHex: string
  deepHex: string
  causticRgb: [number, number, number]
  localX: number
  isObsidian: boolean
}

const PRISM_SPECS: PrismSpec[] = [
  {
    id: 'obsidian',
    colorHex: '#35383E',
    deepHex: '#0F1115',
    causticRgb: [0.38, 0.43, 0.52],
    localX: -1.44,
    isObsidian: true,
  },
  {
    id: 'cyan',
    colorHex: '#38BDF8',
    deepHex: '#0369A1',
    causticRgb: [0.055, 0.647, 0.914],
    localX: -0.72,
    isObsidian: false,
  },
  {
    id: 'emerald',
    colorHex: '#22C57E',
    deepHex: '#047857',
    causticRgb: [0.063, 0.725, 0.506],
    localX: 0,
    isObsidian: false,
  },
  {
    id: 'amber',
    colorHex: '#FBBF24',
    deepHex: '#B45309',
    causticRgb: [0.961, 0.620, 0.043],
    localX: 0.72,
    isObsidian: false,
  },
  {
    id: 'coral',
    colorHex: '#FB7185',
    deepHex: '#BE123C',
    causticRgb: [0.957, 0.247, 0.369],
    localX: 1.44,
    isObsidian: false,
  },
]

const liveInput: OpticalInputState = {
  px: 0,
  py: 0,
  active: false,
  darkTarget: 0,
  reduced: false,
}

let triggerThemeSwap: ((dark: boolean) => void) | null = null
let triggerPulseFn: ((mode: HeroPulseMode, originPx?: number) => void) | null = null
let requestStaticRedraw: (() => void) | null = null
let cleanupScene: (() => void) | null = null

watch(
  () => [pointerX, pointerY, pointerActive] as const,
  ([x, y, active]) => {
    liveInput.px = x
    liveInput.py = y
    liveInput.active = active
  },
  { immediate: true },
)

watch(isDark, (dark) => {
  liveInput.darkTarget = dark
    ? 1
    : 0
  triggerThemeSwap?.(dark)
  requestStaticRedraw?.()
}, { immediate: true })

watch(reducedMotion, (val) => {
  liveInput.reduced = val === 'reduce'
  requestStaticRedraw?.()
}, { immediate: true })

watch(() => pulseSeq, (seq, prev) => {
  if (seq !== prev && seq > 0)
    triggerPulseFn?.(pulseMode, pulseOriginX)
})

function resolveRequestedEngine(): 'auto' | 'webgpu' | 'webgl' | '2d' {
  if (typeof window === 'undefined')
    return '2d'
  const param = new URLSearchParams(window.location.search).get('hero')
  if (param === '2d' || param === 'webgl' || param === 'webgpu')
    return param

  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (nav.connection?.saveData)
    return '2d'

  return 'auto'
}

function hasWebGLSupport(): boolean {
  try {
    const testCanvas = document.createElement('canvas')
    return Boolean(
      testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false })
      || testCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }),
    )
  }
  catch {
    return false
  }
}

function createStarPrismGeometry(Three: typeof THREE): THREE.ExtrudeGeometry {
  const rx = 0.66
  const ry = 0.78
  const dx = rx * 0.23
  const dy = ry * 0.23
  const tip = 0.022

  const shape = new Three.Shape()
  shape.moveTo(-tip * 0.55, ry - tip)
  shape.quadraticCurveTo(0, ry + tip * 0.15, tip * 0.55, ry - tip)
  shape.quadraticCurveTo(dx, dy, rx - tip, tip * 0.5)
  shape.quadraticCurveTo(rx + tip * 0.15, 0, rx - tip, -tip * 0.5)
  shape.quadraticCurveTo(dx, -dy, tip * 0.55, -ry + tip)
  shape.quadraticCurveTo(0, -ry - tip * 0.15, -tip * 0.55, -ry + tip)
  shape.quadraticCurveTo(-dx, -dy, -rx + tip, -tip * 0.5)
  shape.quadraticCurveTo(-rx - tip * 0.15, 0, -rx + tip, tip * 0.5)
  shape.quadraticCurveTo(-dx, dy, -tip * 0.55, ry - tip)

  const geo = new Three.ExtrudeGeometry(shape, {
    depth: 0.155,
    bevelEnabled: true,
    bevelThickness: 0.034,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 40,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

onMounted(() => {
  void initStage()
})

async function initStage() {
  const container = containerRef.value
  if (!container)
    return

  liveInput.darkTarget = isDark.value
    ? 1
    : 0
  liveInput.reduced = reducedMotion.value === 'reduce'

  const requested = resolveRequestedEngine()
  if (requested === '2d') {
    activateFallback2D()
    return
  }

  let disposedBeforeMount = false
  cleanupScene = () => {
    disposedBeforeMount = true
  }

  // Tier 1: Vercel Labs @vgpu/core WebGPU raytraced optical prism engine
  if (requested === 'auto' || requested === 'webgpu') {
    const startedWebGPU = await tryStartWebGPUStage(container, () => disposedBeforeMount)
    if (startedWebGPU)
      return
    if (disposedBeforeMount)
      return
  }

  // Tier 2: Three.js WebGL2 kinetic optical stage
  if (!hasWebGLSupport()) {
    activateFallback2D()
    return
  }

  // Scene setup can still throw (shader compile, texture upload); fall back to the splash.
  await startWebGLStage(container, () => disposedBeforeMount).catch(() => {
    if (!disposedBeforeMount)
      activateFallback2D()
  })
}

function activateFallback2D() {
  const teardown = cleanupScene
  cleanupScene = null
  teardown?.()
  canvasReady.value = false
  webglFailed.value = true
  activeEngine.value = '2d'
  emit('modeChange', '2d')
}

async function tryStartWebGPUStage(
  container: HTMLElement,
  isDisposed: () => boolean,
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator))
    return false

  let createWebGPUOpticalStage: typeof import('./heroOpticalWebGPU').createWebGPUOpticalStage
  try {
    const mod = await import('./heroOpticalWebGPU')
    createWebGPUOpticalStage = mod.createWebGPUOpticalStage
  }
  catch {
    return false
  }

  if (isDisposed() || !containerRef.value)
    return false

  const canvas = document.createElement('canvas')
  canvas.className = 'ul-stage-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  container.appendChild(canvas)

  let controller: WebGPUOpticalController | null = null
  try {
    controller = await createWebGPUOpticalStage(canvas, () => {
      activateFallback2D()
    })
  }
  catch {
    controller = null
  }

  if (!controller || isDisposed()) {
    controller?.dispose()
    canvas.remove()
    return false
  }

  const physics = createOpticalPhysics(liveInput.darkTarget, liveInput.reduced)
  triggerPulseFn = (mode, originPx) => {
    physics.triggerPulse(performance.now() * 0.001, mode, originPx)
  }

  function updateSize() {
    const rect = container.getBoundingClientRect()
    const w = Math.max(1, Math.round(rect.width))
    const h = Math.max(1, Math.round(rect.height))
    physics.updateViewport(w / h)
    controller!.resize(w, h, window.devicePixelRatio || 1)
  }

  updateSize()

  const resizeObserver = new ResizeObserver(() => {
    updateSize()
    if (liveInput.reduced)
      draw(performance.now() * 0.001, 0, true)
  })
  resizeObserver.observe(container)

  let isVisible = true
  let isTabVisible = !document.hidden
  let stageDisposed = false
  let rafId = 0
  let prevTime = performance.now() * 0.001

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      if (!entry || stageDisposed)
        return
      isVisible = entry.isIntersecting
      if (isVisible && isTabVisible && !liveInput.reduced)
        scheduleNextFrame()
    },
    { threshold: 0.02 },
  )
  intersectionObserver.observe(container)

  function onVisibilityChange() {
    if (stageDisposed)
      return
    isTabVisible = !document.hidden
    if (isVisible && isTabVisible && !liveInput.reduced)
      scheduleNextFrame()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)

  function draw(now: number, dt: number, forceSnap: boolean, initial = false): boolean {
    if (stageDisposed)
      return false
    physics.step(now, dt, liveInput, forceSnap)
    try {
      controller!.render(now, physics.snapshot)
      return true
    }
    catch {
      // WebGPU frame submission threw (e.g. lost swapchain or driver error); fall back cleanly.
      if (initial) {
        const teardown = cleanupScene
        cleanupScene = null
        teardown?.()
      }
      else {
        activateFallback2D()
      }
      return false
    }
  }

  function tick() {
    rafId = 0
    if (stageDisposed || !isVisible || !isTabVisible || liveInput.reduced)
      return
    const now = performance.now() * 0.001
    const dt = now - prevTime
    prevTime = now
    if (!draw(now, dt, false))
      return
    scheduleNextFrame()
  }

  function scheduleNextFrame() {
    if (stageDisposed || rafId || liveInput.reduced || !isVisible || !isTabVisible)
      return
    rafId = window.requestAnimationFrame(tick)
  }

  requestStaticRedraw = () => {
    if (stageDisposed)
      return
    if (liveInput.reduced)
      draw(performance.now() * 0.001, 0, true)
    else
      scheduleNextFrame()
  }

  cleanupScene = () => {
    if (stageDisposed)
      return
    stageDisposed = true
    if (rafId) {
      window.cancelAnimationFrame(rafId)
      rafId = 0
    }
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    controller?.dispose()
    canvas.remove()
    triggerThemeSwap = null
    triggerPulseFn = null
    requestStaticRedraw = null
  }

  if (!draw(performance.now() * 0.001, 0, true, true))
    return false
  webglFailed.value = false
  activeEngine.value = 'webgpu'
  canvasReady.value = true
  emit('modeChange', '3d')

  if (!liveInput.reduced) {
    prevTime = performance.now() * 0.001
    scheduleNextFrame()
  }

  return true
}

async function startWebGLStage(
  container: HTMLElement,
  isDisposed: () => boolean,
) {
  let Three: typeof THREE
  try {
    Three = await import('three')
  }
  catch {
    activateFallback2D()
    return
  }

  if (isDisposed() || !containerRef.value)
    return

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new Three.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
  }
  catch {
    activateFallback2D()
    return
  }

  renderer.outputColorSpace = Three.SRGBColorSpace
  renderer.toneMapping = Three.ACESFilmicToneMapping
  renderer.toneMappingExposure = isDark.value
    ? 1.08
    : 1.02
  renderer.domElement.className = 'ul-stage-canvas'
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.appendChild(renderer.domElement)

  let stageDisposed = false

  const onContextLost = (event: Event) => {
    event.preventDefault()
    activateFallback2D()
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false)

  const scene = new Three.Scene()
  scene.background = new Three.Color(
    isDark.value
      ? '#07080A'
      : '#DDDAD2',
  )

  const camera = new Three.PerspectiveCamera(22.5, 16 / 9, 0.1, 45)
  const lightTravertine = createTravertineTextures(Three, 'light')
  const darkTravertine = createTravertineTextures(Three, 'dark')
  const brushedRailTex = createBrushedRailTextures(Three)
  const plasterTex = createPlasterTexture(Three)
  const lightEnv = createStudioEnvMap(Three, renderer, 'light')
  const darkEnv = createStudioEnvMap(Three, renderer, 'dark')

  // Progressive high-res Nano Banana material maps (instant procedural paint on frame 1, seamless swap once decoded)
  const texLoader = new Three.TextureLoader()
  const loadedMacroTextures: THREE.Texture[] = []
  let lightMacroMap: THREE.Texture | null = null
  let darkMacroMap: THREE.Texture | null = null

  const glassStriaeTex = texLoader.load('/brand/textures/glass-striae.webp', () => {
    if (stageDisposed)
      return
    for (const m of prismShaderMats)
      m.uniforms.uHasGlassMap!.value = 1.0
    if (liveInput.reduced)
      renderFrame(performance.now() * 0.001, 0, true)
  })
  glassStriaeTex.wrapS = Three.RepeatWrapping
  glassStriaeTex.wrapT = Three.RepeatWrapping
  glassStriaeTex.anisotropy = 8
  loadedMacroTextures.push(glassStriaeTex)

  const loadMacroStone = (url: string, onReady: (tex: THREE.Texture) => void) => {
    const tex = texLoader.load(url, (decoded) => {
      if (stageDisposed)
        return
      decoded.wrapS = Three.RepeatWrapping
      decoded.wrapT = Three.RepeatWrapping
      decoded.repeat.set(2.0, 1.15)
      decoded.anisotropy = 8
      decoded.colorSpace = Three.SRGBColorSpace
      decoded.needsUpdate = true
      onReady(decoded)
      if (liveInput.reduced)
        renderFrame(performance.now() * 0.001, 0, true)
    })
    loadedMacroTextures.push(tex)
  }

  loadMacroStone('/brand/textures/travertine-macro.webp', (tex) => {
    lightMacroMap = tex
    if (!isDark.value) {
      benchMat.map = tex
      benchMat.bumpMap = tex
      benchMat.bumpScale = 0.032
      benchMat.needsUpdate = true
    }
  })

  loadMacroStone('/brand/textures/basalt-macro.webp', (tex) => {
    darkMacroMap = tex
    if (isDark.value) {
      benchMat.map = tex
      benchMat.bumpMap = tex
      benchMat.bumpScale = 0.018
      benchMat.needsUpdate = true
    }
  })

  scene.environment = isDark.value
    ? darkEnv
    : lightEnv

  // Bolder 3/4 oblique perspective so thick crystal bevels gleam vividly as prisms twist & spin
  const railYaw = 0.25
  const prismBaseYaw = -0.42
  const railGroup = new Three.Group()
  railGroup.position.set(0.02, 0, -0.52)
  railGroup.rotation.y = railYaw
  railGroup.scale.setScalar(0.88)
  scene.add(railGroup)

  const railBodyMat = new Three.MeshStandardMaterial({
    color: new Three.Color('#14161B'),
    metalness: 0.36,
    roughness: 0.42,
    roughnessMap: brushedRailTex.roughnessMap,
    bumpMap: brushedRailTex.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 0.9,
  })

  const railFrontMat = new Three.MeshStandardMaterial({
    map: brushedRailTex.map,
    roughnessMap: brushedRailTex.roughnessMap,
    bumpMap: brushedRailTex.bumpMap,
    bumpScale: 0.005,
    metalness: 0.34,
    roughness: 0.44,
    envMapIntensity: 0.95,
  })

  const railLength = 4.35
  const railBaseGeo = new Three.BoxGeometry(railLength, 0.065, 0.54)
  const railBase = new Three.Mesh(railBaseGeo, railBodyMat)
  railBase.position.set(0, 0.032, 0)
  railGroup.add(railBase)

  const railLipGeo = new Three.BoxGeometry(railLength, 0.078, 0.1)
  const railCenterLipGeo = new Three.BoxGeometry(railLength, 0.068, 0.08)

  const lipFront = new Three.Mesh(railLipGeo, [
    railBodyMat,
    railBodyMat,
    railBodyMat,
    railBodyMat,
    railFrontMat,
    railBodyMat,
  ])
  lipFront.position.set(0, 0.09, 0.215)
  railGroup.add(lipFront)

  const lipCenter = new Three.Mesh(railCenterLipGeo, railBodyMat)
  lipCenter.position.set(0, 0.086, 0)
  railGroup.add(lipCenter)

  const lipBack = new Three.Mesh(railLipGeo, railBodyMat)
  lipBack.position.set(0, 0.09, -0.215)
  railGroup.add(lipBack)

  const endCapGeo = new Three.BoxGeometry(0.055, 0.132, 0.55)
  const endCapLeft = new Three.Mesh(endCapGeo, railBodyMat)
  endCapLeft.position.set(-railLength * 0.5 - 0.025, 0.066, 0)
  railGroup.add(endCapLeft)

  const endCapRight = new Three.Mesh(endCapGeo, railBodyMat)
  endCapRight.position.set(railLength * 0.5 + 0.025, 0.066, 0)
  railGroup.add(endCapRight)

  const prismGeo = createStarPrismGeometry(Three)
  const prismPivots: THREE.Group[] = []
  const prismShaderMats: THREE.ShaderMaterial[] = []
  const prismWorldCenters: THREE.Vector3[] = []
  const lightWorldPos = new Three.Vector3(2.8, 3.55, -3.45)

  railGroup.updateMatrixWorld(true)

  for (let i = 0; i < PRISM_SPECS.length; i++) {
    const spec = PRISM_SPECS[i]!
    const pivot = new Three.Group()
    pivot.position.set(spec.localX, 0.82, 0)
    pivot.rotation.y = prismBaseYaw
    railGroup.add(pivot)

    const backToFrontSlot = PRISM_SPECS.length - 1 - i
    const baseOrder = 20 + backToFrontSlot * 2

    const createShellMat = (isOuter: boolean) => new Three.ShaderMaterial({
      vertexShader: PRISM_VERTEX_SHADER,
      fragmentShader: PRISM_FRAGMENT_SHADER,
      uniforms: {
        uColor: {
          value: new Three.Color(spec.colorHex),
        },
        uDeepColor: {
          value: new Three.Color(spec.deepHex),
        },
        uLightPos: {
          value: lightWorldPos.clone(),
        },
        uGlassMap: { value: glassStriaeTex },
        uHasGlassMap: { value: 0 },
        uDarkMode: { value: liveInput.darkTarget },
        uBoost: { value: 0 },
        uIsObsidian: {
          value: spec.isObsidian
            ? 1
            : 0,
        },
        uShell: {
          value: isOuter
            ? 1
            : 0,
        },
      },
      transparent: true,
      depthWrite: false,
      side: isOuter
        ? Three.FrontSide
        : Three.BackSide,
    })

    const innerMat = createShellMat(false)
    const innerMesh = new Three.Mesh(prismGeo, innerMat)
    innerMesh.renderOrder = baseOrder
    pivot.add(innerMesh)

    const outerMat = createShellMat(true)
    const outerMesh = new Three.Mesh(prismGeo, outerMat)
    outerMesh.renderOrder = baseOrder + 1
    pivot.add(outerMesh)

    prismPivots.push(pivot)
    prismShaderMats.push(innerMat, outerMat)

    const worldPos = new Three.Vector3()
    pivot.getWorldPosition(worldPos)
    prismWorldCenters.push(worldPos)
  }

  // Incoming white-gold Lighthouse Emblem beam shooting from the H1 Lighthouse logo into the active prism
  const incomingBeamGeo = new Three.PlaneGeometry(1.1, 5.6)
  incomingBeamGeo.translate(0, 2.8, 0)
  const incomingBeamMat = new Three.ShaderMaterial({
    vertexShader: VOLUMETRIC_BEAM_VERTEX_SHADER,
    fragmentShader: VOLUMETRIC_BEAM_FRAGMENT_SHADER,
    uniforms: {
      uColor: {
        value: new Three.Color('#FFF8EC'),
      },
      uBoost: { value: 0.4 },
      uDarkMode: { value: liveInput.darkTarget },
      uTime: { value: 0 },
      uIsIncoming: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: Three.AdditiveBlending,
    side: Three.DoubleSide,
  })
  const incomingBeamMesh = new Three.Mesh(incomingBeamGeo, incomingBeamMat)
  incomingBeamMesh.renderOrder = 14
  scene.add(incomingBeamMesh)

  // Outgoing refracted chromatic volumetric light blades projecting through the 4 colored stars
  const beamGeo = new Three.PlaneGeometry(1.5, 3.2)
  beamGeo.translate(0, 1.6, 0)
  const beamMeshes: THREE.Mesh[] = []
  const beamMats: THREE.ShaderMaterial[] = []

  for (let i = 1; i < PRISM_SPECS.length; i++) {
    const spec = PRISM_SPECS[i]!
    const beamMat = new Three.ShaderMaterial({
      vertexShader: VOLUMETRIC_BEAM_VERTEX_SHADER,
      fragmentShader: VOLUMETRIC_BEAM_FRAGMENT_SHADER,
      uniforms: {
        uColor: {
          value: new Three.Color(spec.colorHex),
        },
        uBoost: { value: 0 },
        uDarkMode: { value: liveInput.darkTarget },
        uTime: { value: 0 },
        uIsIncoming: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: Three.AdditiveBlending,
      side: Three.DoubleSide,
    })
    const beamMesh = new Three.Mesh(beamGeo, beamMat)
    const center = prismWorldCenters[i]!
    beamMesh.position.set(center.x, center.y * 0.52, center.z + 0.08)
    beamMesh.renderOrder = 15 + i
    scene.add(beamMesh)
    beamMeshes.push(beamMesh)
    beamMats.push(beamMat)
  }

  // Velocity-responsive atmospheric optical dust motes shimmering inside the beam
  const moteCount = 64
  const motePositions = new Float32Array(moteCount * 3)
  const moteSeeds = new Float32Array(moteCount)
  const moteScales = new Float32Array(moteCount)
  for (let i = 0; i < moteCount; i++) {
    const f = (i + 0.5) / moteCount
    const g1 = (i * 0.6180339887) % 1
    const g2 = (i * 0.3819660113 + 0.27) % 1
    motePositions[i * 3] = (f - 0.5) * 6.0
    motePositions[i * 3 + 1] = 0.22 + g1 * 2.5
    motePositions[i * 3 + 2] = -1.6 + g2 * 2.8
    moteSeeds[i] = g1
    moteScales[i] = 0.65 + g2 * 1.2
  }
  const dustGeo = new Three.BufferGeometry()
  dustGeo.setAttribute('position', new Three.BufferAttribute(motePositions, 3))
  dustGeo.setAttribute('aSeed', new Three.BufferAttribute(moteSeeds, 1))
  dustGeo.setAttribute('aScale', new Three.BufferAttribute(moteScales, 1))

  const dustMat = new Three.ShaderMaterial({
    vertexShader: DUST_VERTEX_SHADER,
    fragmentShader: DUST_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uLightPos: {
        value: lightWorldPos.clone(),
      },
      uPointerVel: {
        value: new Three.Vector2(0, 0),
      },
      uPixelRatio: { value: 1 },
      uDarkMode: { value: liveInput.darkTarget },
    },
    transparent: true,
    depthWrite: false,
    blending: Three.AdditiveBlending,
  })
  const dustPoints = new Three.Points(dustGeo, dustMat)
  dustPoints.renderOrder = 35
  scene.add(dustPoints)

  // Travertine stone bench slab + architectural 45-degree front chamfer
  const activeTrav = isDark.value
    ? darkTravertine
    : lightTravertine
  const benchMat = new Three.MeshStandardMaterial({
    map: activeTrav.map,
    bumpMap: activeTrav.bumpMap,
    bumpScale: isDark.value
      ? 0.015
      : 0.036,
    roughnessMap: activeTrav.roughnessMap,
    roughness: isDark.value
      ? 0.72
      : 0.84,
    metalness: 0.02,
    envMapIntensity: 0.45,
  })

  const benchSlabGeo = new Three.BoxGeometry(19, 1.45, 5.8)
  const benchSlab = new Three.Mesh(benchSlabGeo, benchMat)
  benchSlab.position.set(0, -0.725, 0.05)
  scene.add(benchSlab)

  const chamferGeo = new Three.BoxGeometry(19, 0.042, 0.042)
  const chamferEdge = new Three.Mesh(chamferGeo, benchMat)
  chamferEdge.position.set(0, -0.008, 2.948)
  chamferEdge.rotation.x = Math.PI / 4
  scene.add(chamferEdge)

  const plinthGeo = new Three.BoxGeometry(19, 2.5, 4.6)
  const plinthMat = new Three.MeshStandardMaterial({
    color: new Three.Color(
      isDark.value
        ? '#07080A'
        : '#B9AE9A',
    ),
    roughness: 0.95,
    metalness: 0,
  })
  const plinth = new Three.Mesh(plinthGeo, plinthMat)
  plinth.position.set(0, -2.55, -0.15)
  scene.add(plinth)

  // Shared live shader uniform arrays
  const prismColorsUniform = PRISM_SPECS.map(s => new Three.Vector3(...s.causticRgb))
  const prismBoostsUniform = [0, 0, 0, 0, 0]
  const prismYawsUniform = [0, 0, 0, 0, 0]
  const prismLiftsUniform = [0, 0, 0, 0, 0]
  const railDir2D = new Three.Vector2(Math.cos(railYaw), -Math.sin(railYaw))

  const wallGeo = new Three.PlaneGeometry(28, 14)
  const wallMat = new Three.ShaderMaterial({
    vertexShader: WALL_VERTEX_SHADER,
    fragmentShader: WALL_FRAGMENT_SHADER,
    uniforms: {
      uPlasterMap: { value: plasterTex },
      uLightPos: {
        value: lightWorldPos.clone(),
      },
      uDarkMode: { value: liveInput.darkTarget },
      uPrismPos: {
        value: prismWorldCenters.map(v => v.clone()),
      },
      uPrismColor: { value: prismColorsUniform },
      uPrismBoost: { value: prismBoostsUniform },
      uPrismYaw: { value: prismYawsUniform },
    },
    depthWrite: true,
  })
  const wallMesh = new Three.Mesh(wallGeo, wallMat)
  wallMesh.position.set(0, 4.8, -2.75)
  scene.add(wallMesh)

  const overlayGeo = new Three.PlaneGeometry(15, 5.6)
  overlayGeo.rotateX(-Math.PI / 2)

  const shadowMat = new Three.ShaderMaterial({
    vertexShader: BENCH_OVERLAY_VERTEX_SHADER,
    fragmentShader: SHADOW_FRAGMENT_SHADER,
    uniforms: {
      uLightPos: {
        value: lightWorldPos.clone(),
      },
      uPrismPos: {
        value: prismWorldCenters.map(v => v.clone()),
      },
      uPrismLift: { value: prismLiftsUniform },
      uRailCenter: {
        value: railGroup.position.clone(),
      },
      uRailDir: { value: railDir2D },
      uRailHalfLen: { value: railLength * 0.49 * 0.88 },
      uDarkMode: { value: liveInput.darkTarget },
    },
    transparent: true,
    depthWrite: false,
  })
  const shadowOverlay = new Three.Mesh(overlayGeo, shadowMat)
  shadowOverlay.position.set(0, 0.004, -0.05)
  shadowOverlay.renderOrder = 2
  scene.add(shadowOverlay)

  const ringOriginUniform = new Three.Vector2(0.02, -0.52)
  const ringColorUniform = new Three.Vector3(0.063, 0.725, 0.506)

  const causticTintMat = new Three.ShaderMaterial({
    vertexShader: BENCH_OVERLAY_VERTEX_SHADER,
    fragmentShader: CAUSTICS_FRAGMENT_SHADER,
    uniforms: {
      uLightPos: {
        value: lightWorldPos.clone(),
      },
      uPrismPos: {
        value: prismWorldCenters.map(v => v.clone()),
      },
      uPrismColor: { value: prismColorsUniform },
      uPrismBoost: { value: prismBoostsUniform },
      uPrismYaw: { value: prismYawsUniform },
      uPrismLift: { value: prismLiftsUniform },
      uRingOrigin: { value: ringOriginUniform },
      uRingRadius: { value: 0 },
      uRingStrength: { value: 0 },
      uRingColor: { value: ringColorUniform },
      uTime: { value: 0 },
      uDarkMode: { value: liveInput.darkTarget },
      uIntensity: { value: 1.0 },
      uPassMode: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
  })
  const causticTintOverlay = new Three.Mesh(overlayGeo, causticTintMat)
  causticTintOverlay.position.set(0, 0.007, -0.05)
  causticTintOverlay.renderOrder = 3
  scene.add(causticTintOverlay)

  const causticGlowMat = new Three.ShaderMaterial({
    vertexShader: BENCH_OVERLAY_VERTEX_SHADER,
    fragmentShader: CAUSTICS_FRAGMENT_SHADER,
    uniforms: {
      uLightPos: {
        value: lightWorldPos.clone(),
      },
      uPrismPos: {
        value: prismWorldCenters.map(v => v.clone()),
      },
      uPrismColor: { value: prismColorsUniform },
      uPrismBoost: { value: prismBoostsUniform },
      uPrismYaw: { value: prismYawsUniform },
      uPrismLift: { value: prismLiftsUniform },
      uRingOrigin: { value: ringOriginUniform },
      uRingRadius: { value: 0 },
      uRingStrength: { value: 0 },
      uRingColor: { value: ringColorUniform },
      uTime: { value: 0 },
      uDarkMode: { value: liveInput.darkTarget },
      uIntensity: { value: 1.0 },
      uPassMode: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: Three.AdditiveBlending,
  })
  const causticGlowOverlay = new Three.Mesh(overlayGeo, causticGlowMat)
  causticGlowOverlay.position.set(0, 0.01, -0.05)
  causticGlowOverlay.renderOrder = 4
  scene.add(causticGlowOverlay)

  const ambientLight = new Three.HemisphereLight(
    isDark.value
      ? '#8FA3C0'
      : '#FFFBF2',
    isDark.value
      ? '#0D1016'
      : '#C5B8A2',
    isDark.value
      ? 0.55
      : 1.05,
  )
  scene.add(ambientLight)

  const keyLight = new Three.DirectionalLight(
    '#FFF5E6',
    isDark.value
      ? 2.1
      : 1.9,
  )
  keyLight.position.copy(lightWorldPos)
  scene.add(keyLight)

  const frontFill = new Three.DirectionalLight(
    '#F4F7FC',
    isDark.value
      ? 0.9
      : 0.65,
  )
  frontFill.position.set(-4.2, 3.6, 7.2)
  scene.add(frontFill)

  triggerThemeSwap = (dark: boolean) => {
    const tex = dark
      ? darkTravertine
      : lightTravertine
    const macro = dark
      ? darkMacroMap
      : lightMacroMap
    benchMat.map = macro ?? tex.map
    benchMat.bumpMap = macro ?? tex.bumpMap
    benchMat.bumpScale = dark
      ? 0.018
      : 0.032
    benchMat.roughnessMap = tex.roughnessMap
    benchMat.roughness = dark
      ? 0.68
      : 0.82
    benchMat.needsUpdate = true
    plinthMat.color.set(
      dark
        ? '#07080A'
        : '#B9AE9A',
    )

    scene.background = new Three.Color(
      dark
        ? '#07080A'
        : '#DDDAD2',
    )
    scene.environment = dark
      ? darkEnv
      : lightEnv
    renderer.toneMappingExposure = dark
      ? 1.08
      : 1.02

    ambientLight.color.set(
      dark
        ? '#8FA3C0'
        : '#FFFBF2',
    )
    ambientLight.groundColor.set(
      dark
        ? '#0D1016'
        : '#C5B8A2',
    )
    ambientLight.intensity = dark
      ? 0.55
      : 1.05
    keyLight.intensity = dark
      ? 2.1
      : 1.9
    frontFill.intensity = dark
      ? 0.9
      : 0.65
  }

  const physics = createOpticalPhysics(liveInput.darkTarget, liveInput.reduced)
  triggerPulseFn = (mode, originPx) => {
    physics.triggerPulse(performance.now() * 0.001, mode, originPx)
  }

  function updateSize() {
    const rect = container.getBoundingClientRect()
    const stageWidth = Math.max(1, Math.round(rect.width))
    const stageHeight = Math.max(1, Math.round(rect.height))
    const aspect = stageWidth / stageHeight

    const maxDpr = stageWidth < 640
      ? 1.5
      : 2
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
    renderer.setPixelRatio(dpr)
    renderer.setSize(stageWidth, stageHeight, false)
    dustMat.uniforms.uPixelRatio!.value = dpr

    camera.aspect = aspect
    physics.updateViewport(aspect)
    camera.updateProjectionMatrix()
  }

  updateSize()

  const resizeObserver = new ResizeObserver(() => {
    updateSize()
    if (liveInput.reduced)
      renderFrame(performance.now() * 0.001, 0, true)
  })
  resizeObserver.observe(container)

  let isVisible = true
  let isTabVisible = !document.hidden
  let rafId = 0
  let prevTime = performance.now() * 0.001

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      if (!entry)
        return
      isVisible = entry.isIntersecting
      if (isVisible && isTabVisible && !liveInput.reduced)
        scheduleNextFrame()
    },
    { threshold: 0.02 },
  )
  intersectionObserver.observe(container)

  function onVisibilityChange() {
    isTabVisible = !document.hidden
    if (isVisible && isTabVisible && !liveInput.reduced)
      scheduleNextFrame()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)

  const beamDirVec = new Three.Vector3()
  const beamUpVec = new Three.Vector3(0, 1, 0)
  const incomingTargetVec = new Three.Vector3()

  function renderFrame(now: number, dt: number, forceSnap = false) {
    physics.step(now, dt, liveInput, forceSnap)
    const s = physics.snapshot

    lightWorldPos.set(s.lightX, s.lightY, s.lightZ)
    keyLight.position.copy(lightWorldPos)

    camera.position.set(s.camX, s.camY, s.camZ)
    camera.lookAt(s.camX * 0.16, s.lookY, 0.0)

    // Aim the incoming white-gold Lighthouse Emblem ray cleanly from the H1 emblem into the active dichroic prism
    const focusIdx = s.hoveredIndex >= 0
      ? s.hoveredIndex
      : 2
    const focusCenter = prismWorldCenters[focusIdx]!
    incomingTargetVec.set(focusCenter.x, focusCenter.y + s.prismLifts[focusIdx]!, focusCenter.z)
    incomingBeamMesh.position.copy(incomingTargetVec)
    beamDirVec.set(-3.4 - incomingTargetVec.x, 4.6 - incomingTargetVec.y, -1.6 - incomingTargetVec.z).normalize()
    incomingBeamMesh.quaternion.setFromUnitVectors(beamUpVec, beamDirVec)
    incomingBeamMat.uniforms.uBoost!.value = 0.78 + s.hoverStrength * 0.75 + s.ringStrength * 0.65
    incomingBeamMat.uniforms.uDarkMode!.value = s.dark
    incomingBeamMat.uniforms.uTime!.value = now

    for (let i = 0; i < PRISM_SPECS.length; i++) {
      const worldCenter = prismWorldCenters[i]!
      const boost = s.prismBoosts[i]!
      const yaw = s.prismYaws[i]!
      const lift = s.prismLifts[i]!

      prismBoostsUniform[i] = boost
      prismYawsUniform[i] = yaw
      prismLiftsUniform[i] = lift

      const innerMat = prismShaderMats[i * 2]!
      const outerMat = prismShaderMats[i * 2 + 1]!
      innerMat.uniforms.uLightPos!.value.copy(lightWorldPos)
      innerMat.uniforms.uDarkMode!.value = s.dark
      innerMat.uniforms.uBoost!.value = boost
      outerMat.uniforms.uLightPos!.value.copy(lightWorldPos)
      outerMat.uniforms.uDarkMode!.value = s.dark
      outerMat.uniforms.uBoost!.value = boost

      // Physical 3D spring rotation + hover/flip levitation out of the aluminum rail slot!
      const pivot = prismPivots[i]!
      pivot.rotation.y = prismBaseYaw + yaw
      pivot.position.y = 0.82 + lift

      if (i > 0) {
        const beamIdx = i - 1
        const beamMesh = beamMeshes[beamIdx]!
        const beamMat = beamMats[beamIdx]!
        beamMesh.position.set(worldCenter.x, (worldCenter.y + lift) * 0.56, worldCenter.z + 0.08)
        // Outgoing volumetric blade steers dynamically with both spotlight AND prism twist!
        const steer = Math.sin(yaw) * 1.4
        beamDirVec.set(
          worldCenter.x - s.lightX + steer,
          -Math.max(1.1, s.lightY * 0.65),
          worldCenter.z - s.lightZ,
        ).normalize()
        beamMesh.quaternion.setFromUnitVectors(beamUpVec, beamDirVec)
        beamMat.uniforms.uBoost!.value = boost
        beamMat.uniforms.uDarkMode!.value = s.dark
        beamMat.uniforms.uTime!.value = now
      }
    }

    // Sync expanding Fresnel Lighthouse scan ring uniforms
    const ringRgb = PRISM_SPECS[Math.max(0, Math.min(4, s.ringColorIdx))]!.causticRgb
    ringOriginUniform.set(s.ringOriginX, s.ringOriginZ)
    ringColorUniform.set(ringRgb[0], ringRgb[1], ringRgb[2])

    dustMat.uniforms.uTime!.value = now
    dustMat.uniforms.uLightPos!.value.copy(lightWorldPos)
    dustMat.uniforms.uPointerVel!.value.set(s.velX, s.velY)
    dustMat.uniforms.uDarkMode!.value = s.dark

    wallMat.uniforms.uLightPos!.value.copy(lightWorldPos)
    wallMat.uniforms.uDarkMode!.value = s.dark

    shadowMat.uniforms.uLightPos!.value.copy(lightWorldPos)
    shadowMat.uniforms.uDarkMode!.value = s.dark

    causticTintMat.uniforms.uLightPos!.value.copy(lightWorldPos)
    causticTintMat.uniforms.uDarkMode!.value = s.dark
    causticTintMat.uniforms.uTime!.value = now
    causticTintMat.uniforms.uRingRadius!.value = s.ringRadius
    causticTintMat.uniforms.uRingStrength!.value = s.ringStrength

    causticGlowMat.uniforms.uLightPos!.value.copy(lightWorldPos)
    causticGlowMat.uniforms.uDarkMode!.value = s.dark
    causticGlowMat.uniforms.uTime!.value = now
    causticGlowMat.uniforms.uRingRadius!.value = s.ringRadius
    causticGlowMat.uniforms.uRingStrength!.value = s.ringStrength

    renderer.render(scene, camera)
  }

  function tick() {
    rafId = 0
    if (stageDisposed || !isVisible || !isTabVisible || liveInput.reduced)
      return
    const now = performance.now() * 0.001
    const dt = now - prevTime
    prevTime = now
    renderFrame(now, dt, false)
    scheduleNextFrame()
  }

  function scheduleNextFrame() {
    if (stageDisposed || rafId || liveInput.reduced || !isVisible || !isTabVisible)
      return
    rafId = window.requestAnimationFrame(tick)
  }

  requestStaticRedraw = () => {
    if (stageDisposed)
      return
    if (liveInput.reduced)
      renderFrame(performance.now() * 0.001, 0, true)
    else
      scheduleNextFrame()
  }

  cleanupScene = () => {
    if (stageDisposed)
      return
    stageDisposed = true
    if (rafId) {
      window.cancelAnimationFrame(rafId)
      rafId = 0
    }
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false)
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)

    prismGeo.dispose()
    prismShaderMats.forEach(m => m.dispose())
    incomingBeamGeo.dispose()
    incomingBeamMat.dispose()
    beamGeo.dispose()
    beamMats.forEach(m => m.dispose())
    dustGeo.dispose()
    dustMat.dispose()
    railBaseGeo.dispose()
    railLipGeo.dispose()
    railCenterLipGeo.dispose()
    endCapGeo.dispose()
    railBodyMat.dispose()
    railFrontMat.dispose()
    benchSlabGeo.dispose()
    chamferGeo.dispose()
    plinthGeo.dispose()
    plinthMat.dispose()
    benchMat.dispose()
    wallGeo.dispose()
    wallMat.dispose()
    overlayGeo.dispose()
    shadowMat.dispose()
    causticTintMat.dispose()
    causticGlowMat.dispose()

    lightTravertine.dispose()
    darkTravertine.dispose()
    loadedMacroTextures.forEach(t => t.dispose())
    brushedRailTex.dispose()
    plasterTex.dispose()
    lightEnv.dispose()
    darkEnv.dispose()

    renderer.dispose()
    renderer.domElement.remove()
    triggerThemeSwap = null
    triggerPulseFn = null
    requestStaticRedraw = null
  }

  renderFrame(performance.now() * 0.001, 0, true)
  webglFailed.value = false
  activeEngine.value = 'webgl'
  canvasReady.value = true
  emit('modeChange', '3d')

  if (!liveInput.reduced) {
    prevTime = performance.now() * 0.001
    scheduleNextFrame()
  }
}

onBeforeUnmount(() => {
  cleanupScene?.()
  cleanupScene = null
})
</script>

<template>
  <div
    ref="containerRef"
    class="ul-optical-stage"
    :class="{ 'ul-optical-stage--ready': canvasReady && !webglFailed }"
    :data-hero-engine="activeEngine"
    aria-hidden="true"
  />
</template>

<style scoped>
.ul-optical-stage {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  opacity: 0;
  filter: blur(10px) brightness(1.08);
  transform: scale(1.03);
  transition:
    opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1),
    filter 1.4s cubic-bezier(0.22, 1, 0.36, 1),
    transform 1.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.ul-optical-stage--ready {
  opacity: 1;
  filter: none;
  transform: none;
}

.ul-optical-stage :deep(.ul-stage-canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .ul-optical-stage {
    filter: none;
    transform: none;
    transition: opacity 0.3s ease;
  }
}
</style>
