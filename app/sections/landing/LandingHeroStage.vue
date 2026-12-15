<script setup lang="ts">
import type * as THREE from 'three'
import type { HeroPulseMode, OpticalInputState } from './heroOpticalPhysics'
import type { WebGPUOpticalController } from './heroOpticalWebGPU'
import { usePreferredReducedMotion } from '@vueuse/core'
import { hasWebGL, isFallbackAdapter, readHeroEngineRequest } from './heroCapability'
import { createOpticalPhysics } from './heroOpticalPhysics'
import {
  BENCH_OVERLAY_VERTEX_SHADER,
  CAUSTICS_FRAGMENT_SHADER,
  PRISM_FRAGMENT_SHADER,
  PRISM_VERTEX_SHADER,
  SHADOW_FRAGMENT_SHADER,
} from './heroOpticalShaders'
import {
  createBrushedRailTextures,
  createStudioEnvMap,
} from './heroOpticalTextures'

export type { HeroPulseMode } from './heroOpticalPhysics'
export type HeroRenderEngine = 'pending' | 'webgpu' | 'webgl' | '2d'

const {
  pointerX = 0,
  pointerY = 0,
  pointerActive = false,
  pulseSeq = 0,
  pulseMode = 'sweep',
  selected = 4,
  overStage = false,
} = defineProps<{
  pointerX?: number
  pointerY?: number
  pointerActive?: boolean
  pulseSeq?: number
  pulseMode?: HeroPulseMode
  selected?: number
  overStage?: boolean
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
  overStage: false,
  selected: 4,
  darkTarget: 0,
  reduced: false,
}

let triggerThemeSwap: ((dark: boolean) => void) | null = null
let triggerPulseFn: ((mode: HeroPulseMode, originIdx: number) => void) | null = null
let requestStaticRedraw: (() => void) | null = null
let cleanupScene: (() => void) | null = null

watch(
  () => [
    pointerX,
    pointerY,
    pointerActive,
    overStage,
  ] as const,
  ([x, y, active, over]) => {
    liveInput.px = x
    liveInput.py = y
    liveInput.active = active
    liveInput.overStage = over
  },
  { immediate: true },
)

watch(() => selected, (index) => {
  liveInput.selected = index
  requestStaticRedraw?.()
}, { immediate: true })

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
    triggerPulseFn?.(pulseMode, selected)
})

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

  const requested = readHeroEngineRequest()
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
    const startedWebGPU = await tryStartWebGPUStage(container, () => disposedBeforeMount, requested === 'webgpu')
    if (startedWebGPU)
      return
    if (disposedBeforeMount)
      return
  }

  // Tier 2: Three.js WebGL2 kinetic optical stage. Software WebGL runs at single digit FPS, so it gets the static hero.
  const allowSoftware = requested === 'webgl'
  if (!hasWebGL({ allowSoftware })) {
    activateFallback2D()
    return
  }

  // Scene setup can still throw (shader compile, texture upload); fall back to the splash.
  await startWebGLStage(container, () => disposedBeforeMount, allowSoftware).catch(() => {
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
  allowFallbackAdapter: boolean,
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
    }, {
      // A fallback adapter renders on the CPU, so it gets the static hero unless ?hero=webgpu forces it.
      acceptAdapter: adapter => allowFallbackAdapter || !isFallbackAdapter(adapter),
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
  triggerPulseFn = (mode, originIdx) => {
    physics.triggerPulse(performance.now() * 0.001, mode, originIdx)
  }

  function updateSize() {
    const rect = container.getBoundingClientRect()
    const w = Math.max(1, Math.round(rect.width))
    const h = Math.max(1, Math.round(rect.height))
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
  allowSoftware: boolean,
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
      failIfMajorPerformanceCaveat: !allowSoftware,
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
      ? '#1A1C20'
      : '#FFFFFF',
  )

  const camera = new Three.PerspectiveCamera(10, 16 / 9, 0.1, 45)
  const brushedRailTex = createBrushedRailTextures(Three)
  const lightEnv = createStudioEnvMap(Three, renderer, 'light')
  const darkEnv = createStudioEnvMap(Three, renderer, 'dark')

  // Progressive high-res Nano Banana material maps (instant procedural paint on frame 1, seamless swap once decoded)
  const texLoader = new Three.TextureLoader()
  const loadedMacroTextures: THREE.Texture[] = []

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

  // Shared live shader uniform arrays
  const prismColorsUniform = PRISM_SPECS.map(s => new Three.Vector3(...s.causticRgb))
  const prismBoostsUniform = [0, 0, 0, 0, 0]
  const prismYawsUniform = [0, 0, 0, 0, 0]
  const prismLiftsUniform = [0, 0, 0, 0, 0]
  const railDir2D = new Three.Vector2(Math.cos(railYaw), -Math.sin(railYaw))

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
    scene.background = new Three.Color(
      dark
        ? '#1A1C20'
        : '#FFFFFF',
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
  triggerPulseFn = (mode, originIdx) => {
    physics.triggerPulse(performance.now() * 0.001, mode, originIdx)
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

    camera.aspect = aspect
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

  function renderFrame(now: number, dt: number, forceSnap = false) {
    physics.step(now, dt, liveInput, forceSnap)
    const s = physics.snapshot

    lightWorldPos.set(s.lightX, s.lightY, s.lightZ)
    keyLight.position.copy(lightWorldPos)

    camera.position.set(s.camX, s.camY, s.camZ)
    camera.lookAt(s.camX * 0.16, s.lookY, 0.0)

    for (let i = 0; i < PRISM_SPECS.length; i++) {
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
    }

    // Sync expanding Fresnel Lighthouse scan ring uniforms
    const ringRgb = PRISM_SPECS[Math.max(0, Math.min(4, s.ringColorIdx))]!.causticRgb
    ringOriginUniform.set(s.ringOriginX, s.ringOriginZ)
    ringColorUniform.set(ringRgb[0], ringRgb[1], ringRgb[2])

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
    railBaseGeo.dispose()
    railLipGeo.dispose()
    railCenterLipGeo.dispose()
    endCapGeo.dispose()
    railBodyMat.dispose()
    railFrontMat.dispose()
    overlayGeo.dispose()
    shadowMat.dispose()
    causticTintMat.dispose()
    causticGlowMat.dispose()

    loadedMacroTextures.forEach(t => t.dispose())
    brushedRailTex.dispose()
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
  transition: opacity 0.5s ease;
  mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent), linear-gradient(#000 84%, transparent);
  mask-composite: intersect;
}

.ul-optical-stage--ready {
  opacity: 1;
}

.ul-optical-stage :deep(.ul-stage-canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
