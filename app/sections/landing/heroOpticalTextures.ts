import type * as THREE from 'three'

type ThreeModule = typeof THREE

// Deterministic mulberry32 PRNG so procedural stone, metal, and plaster stay stable across loads.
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

export interface TravertineTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  dispose: () => void
}

export interface RailTextureSet {
  map: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Generates layered Roman travertine stone (light mode) or honed dark volcanic basalt (dark mode)
 * with curved geological calcite strata, porous cavities, and mineral micro-grain.
 */
export function createTravertineTextures(
  Three: ThreeModule,
  mode: 'light' | 'dark',
): TravertineTextureSet {
  const width = 1536
  const height = 768
  const rng = createRng(
    mode === 'light'
      ? 198401
      : 198402,
  )

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = width
  colorCanvas.height = height
  const ctx = colorCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = width
  bumpCanvas.height = height
  const bCtx = bumpCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = width
  roughCanvas.height = height
  const rCtx = roughCanvas.getContext('2d')!

  ctx.fillStyle = mode === 'light'
    ? '#D3C9B7'
    : '#101319'
  ctx.fillRect(0, 0, width, height)

  bCtx.fillStyle = '#C6C6C6'
  bCtx.fillRect(0, 0, width, height)

  rCtx.fillStyle = mode === 'light'
    ? '#B2B2B2'
    : '#6E6E6E'
  rCtx.fillRect(0, 0, width, height)

  // Flowing curved geological strata bands (avoids sterile ruler-straight rectangles)
  for (let i = 0; i < 96; i++) {
    const baseY = rng() * height
    const thickness = 5 + rng() * 34
    const waveAmp = 4 + rng() * 14
    const waveFreq = (1 + Math.floor(rng() * 3)) * ((Math.PI * 2) / width)
    const phase = rng() * Math.PI * 2
    const tone = rng()

    ctx.beginPath()
    ctx.moveTo(0, baseY)
    for (let x = 0; x <= width; x += 32) {
      const y = baseY + Math.sin(x * waveFreq + phase) * waveAmp + Math.cos(x * waveFreq * 2.1 - phase) * (waveAmp * 0.35)
      ctx.lineTo(x, y)
    }
    for (let x = width; x >= 0; x -= 32) {
      const y = baseY + thickness + Math.sin(x * waveFreq + phase + 0.3) * waveAmp
      ctx.lineTo(x, y)
    }
    ctx.closePath()

    if (mode === 'light') {
      const r = Math.round(208 + (tone - 0.5) * 34)
      const g = Math.round(196 + (tone - 0.5) * 32)
      const b = Math.round(175 + (tone - 0.5) * 28)
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.18 + rng() * 0.28})`
    }
    else {
      const r = Math.round(17 + (tone - 0.5) * 12)
      const g = Math.round(21 + (tone - 0.5) * 13)
      const b = Math.round(28 + (tone - 0.5) * 15)
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.22 + rng() * 0.28})`
    }
    ctx.fill()

    // Match roughness variation to mineral veins for subtle raking sheen
    const roughVal = Math.round(
      (mode === 'light'
        ? 168
        : 98) + (tone - 0.5) * 44,
    )
    rCtx.fillStyle = `rgba(${roughVal}, ${roughVal}, ${roughVal}, 0.22)`
    rCtx.fillRect(0, baseY, width, thickness)
  }

  // Soft cloudy calcite mineral deposits
  for (let i = 0; i < 180; i++) {
    const x = rng() * width
    const y = rng() * height
    const rx = 36 + rng() * 190
    const ry = 4 + rng() * 20
    const bright = rng() > 0.45
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rx)
    if (mode === 'light') {
      grad.addColorStop(
        0,
        bright
          ? 'rgba(245, 240, 229, 0.32)'
          : 'rgba(154, 138, 114, 0.22)',
      )
      grad.addColorStop(1, 'rgba(211, 201, 183, 0)')
    }
    else {
      grad.addColorStop(
        0,
        bright
          ? 'rgba(32, 37, 48, 0.22)'
          : 'rgba(5, 7, 10, 0.28)',
      )
      grad.addColorStop(1, 'rgba(16, 19, 25, 0)')
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / rx)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Natural travertine porous cavities (pronounced on light stone, honed and understated on dark basalt)
  const poreCount = mode === 'light'
    ? 1100
    : 420
  for (let i = 0; i < poreCount; i++) {
    const x = rng() * width
    const y = rng() * height
    const w = 3 + rng() * 24 * (
      rng() > 0.85
        ? 2.2
        : 1
    )
    const h = 1.2 + rng() * 4.4
    const depth = 0.25 + rng() * 0.62

    if (mode === 'light') {
      ctx.fillStyle = `rgba(246, 241, 230, ${depth * 0.38})`
      ctx.fillRect(x, y + h * 0.68, w, 1.1)
      ctx.fillStyle = `rgba(118, 104, 82, ${depth * 0.64})`
    }
    else {
      ctx.fillStyle = `rgba(4, 5, 8, ${depth * 0.52})`
    }

    ctx.beginPath()
    ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5, (rng() - 0.5) * 0.08, 0, Math.PI * 2)
    ctx.fill()

    const bVal = Math.round(192 - depth * (
      mode === 'light'
        ? 172
        : 95
    ))
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`
    bCtx.beginPath()
    bCtx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.56, h * 0.56, 0, 0, Math.PI * 2)
    bCtx.fill()

    rCtx.fillStyle = mode === 'light'
      ? 'rgba(242, 242, 242, 0.72)'
      : 'rgba(190, 190, 190, 0.48)'
    rCtx.beginPath()
    rCtx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.56, h * 0.56, 0, 0, Math.PI * 2)
    rCtx.fill()
  }

  // Fine mineral crystalline speckles
  for (let i = 0; i < 4200; i++) {
    const x = rng() * width
    const y = rng() * height
    const s = 0.8 + rng() * 1.5
    if (mode === 'light') {
      ctx.fillStyle = rng() > 0.48
        ? 'rgba(255, 251, 242, 0.16)'
        : 'rgba(108, 94, 74, 0.13)'
    }
    else {
      ctx.fillStyle = rng() > 0.52
        ? 'rgba(46, 54, 68, 0.07)'
        : 'rgba(4, 5, 8, 0.16)'
    }
    ctx.fillRect(x, y, s, s)
  }

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new Three.CanvasTexture(canvas)
    tex.wrapS = Three.RepeatWrapping
    tex.wrapT = Three.RepeatWrapping
    tex.repeat.set(2.1, 1.2)
    tex.anisotropy = 8
    if (isColor)
      tex.colorSpace = Three.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  const map = configure(colorCanvas, true)
  const bumpMap = configure(bumpCanvas, false)
  const roughnessMap = configure(roughCanvas, false)

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose()
      bumpMap.dispose()
      roughnessMap.dispose()
    },
  }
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
 * Generates multi-scale Venetian limewash plaster relief texture for the gallery back wall.
 * Sampled with screen-space derivative bump perturbation in WALL_FRAGMENT_SHADER so raking
 * cursor light visibly grazes across the wall plaster grain.
 */
export function createPlasterTexture(Three: ThreeModule): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(198409)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)

  // Broad overlapping Venetian trowel sweeps
  for (let i = 0; i < 130; i++) {
    const x = rng() * size
    const y = rng() * size
    const rx = 38 + rng() * 145
    const ry = 22 + rng() * 90
    const angle = (rng() - 0.5) * 1.4
    const v = rng() > 0.5
      ? 156
      : 100
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    grad.addColorStop(0, `rgba(${v}, ${v}, ${v}, 0.16)`)
    grad.addColorStop(1, 'rgba(128, 128, 128, 0)')
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(1, ry / rx)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Fine mineral limewash aggregate grain
  for (let i = 0; i < 5500; i++) {
    const x = rng() * size
    const y = rng() * size
    const v = 104 + Math.floor(rng() * 48)
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.28)`
    ctx.fillRect(x, y, 1.4, 1.4)
  }

  const tex = new Three.CanvasTexture(canvas)
  tex.wrapS = Three.RepeatWrapping
  tex.wrapT = Three.RepeatWrapping
  tex.repeat.set(3.0, 1.8)
  tex.needsUpdate = true
  return tex
}

/**
 * Generates a high-contrast studio softbox PMREM environment map for anodized rail and stone bounce.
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
