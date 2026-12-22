export type HeroPulseMode = 'sweep' | 'cli' | 'ci' | 'mcp' | 'static'

export interface OpticalInputState {
  px: number
  py: number
  active: boolean
  darkTarget: number
  reduced: boolean
}

export interface OpticalSimSnapshot {
  lightX: number
  lightY: number
  lightZ: number
  camX: number
  camY: number
  camZ: number
  lookY: number
  dark: number
  velX: number
  velY: number
  prismYaws: [number, number, number, number, number]
  prismLifts: [number, number, number, number, number]
  prismBoosts: [number, number, number, number, number]
  hoveredIndex: number
  hoverStrength: number
  ringOriginX: number
  ringOriginZ: number
  ringRadius: number
  ringStrength: number
  ringColorIdx: number
}

export const PRISM_WORLD_X: readonly [number, number, number, number, number] = [-1.21, -0.59, 0.02, 0.63, 1.24]
export const PRISM_WORLD_Z: readonly [number, number, number, number, number] = [-0.22, -0.37, -0.52, -0.67, -0.82]

/**
 * Shared spring-damper kinetic physics for the 5 optical glass prisms, cursor spotlight,
 * opening Lighthouse awakening sweep, hover levitation, strummed velocity torque,
 * staggered 180-degree click flip-waves, and expanding Fresnel scan rings.
 */
export function createOpticalPhysics(initialDark: number, reduced: boolean) {
  const baseCamY = 2.48
  const prismCount = 5

  // Per-prism spring states (extra offset added on top of prismBaseYaw)
  const yawOffset = [0, 0, 0, 0, 0]
  const yawVel = [0, 0, 0, 0, 0]
  const spinTarget = [0, 0, 0, 0, 0]
  const liftOffset = [0, 0, 0, 0, 0]
  const liftVel = [0, 0, 0, 0, 0]
  const boostSmooth = [0, 0, 0, 0, 0]

  // Staggered kinetic flip-wave queue (each prism triggers at scheduledAt)
  const scheduledFlipAt = [-1, -1, -1, -1, -1]
  const scheduledFlipStrength = [0, 0, 0, 0, 0]

  let prevPx = 0
  let prevPy = 0
  let smoothVelX = 0
  let smoothVelY = 0
  let idleBlend = 1
  let lastActiveTime = -10
  let pulseStart = -10
  let pulseMode: HeroPulseMode = 'sweep'
  let ringStart = -10
  let ringOriginX = 0.02
  let ringOriginZ = -0.52
  let ringColorIdx = 2
  let awakeningDone = reduced

  const snapshot: OpticalSimSnapshot = {
    lightX: 2.8,
    lightY: 3.55,
    lightZ: -3.45,
    camX: 0,
    camY: baseCamY,
    camZ: 13.8,
    lookY: 1.44,
    dark: initialDark,
    velX: 0,
    velY: 0,
    prismYaws: [0, 0, 0, 0, 0],
    prismLifts: [0, 0, 0, 0, 0],
    prismBoosts: [0, 0, 0, 0, 0],
    hoveredIndex: -1,
    hoverStrength: 0,
    ringOriginX: 0.02,
    ringOriginZ: -0.52,
    ringRadius: 0,
    ringStrength: 0,
    ringColorIdx: 2,
  }

  function findClosestPrismIndex(pxNormalized: number): number {
    const beamX = pxNormalized * 2.5
    let best = 2
    let bestDist = Infinity
    for (let i = 0; i < prismCount; i++) {
      const d = Math.abs(PRISM_WORLD_X[i]! - beamX)
      if (d < bestDist) {
        bestDist = d
        best = i
      }
    }
    return best
  }

  /**
   * Fires a staggered 180-degree optical flip-wave + expanding Fresnel scan ring.
   */
  function triggerPulse(now: number, mode: HeroPulseMode, originPx?: number) {
    pulseStart = now
    pulseMode = mode
    ringStart = now

    const originIdx = mode === 'cli'
      ? 2
      : mode === 'ci'
        ? 3
        : mode === 'mcp'
          ? 1
          : originPx !== undefined
            ? findClosestPrismIndex(originPx)
            : 0

    ringOriginX = PRISM_WORLD_X[originIdx]!
    ringOriginZ = PRISM_WORLD_Z[originIdx]!
    ringColorIdx = originIdx

    if (mode === 'sweep' || mode === 'static') {
      // Full staggered 180-degree crystal flip ripple outward from clicked prism
      for (let i = 0; i < prismCount; i++) {
        const hopDist = Math.abs(i - originIdx)
        scheduledFlipAt[i] = now + hopDist * 0.072
        scheduledFlipStrength[i] = Math.PI
      }
    }
    else {
      // Targeted quick optical nod + hop on the focused runtime spectrum prism
      scheduledFlipAt[originIdx] = now
      scheduledFlipStrength[originIdx] = Math.PI
      for (let i = 0; i < prismCount; i++) {
        if (i !== originIdx) {
          yawVel[i]! += (i < originIdx
            ? -1
            : 1) * 2.6
          liftVel[i]! += 0.45
        }
      }
    }
  }

  function updateViewport(aspect: number) {
    if (aspect < 1.0) {
      snapshot.camZ = 20.6 + (1.0 - aspect) * 6.8
      snapshot.lookY = 2.08
    }
    else if (aspect < 1.55) {
      const t = (1.55 - aspect) / 0.55
      snapshot.camZ = 13.8 + t * 6.8
      snapshot.lookY = 1.44 + t * 0.64
    }
    else {
      snapshot.camZ = 13.8
      snapshot.lookY = 1.44
    }
  }

  function step(now: number, dt: number, input: OpticalInputState, forceSnap: boolean) {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.045)
    const smoothFactor = forceSnap
      ? 1
      : 1 - Math.exp(-clampedDt * 6.2)
    const camSmooth = forceSnap
      ? 1
      : 1 - Math.exp(-clampedDt * 4.2)

    // Opening Lighthouse awakening sweep 0.25s after mount so the sculpture immediately signals life
    if (!awakeningDone && !input.reduced && !forceSnap) {
      awakeningDone = true
      pulseStart = now
      pulseMode = 'sweep'
      ringStart = now + 0.1
      ringOriginX = PRISM_WORLD_X[0]!
      ringOriginZ = PRISM_WORLD_Z[0]!
      ringColorIdx = 2
      for (let i = 0; i < prismCount; i++) {
        scheduledFlipAt[i] = now + 0.06 + i * 0.085
        scheduledFlipStrength[i] = 0.52 // Graceful 30-degree opening kinetic nod
      }
    }

    if (input.active)
      lastActiveTime = now

    // Track pointer sweep velocity so fast cursor swipes "strum" the glass prisms like a light harp
    const rawVx = input.active
      ? (input.px - prevPx) / clampedDt
      : 0
    const rawVy = input.active
      ? (input.py - prevPy) / clampedDt
      : 0
    prevPx = input.px
    prevPy = input.py

    const velLerp = forceSnap
      ? 1
      : 1 - Math.exp(-clampedDt * 9.0)
    smoothVelX += (Math.max(-6, Math.min(6, rawVx)) - smoothVelX) * velLerp
    smoothVelY += (Math.max(-6, Math.min(6, rawVy)) - smoothVelY) * velLerp
    snapshot.velX = smoothVelX
    snapshot.velY = smoothVelY

    const wantIdle = !input.active && (now - lastActiveTime > 3.2)
    const targetIdle = (wantIdle && !input.reduced)
      ? 1
      : 0
    idleBlend += (targetIdle - idleBlend) * (
      forceSnap
        ? 1
        : 1 - Math.exp(-clampedDt * 1.4)
    )

    // Sculptural idle Lighthouse sunbeam drift (~14s loop)
    const idleX = Math.sin(now * 0.44) * 3.2 + 0.6
    const idleY = 3.55 + Math.cos(now * 0.31) * 0.55
    const idleZ = -3.35 + Math.cos(now * 0.44) * 0.5

    // Cursor-steered gallery spotlight with wide dynamic sweep range
    const cursorX = input.px * 6.2
    const cursorY = 3.55 - input.py * 1.65
    const cursorZ = -3.45 - Math.abs(input.px) * 0.45 + input.py * 0.55

    let targetLightX = forceSnap && input.reduced
      ? 2.8
      : cursorX * (1 - idleBlend) + idleX * idleBlend
    let targetLightY = forceSnap && input.reduced
      ? 3.55
      : cursorY * (1 - idleBlend) + idleY * idleBlend
    const targetLightZ = forceSnap && input.reduced
      ? -3.45
      : cursorZ * (1 - idleBlend) + idleZ * idleBlend

    const pulseAge = now - pulseStart
    if (!input.reduced && pulseAge >= 0 && pulseAge < 0.95 && (pulseMode === 'sweep' || pulseMode === 'static')) {
      const p = pulseAge / 0.95
      const arc = Math.sin(p * Math.PI)
      const sweepX = -5.8 + p * 11.6
      targetLightX = targetLightX * (1 - arc * 0.78) + sweepX * (arc * 0.78)
      targetLightY = targetLightY * (1 - arc * 0.42) + 2.65 * (arc * 0.42)
    }

    snapshot.lightX += (targetLightX - snapshot.lightX) * smoothFactor
    snapshot.lightY += (targetLightY - snapshot.lightY) * smoothFactor
    snapshot.lightZ += (targetLightZ - snapshot.lightZ) * smoothFactor

    // Expressive yet controlled 3D museum parallax
    const targetCamX = input.reduced
      ? 0
      : input.px * 0.92 * (1 - idleBlend * 0.65)
    const targetCamY = input.reduced
      ? baseCamY
      : baseCamY - input.py * 0.28 * (1 - idleBlend * 0.65)
    snapshot.camX += (targetCamX - snapshot.camX) * camSmooth
    snapshot.camY += (targetCamY - snapshot.camY) * camSmooth

    snapshot.dark += (input.darkTarget - snapshot.dark) * (
      forceSnap
        ? 1
        : 1 - Math.exp(-clampedDt * 6.5)
    )

    // Determine hovered prism directly beneath cursor ray
    const beamCenterX = input.active
      ? input.px * 2.45
      : snapshot.lightX * 0.42
    let bestHover = -1
    let bestDist = 0.62

    for (let i = 0; i < prismCount; i++) {
      const wx = PRISM_WORLD_X[i]!
      const distX = Math.abs(wx - beamCenterX)
      if (input.active && distX < bestDist) {
        bestDist = distX
        bestHover = i
      }
    }

    snapshot.hoveredIndex = bestHover
    snapshot.hoverStrength = bestHover >= 0
      ? Math.max(0, 1 - bestDist / 0.62)
      : 0

    // Integrate per-prism kinetic springs (yaw rotation + magnetic hover/flip lift + optical boost)
    const yawK = 54.0
    const yawD = 8.4
    const liftK = 68.0
    const liftD = 10.2

    for (let i = 0; i < prismCount; i++) {
      const wx = PRISM_WORLD_X[i]!
      const distX = Math.abs(wx - beamCenterX)
      const proximity = Math.exp(-distX * distX * 1.25)

      // Fire scheduled flip-wave impulse when its stagger time arrives
      if (!input.reduced && scheduledFlipAt[i]! >= 0 && now >= scheduledFlipAt[i]!) {
        const strength = scheduledFlipStrength[i]!
        scheduledFlipAt[i] = -1
        if (strength >= 2.5) {
          // Full 180-degree symmetric crystal spin + crisp hop out of rail
          spinTarget[i]! += Math.PI
          yawVel[i]! += 4.2
          liftVel[i]! += 1.65
        }
        else {
          // Graceful opening awakening nod
          yawVel[i]! += 4.8
          liftVel[i]! += 0.82
        }
      }

      // Hover & cursor-beam tracking yaw: active prism twists up to ~28 deg to catch & split the beam
      const hoverYaw = input.reduced
        ? 0
        : input.active
          ? Math.max(-0.52, Math.min(0.52, (beamCenterX - wx) * 0.48)) * (0.35 + proximity * 0.85)
          : Math.sin(now * 0.7 + i * 0.72) * 0.08 * idleBlend

      // Fast cursor swipe "strums" nearby prisms with velocity torque
      if (!input.reduced && input.active && proximity > 0.25) {
        yawVel[i]! += smoothVelX * proximity * clampedDt * 2.8
      }

      const targetYaw = spinTarget[i]! + hoverYaw
      if (forceSnap || input.reduced) {
        yawOffset[i] = targetYaw
        yawVel[i] = 0
      }
      else {
        const yawForce = (targetYaw - yawOffset[i]!) * yawK - yawVel[i]! * yawD
        yawVel[i]! += yawForce * clampedDt
        yawOffset[i]! += yawVel[i]! * clampedDt
      }

      // Subtle optical levitation out of the rail slot on direct hover
      const hoverLift = input.reduced
        ? 0
        : input.active
          ? proximity * 0.115 * (0.65 + Math.min(0.5, Math.abs(smoothVelX) * 0.12))
          : (0.5 + 0.5 * Math.sin(now * 0.85 - i * 0.65)) * 0.018 * idleBlend

      if (forceSnap || input.reduced) {
        liftOffset[i] = 0
        liftVel[i] = 0
      }
      else {
        const liftForce = (hoverLift - liftOffset[i]!) * liftK - liftVel[i]! * liftD
        liftVel[i]! += liftForce * clampedDt
        liftOffset[i]! = Math.max(0, liftOffset[i]! + liftVel[i]! * clampedDt)
      }

      // Optical excitation boost combines cursor proximity, kinetic angular velocity flare, and pulse wave
      const cursorFocus = proximity * (
        input.active
          ? 0.92
          : 0.34
      )
      const kineticFlare = Math.min(0.75, Math.abs(yawVel[i]!) * 0.14)

      let pulseBoost = 0
      if (pulseAge >= 0 && pulseAge < 1.0) {
        const env = 1 - pulseAge / 1.0
        if (pulseMode === 'cli') {
          const d = Math.abs(i - 2)
          pulseBoost = Math.exp(-d * d * 1.4) * Math.sin((pulseAge / 1.0) * Math.PI) * 1.45
        }
        else if (pulseMode === 'ci') {
          const front = 3.2 - (pulseAge / 0.65) * 1.5
          const d = i - front
          pulseBoost = Math.exp(-d * d * 2.0) * env * 1.45
        }
        else if (pulseMode === 'mcp') {
          const front = 0.8 + (pulseAge / 0.65) * 1.5
          const d = i - front
          pulseBoost = Math.exp(-d * d * 2.0) * env * 1.45
        }
        else {
          const waveFront = -2.2 + (pulseAge / 0.72) * 4.4
          const dWave = wx - waveFront
          pulseBoost = Math.exp(-dWave * dWave * 1.8) * env * 1.55
        }
      }

      const targetBoost = Math.min(cursorFocus + kineticFlare + pulseBoost, 1.85)
      boostSmooth[i]! += (targetBoost - boostSmooth[i]!) * (
        forceSnap
          ? 1
          : 1 - Math.exp(-clampedDt * 9.5)
      )

      snapshot.prismYaws[i] = yawOffset[i]!
      snapshot.prismLifts[i] = liftOffset[i]!
      snapshot.prismBoosts[i] = boostSmooth[i]!
    }

    // Expanding Fresnel Lighthouse scan wavefront across the travertine bench
    const ringAge = now - ringStart
    if (!input.reduced && ringAge >= 0 && ringAge < 1.35) {
      const p = ringAge / 1.35
      // Ease-out radial optical wave expanding up to 5.4 world units across the stone bench
      const eased = 1 - (1 - p) ** 2.4
      snapshot.ringOriginX = ringOriginX
      snapshot.ringOriginZ = ringOriginZ
      snapshot.ringRadius = 0.2 + eased * 5.2
      snapshot.ringStrength = Math.sin(p * Math.PI) * (1 - p * 0.45)
      snapshot.ringColorIdx = ringColorIdx
    }
    else {
      snapshot.ringRadius = 0
      snapshot.ringStrength = 0
    }
  }

  return {
    snapshot,
    triggerPulse,
    updateViewport,
    step,
  }
}
