import type * as THREE from 'three'

type ThreeModule = typeof THREE

// Deterministic mulberry32 PRNG so the procedural metal stays stable across loads.
function createRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state |= 0
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface RailTextureSet {
  map: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Generates brushed anodized aluminum textures + subtle laser-etched optical calibration ticks
 * for the front face of the machined matte-black optical rail.
 */
export function createBrushedRailTextures(Three: ThreeModule): RailTextureSet {
  const width = 1024
  const height = 128
  const rng = createRng(198477)

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = width
  colorCanvas.height = height
  const ctx = colorCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = width
  roughCanvas.height = height
  const rCtx = roughCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = width
  bumpCanvas.height = height
  const bCtx = bumpCanvas.getContext('2d')!

  // Deep anodized warm obsidian aluminum base
  ctx.fillStyle = '#15171C'
  ctx.fillRect(0, 0, width, height)

  rCtx.fillStyle = '#787878'
  rCtx.fillRect(0, 0, width, height)

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, width, height)

  // Horizontal brushed aluminum hairline grain
  for (let i = 0; i < 420; i++) {
    const y = rng() * height
    const bright = rng() > 0.5
    ctx.fillStyle = bright
      ? `rgba(255, 255, 255, ${0.014 + rng() * 0.025})`
      : `rgba(0, 0, 0, ${0.06 + rng() * 0.08})`
    ctx.fillRect(0, y, width, 1)

    const rv = Math.round(108 + (rng() - 0.5) * 44)
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.35)`
    rCtx.fillRect(0, y, width, 1)

    const bv = Math.round(128 + (rng() - 0.5) * 32)
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.4)`
    bCtx.fillRect(0, y, width, 1)
  }

  // Precision Dieter Rams / optical bench vernier calibration hairlines along lower front edge
  const padX = 76
  const spanW = width - padX * 2
  const tickCount = 60
  for (let i = 0; i <= tickCount; i++) {
    const x = Math.round(padX + (i / tickCount) * spanW)
    const isMajor = i % 15 === 0
    const isMid = i % 5 === 0
    const tickH = isMajor
      ? 24
      : (isMid
          ? 16
          : 9)
    const alpha = isMajor
      ? 0.36
      : (isMid
          ? 0.22
          : 0.12)

    ctx.fillStyle = `rgba(232, 228, 218, ${alpha})`
    ctx.fillRect(x, height - tickH - 16, isMajor ? 2 : 1, tickH)

    // Etched ticks are slightly brighter and smoother/recessed
    bCtx.fillStyle = 'rgb(70, 70, 70)'
    bCtx.fillRect(x, height - tickH - 16, isMajor ? 2 : 1, tickH)
  }

  // 5 micro chromatic alignment dots positioned directly under each prism slot (subtle brand signature)
  const prismColors = [
    '#717682',
    '#0EA5E9',
    '#10B981',
    '#F59E0B',
    '#F43F5E',
  ]
  const slotFractions = [0.169, 0.334, 0.5, 0.666, 0.831]
  for (let i = 0; i < 5; i++) {
    const cx = width * slotFractions[i]!
    const cy = height * 0.34
    ctx.fillStyle = prismColors[i]!
    ctx.globalAlpha = i === 0
      ? 0.55
      : 0.85
    ctx.beginPath()
    ctx.arc(cx, cy, 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  const map = new Three.CanvasTexture(colorCanvas)
  map.colorSpace = Three.SRGBColorSpace
  map.anisotropy = 8
  map.needsUpdate = true

  const roughnessMap = new Three.CanvasTexture(roughCanvas)
  roughnessMap.anisotropy = 8
  roughnessMap.needsUpdate = true

  const bumpMap = new Three.CanvasTexture(bumpCanvas)
  bumpMap.anisotropy = 8
  bumpMap.needsUpdate = true

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose()
      roughnessMap.dispose()
      bumpMap.dispose()
    },
  }
}

/**
 * Generates a high-contrast studio softbox PMREM environment map for the anodized rail.
 */
export function createStudioEnvMap(
  Three: ThreeModule,
  renderer: THREE.WebGLRenderer,
  mode: 'light' | 'dark',
): THREE.Texture {
  const pmrem = new Three.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()

  const envScene = new Three.Scene()
  envScene.background = new Three.Color(
    mode === 'light'
      ? '#D9D3C7'
      : '#080A0F',
  )

  const addPanel = (
    color: string,
    intensity: number,
    pos: [number, number, number],
    scale: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0],
  ) => {
    const c = new Three.Color(color).multiplyScalar(intensity)
    const mat = new Three.MeshBasicMaterial({ color: c, side: Three.DoubleSide })
    const mesh = new Three.Mesh(new Three.PlaneGeometry(1, 1), mat)
    mesh.position.set(...pos)
    mesh.scale.set(...scale)
    mesh.lookAt(...lookAt)
    envScene.add(mesh)
  }

  if (mode === 'light') {
    addPanel('#FFFDF8', 2.4, [0, 9, 1], [14, 7, 1])
    addPanel('#FFF6E8', 4.6, [6.5, 5.2, 4.5], [4.5, 7.5, 1])
    addPanel('#F4F8FF', 3.4, [-7.2, 3.2, 3.2], [2.4, 8.5, 1])
    addPanel('#EAE4D8', 1.35, [0, 2.5, -8], [18, 10, 1])
    addPanel('#DCD2C0', 1.15, [0, -5, 1], [16, 12, 1])
  }
  else {
    addPanel('#FFF9F0', 3.6, [6.2, 5.4, 4.8], [3.2, 8.0, 1])
    addPanel('#DCEEFF', 2.8, [-6.8, 3.8, 3.6], [2.0, 8.0, 1])
    addPanel('#FFFFFF', 2.2, [0, 9.2, 0.5], [10.0, 2.6, 1])
  }

  const rt = pmrem.fromScene(envScene, 0.035)
  pmrem.dispose()

  envScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry)
      mesh.geometry.dispose()
    if (mesh.material) {
      if (Array.isArray(mesh.material))
        mesh.material.forEach(m => m.dispose())
      else
        mesh.material.dispose()
    }
  })

  return rt.texture
}
