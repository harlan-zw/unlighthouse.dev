import type { OpticalSimSnapshot } from './heroOpticalPhysics'
import { Device } from '@vgpu/core'

export interface WebGPUOpticalController {
  render: (time: number, state: OpticalSimSnapshot) => void
  resize: (width: number, height: number, dpr: number) => void
  dispose: () => void
}

/**
 * Physically-based WebGPU WGSL raytraced / raymarched kinetic optical prism stage.
 * Drives all 5 beveled 4-point glass star prisms with live spring-physics rotation & levitation,
 * multi-prism Snell refraction, Beer-Lambert absorption, wall-bounced chromatic streaks,
 * cellular crystal caustics, and expanding Fresnel Lighthouse scan rings.
 */
export const HERO_OPTICAL_WGSL = /* wgsl */ `
struct Uniforms {
  resolution: vec2<f32>,
  time: f32,
  darkMode: f32,
  lightPos: vec4<f32>,
  camPos: vec4<f32>,
  camTarget: vec4<f32>,
  boostA: vec4<f32>,
  boostB: vec4<f32>,
  yawA: vec4<f32>,
  yawB: vec4<f32>,
  liftA: vec4<f32>,
  ring: vec4<f32>,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VSOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0)
  );
  let p = positions[vid];
  var out: VSOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = p * 0.5 + 0.5;
  return out;
}

fn sq(x: f32) -> f32 {
  return x * x;
}

fn rot2(a: f32) -> mat2x2<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat2x2<f32>(c, -s, s, c);
}

fn hash21(p: vec2<f32>) -> f32 {
  var q = fract(p * vec2<f32>(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn noise2(p: vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u2 = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2<f32>(1.0, 0.0));
  let c = hash21(i + vec2<f32>(0.0, 1.0));
  let d = hash21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y);
}

fn fbm2(p_in: vec2<f32>) -> f32 {
  var p = p_in;
  var acc = 0.0;
  var amp = 0.5;
  for (var i = 0; i < 4; i = i + 1) {
    acc += amp * noise2(p);
    p = p * 2.03 + vec2<f32>(17.1, 31.7);
    amp *= 0.5;
  }
  return acc;
}

fn crystalCausticWeb(p: vec2<f32>, phase: f32) -> f32 {
  let a = p * 3.2 + vec2<f32>(sin(p.y * 2.4 + phase), cos(p.x * 2.1 - phase)) * 0.55;
  let b = p * 5.4 - vec2<f32>(cos(p.y * 3.1 - phase * 0.8), sin(p.x * 2.9 + phase * 0.7)) * 0.42;
  let w1 = abs(sin(a.x) * cos(a.y));
  let w2 = abs(sin(b.x + b.y) * cos(b.x - b.y));
  return pow(1.0 - min(w1, 1.0), 4.0) * 0.55 + pow(1.0 - min(w2, 1.0), 5.0) * 0.45;
}

fn sdStar4(p_in: vec2<f32>, rx: f32, ry: f32) -> f32 {
  let p = abs(p_in) / vec2<f32>(rx, ry);
  let k = 0.64;
  let d = pow(pow(max(p.x, 1e-4), k) + pow(max(p.y, 1e-4), k), 1.0 / k) - 1.0;
  return d * min(rx, ry) * 0.62;
}

fn sdStarPrism(p: vec3<f32>, rx: f32, ry: f32, halfDepth: f32, bevel: f32) -> f32 {
  let d2 = sdStar4(p.xy, rx, ry);
  let w = vec2<f32>(d2, abs(p.z) - halfDepth);
  return min(max(w.x, w.y), 0.0) + length(max(w, vec2<f32>(0.0))) - bevel;
}

fn sdBox(p: vec3<f32>, b: vec3<f32>) -> f32 {
  let q = abs(p) - b;
  return length(max(q, vec3<f32>(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
}

fn getPrismColor(idx: i32) -> vec3<f32> {
  if (idx == 0) { return vec3<f32>(0.22, 0.24, 0.28); }
  if (idx == 1) { return vec3<f32>(0.055, 0.647, 0.914); }
  if (idx == 2) { return vec3<f32>(0.063, 0.725, 0.506); }
  if (idx == 3) { return vec3<f32>(0.961, 0.620, 0.043); }
  return vec3<f32>(0.957, 0.247, 0.369);
}

// Thin-film dichroic interference restricted to Unlighthouse's optical spectrum
fn dichroicSpectrum(t: f32) -> vec3<f32> {
  let c0 = vec3<f32>(0.055, 0.647, 0.914);
  let c1 = vec3<f32>(0.063, 0.725, 0.506);
  let c2 = vec3<f32>(0.961, 0.620, 0.043);
  let c3 = vec3<f32>(0.957, 0.247, 0.369);
  let f = fract(t) * 3.0;
  if (f < 1.0) { return mix(c0, c1, f); }
  if (f < 2.0) { return mix(c1, c2, f - 1.0); }
  return mix(c2, c3, f - 2.0);
}

fn getPrismBoost(idx: i32) -> f32 {
  if (idx == 0) { return u.boostA.x; }
  if (idx == 1) { return u.boostA.y; }
  if (idx == 2) { return u.boostA.z; }
  if (idx == 3) { return u.boostA.w; }
  return u.boostB.x;
}

fn getPrismYaw(idx: i32) -> f32 {
  if (idx == 0) { return u.yawA.x; }
  if (idx == 1) { return u.yawA.y; }
  if (idx == 2) { return u.yawA.z; }
  if (idx == 3) { return u.yawA.w; }
  return u.yawB.x;
}

fn getPrismLift(idx: i32) -> f32 {
  if (idx == 0) { return u.liftA.x; }
  if (idx == 1) { return u.liftA.y; }
  if (idx == 2) { return u.liftA.z; }
  if (idx == 3) { return u.liftA.w; }
  return u.yawB.y;
}

fn getPrismLocalX(idx: i32) -> f32 {
  return (f32(idx) - 2.0) * 0.64;
}

fn toRailSpace(p: vec3<f32>) -> vec3<f32> {
  let q = p - vec3<f32>(0.02, 0.0, -0.52);
  let r = rot2(-0.24) * q.xz;
  return vec3<f32>(r.x, q.y, r.y);
}

// Kinetic star prism SDF driven by live per-prism spring rotation & hover/flip levitation
fn sdSinglePrism(p: vec3<f32>, idx: i32) -> f32 {
  let rp = toRailSpace(p);
  let lx = getPrismLocalX(idx);
  let lift = getPrismLift(idx);
  var q = rp - vec3<f32>(lx, 0.72 + lift, 0.0);
  let yaw = -0.42 + getPrismYaw(idx);
  let r = rot2(-yaw) * q.xz;
  q = vec3<f32>(r.x, q.y, r.y);
  return sdStarPrism(q, 0.56, 0.67, 0.072, 0.022);
}

fn mapGlass(p: vec3<f32>) -> vec2<f32> {
  var bestD = 1e5;
  var bestId = -1.0;
  for (var i = 0; i < 5; i = i + 1) {
    let d = sdSinglePrism(p, i);
    if (d < bestD) {
      bestD = d;
      bestId = f32(i);
    }
  }
  return vec2<f32>(bestD, bestId);
}

fn sdRail(p: vec3<f32>) -> f32 {
  let rp = toRailSpace(p);
  let baseBox = sdBox(rp - vec3<f32>(0.0, 0.062, 0.0), vec3<f32>(1.96, 0.062, 0.245)) - 0.006;
  let slotA = sdBox(rp - vec3<f32>(0.0, 0.115, 0.095), vec3<f32>(1.90, 0.048, 0.048));
  let slotB = sdBox(rp - vec3<f32>(0.0, 0.115, -0.095), vec3<f32>(1.90, 0.048, 0.048));
  return max(baseBox, -min(slotA, slotB));
}

fn calcGlassNormal(p: vec3<f32>, idx: i32) -> vec3<f32> {
  let e = 0.0018;
  let dx = sdSinglePrism(p + vec3<f32>(e, 0.0, 0.0), idx) - sdSinglePrism(p - vec3<f32>(e, 0.0, 0.0), idx);
  let dy = sdSinglePrism(p + vec3<f32>(0.0, e, 0.0), idx) - sdSinglePrism(p - vec3<f32>(0.0, e, 0.0), idx);
  let dz = sdSinglePrism(p + vec3<f32>(0.0, 0.0, e), idx) - sdSinglePrism(p - vec3<f32>(0.0, 0.0, e), idx);
  return normalize(vec3<f32>(dx, dy, dz));
}

fn calcRailNormal(p: vec3<f32>) -> vec3<f32> {
  let e = 0.002;
  let dx = sdRail(p + vec3<f32>(e, 0.0, 0.0)) - sdRail(p - vec3<f32>(e, 0.0, 0.0));
  let dy = sdRail(p + vec3<f32>(0.0, e, 0.0)) - sdRail(p - vec3<f32>(0.0, e, 0.0));
  let dz = sdRail(p + vec3<f32>(0.0, 0.0, e)) - sdRail(p - vec3<f32>(0.0, 0.0, e));
  return normalize(vec3<f32>(dx, dy, dz));
}

fn shadeBackWall(wp: vec3<f32>) -> vec3<f32> {
  let uv = vec2<f32>(wp.x * 0.22, wp.y * 0.28);
  let hC = fbm2(uv * 3.8);
  let hX = fbm2((uv + vec2<f32>(0.015, 0.0)) * 3.8);
  let hY = fbm2((uv + vec2<f32>(0.0, 0.015)) * 3.8);

  let wn = normalize(vec3<f32>((hC - hX) * 2.4, (hC - hY) * 2.4, 1.0));
  let ldir = normalize(u.lightPos.xyz - wp);
  let raking = max(dot(wn, ldir), 0.0);

  let lightBase = mix(vec3<f32>(0.862, 0.842, 0.808), vec3<f32>(0.816, 0.796, 0.762), smoothstep(0.0, 4.8, wp.y));
  let darkBase = mix(vec3<f32>(0.052, 0.060, 0.078), vec3<f32>(0.025, 0.029, 0.039), smoothstep(0.0, 4.8, wp.y));
  var col = mix(lightBase, darkBase, u.darkMode);

  col += (hC - 0.5) * mix(0.044, 0.022, u.darkMode);
  col += (raking - 0.55) * mix(0.035, 0.028, u.darkMode);

  let tilt = clamp(u.lightPos.x * 0.085, -0.52, 0.52);
  let sDir = normalize(vec2<f32>(0.54 + tilt, 0.84));
  let rel = wp.xy - vec2<f32>(u.lightPos.x * 0.50 + 0.35, 2.8);
  let across = dot(rel, vec2<f32>(sDir.y, -sDir.x));
  let along = dot(rel, sDir);

  let primaryShaft = exp(-across * across * 0.145) * smoothstep(-5.2, 2.0, along);
  let softHalo = exp(-across * across * 0.04) * smoothstep(-5.6, 2.8, along);
  let shadowBand = smoothstep(0.6, 3.8, across) * mix(0.052, 0.015, u.darkMode);

  let shaftTint = mix(vec3<f32>(0.095, 0.088, 0.072), vec3<f32>(0.082, 0.094, 0.125), u.darkMode);
  col += shaftTint * (primaryShaft * 0.96 + softHalo * 0.44);
  col -= vec3<f32>(shadowBand);

  // Refracted chromatic prism slashes bounced diagonally across the plaster wall as prisms turn
  let headlineGuard = 1.0 - smoothstep(1.9, 3.4, wp.y) * 0.72;
  for (var i = 1; i < 5; i = i + 1) {
    let lx = getPrismLocalX(i);
    let px = 0.02 + lx * cos(0.24);
    let yaw = getPrismYaw(i);
    let boost = getPrismBoost(i);
    let pCol = getPrismColor(i);

    let dp = wp.xy - vec2<f32>(px + (px - u.lightPos.x) * 0.18, 0.84);
    let d2 = dot(dp * vec2<f32>(0.78, 1.08), dp * vec2<f32>(0.78, 1.08));
    col += pCol * exp(-d2 * 0.46) * (1.0 + boost * 1.05) * mix(0.044, 0.175, u.darkMode);

    let sweepX = px + sin(yaw * 1.45) * 2.65 + (px - u.lightPos.x) * 0.34;
    let sweepY = 1.15 + cos(yaw * 0.9) * 0.48 + (f32(i) - 2.5) * 0.16;
    let sRel = wp.xy - vec2<f32>(sweepX, sweepY);
    let ang = 0.42 + sin(yaw) * 0.32;
    let sd = vec2<f32>(cos(ang), sin(ang));
    let sp = vec2<f32>(-sd.y, sd.x);
    let sAlong = dot(sRel, sd);
    let sAcross = dot(sRel, sp);

    let core = exp(-sq(sAlong) * 0.48) * exp(-sq(sAcross) * 18.0);
    let sR = exp(-sq(sAlong) * 0.48) * exp(-sq(sAcross - 0.10) * 14.0);
    let sB = exp(-sq(sAlong) * 0.48) * exp(-sq(sAcross + 0.10) * 14.0);
    let disp = mix(pCol, vec3<f32>(sR, core, sB), 0.38);
    col += disp * (core * 0.85 + (sR + sB) * 0.25) * (0.35 + boost * 1.15) * headlineGuard * mix(0.068, 0.26, u.darkMode);
  }

  let vignette = smoothstep(3.2, 7.8, abs(wp.x));
  col -= vignette * mix(vec3<f32>(0.055, 0.05, 0.044), vec3<f32>(0.02, 0.022, 0.028), u.darkMode);

  let horizonAo = 1.0 - smoothstep(0.0, 0.52, max(wp.y, 0.0));
  col *= 1.0 - horizonAo * mix(0.095, 0.25, u.darkMode);
  return col;
}

fn shadeStoneBench(wp: vec3<f32>, isFrontFace: bool) -> vec3<f32> {
  let strataCoord = select(vec2<f32>(wp.x * 0.45, wp.z * 2.2), vec2<f32>(wp.x * 0.45, wp.y * 5.0), isFrontFace);
  let wave = sin(strataCoord.x * 2.1 + fbm2(strataCoord * 1.4) * 3.2) * 0.35;
  let veins = fbm2(vec2<f32>(strataCoord.x * 0.8, strataCoord.y * 2.4 + wave));
  let pores = smoothstep(0.69, 0.78, fbm2(vec2<f32>(strataCoord.x * 5.2, strataCoord.y * 16.0)));

  let lightStone = mix(vec3<f32>(0.77, 0.73, 0.65), vec3<f32>(0.87, 0.84, 0.78), veins) - pores * vec3<f32>(0.15, 0.14, 0.12);
  let darkStone = mix(vec3<f32>(0.055, 0.064, 0.082), vec3<f32>(0.095, 0.11, 0.14), veins) - pores * vec3<f32>(0.028, 0.030, 0.036);
  var col = mix(lightStone, darkStone, u.darkMode);

  let ldir = normalize(u.lightPos.xyz - wp);
  let nBase = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(0.0, 0.0, 1.0), isFrontFace);
  let diff = max(dot(nBase, ldir), 0.0);
  col *= mix(0.76, 1.12, diff);

  if (isFrontFace) {
    let topChamfer = smoothstep(-0.06, -0.002, wp.y);
    col += mix(vec3<f32>(0.12, 0.11, 0.095), vec3<f32>(0.08, 0.09, 0.11), u.darkMode) * topChamfer;
    col *= mix(0.78, 0.96, smoothstep(-1.1, 0.0, wp.y));
    return col;
  }

  let rp = toRailSpace(wp);
  let railDist = length(max(abs(rp.xz) - vec2<f32>(1.92, 0.24), vec2<f32>(0.0)));
  let railAo = exp(-railDist * railDist * 16.0) * 0.58;
  col *= (1.0 - railAo * mix(0.85, 0.92, u.darkMode));

  var causticTintSum = vec3<f32>(0.0);
  var causticWeightSum = 0.0;
  var causticGlowSum = vec3<f32>(0.0);

  for (var i = 0; i < 5; i = i + 1) {
    let lx = getPrismLocalX(i);
    let c24 = cos(0.24);
    let s24 = sin(0.24);
    let lift = getPrismLift(i);
    let yaw = getPrismYaw(i);
    let prismPos = vec3<f32>(0.02 + lx * c24, 0.72 + lift, -0.52 - lx * s24);

    let hDelta = max(u.lightPos.y - prismPos.y * 0.76, 0.58);
    let projT = u.lightPos.y / hDelta;
    let projected = u.lightPos.xz + (prismPos.xz - u.lightPos.xz) * projT;

    let delta = projected - prismPos.xz;
    let rawDist = length(delta);
    let baseDir = delta / max(rawDist, 0.001);
    let steer = clamp(sin(yaw) * 0.34, -0.42, 0.42);
    let dir = vec2<f32>(baseDir.x * cos(steer) - baseDir.y * sin(steer), baseDir.x * sin(steer) + baseDir.y * cos(steer));
    let perp = vec2<f32>(-dir.y, dir.x);

    let castDist = clamp(rawDist * 1.22 + lift * 1.4, 0.72, 3.15);
    let lobeCenter = prismPos.xz + dir * (castDist * 0.64);
    let rel = wp.xz - lobeCenter;
    let along = dot(rel, dir);
    let across = dot(rel, perp);

    let lenScale = 0.60 + castDist * 0.56;
    let widScale = 0.24 + max(along + lenScale * 0.55, 0.0) * 0.25;
    let lu = along / lenScale;
    let lv = across / widScale;

    let r2 = lu * lu * 1.05 + lv * lv * 1.45;
    let broad = exp(-r2 * 1.42);
    let footRel = wp.xz - (prismPos.xz + dir * 0.48);
    let foot = exp(-dot(footRel, footRel) * 2.45);
    let slotRel = wp.xz - prismPos.xz;
    let slotGlow = exp(-dot(slotRel, slotRel) * 9.5) * lift * 4.5;

    let cuspOff = 0.22 + 0.14 * sin(lu * 2.3 + f32(i) * 0.95 + yaw * 0.8);
    let cusp = exp(-sq((abs(lv) - cuspOff) * 4.8)) * exp(-sq(lu) * 1.65);
    let spine = exp(-sq(lv * 5.4)) * exp(-sq((lu - 0.08) * 1.42));
    let cellular = crystalCausticWeb(vec2<f32>(lu * 1.2, lv * 1.4), u.time * 0.9 + yaw * 1.6 + f32(i)) * exp(-r2 * 1.6);

    let lensR = length(vec2<f32>(lu * 0.85 + 0.55, lv * 0.95));
    let fresnelRipples = pow(0.5 + 0.5 * cos(lensR * 16.0 - u.time * 1.45), 3.0) * exp(-r2 * 1.75);

    let boost = getPrismBoost(i);
    if (i == 0) {
      let shadow = exp(-r2 * 1.6) * 0.34 * (1.0 - lift * 1.2);
      col *= (1.0 - shadow * mix(0.85, 0.6, u.darkMode));
      causticGlowSum += vec3<f32>(0.45, 0.52, 0.68) * (cusp * 0.24 + cellular * 0.25 + fresnelRipples * 0.12) * (0.30 + boost * 0.42);
    } else {
      let pCol = getPrismColor(i);
      let energy = 0.98 + boost * 0.96;
      let pool = (broad * 0.68 + foot * 0.64 + slotGlow * 0.5) * energy;
      causticTintSum += pCol * pool;
      causticWeightSum += pool;

      let hotCol = mix(pCol, vec3<f32>(1.0, 0.985, 0.95), mix(0.50, 0.32, u.darkMode));
      causticGlowSum += (pCol * (broad * 0.38 + foot * 0.44 + fresnelRipples * 0.32 + slotGlow * 0.7) + hotCol * (cusp * 0.56 + spine * 0.46 + cellular * 0.52)) * energy;
    }
  }

  // Expanding Fresnel Lighthouse scan ring wavefront across the stone bench
  if (u.ring.w > 0.001) {
    let dRing = length(wp.xz - u.ring.xy);
    let mainBand = exp(-sq((dRing - u.ring.z) * 6.5));
    let innerEcho = exp(-sq((dRing - (u.ring.z - 0.34)) * 9.0)) * 0.42;
    let ringCol = getPrismColor(i32(u.yawB.z + 0.5));
    let ringHot = mix(ringCol, vec3<f32>(1.0, 0.98, 0.94), 0.35);
    causticTintSum += ringCol * mainBand * 0.55 * u.ring.w;
    causticWeightSum += mainBand * 0.38 * u.ring.w;
    causticGlowSum += (ringHot * mainBand * 0.75 + ringCol * innerEcho * 0.45) * u.ring.w;
  }

  let edgeFade = smoothstep(2.82, 2.25, wp.z) * smoothstep(-2.4, -1.5, wp.z) * smoothstep(6.8, 4.5, abs(wp.x));
  if (causticWeightSum > 0.0001) {
    let avgTint = causticTintSum / causticWeightSum;
    let tintAlpha = clamp(causticWeightSum * 0.48, 0.0, 0.60) * edgeFade * mix(1.0, 0.22, u.darkMode);
    col = mix(col, avgTint, tintAlpha);
  }
  col += causticGlowSum * edgeFade * mix(0.46, 1.15, u.darkMode);

  let cursorSpotDist = length(wp.xz - vec2<f32>(u.lightPos.x * 0.55, 0.6));
  let cursorSheen = exp(-cursorSpotDist * cursorSpotDist * 0.24) * (1.0 - pores * 0.6);
  col += mix(vec3<f32>(0.045, 0.042, 0.036), vec3<f32>(0.034, 0.040, 0.056), u.darkMode) * cursorSheen;

  return col;
}

fn traceBackground(ro: vec3<f32>, rd: vec3<f32>) -> vec3<f32> {
  var tRail = 0.0;
  var hitRail = false;
  for (var s = 0; s < 36; s = s + 1) {
    let p = ro + rd * tRail;
    let d = sdRail(p);
    if (d < 0.002) {
      hitRail = true;
      break;
    }
    tRail += d;
    if (tRail > 22.0) { break; }
  }

  var tBench = 1e5;
  var benchFront = false;
  if (rd.y < -0.0001) {
    let ty = -ro.y / rd.y;
    if (ty > 0.0) {
      let hp = ro + rd * ty;
      if (hp.z > -2.75 && hp.z < 2.95) {
        tBench = ty;
      }
    }
  }
  if (abs(rd.z) > 0.0001) {
    let tz = (2.95 - ro.z) / rd.z;
    if (tz > 0.0 && tz < tBench) {
      let hp = ro + rd * tz;
      if (hp.y <= 0.0 && hp.y >= -1.45) {
        tBench = tz;
        benchFront = true;
      }
    }
  }

  let tWall = (-2.75 - ro.z) / min(rd.z, -0.0001);

  if (hitRail && tRail < tBench && tRail < tWall) {
    let hp = ro + rd * tRail;
    let rn = calcRailNormal(hp);
    let ldir = normalize(u.lightPos.xyz - hp);
    let hvec = normalize(ldir - rd);
    let spec = pow(max(dot(rn, hvec), 0.0), 42.0) * 0.45;
    let diff = max(dot(rn, ldir), 0.0);

    let rp = toRailSpace(hp);
    var railCol = vec3<f32>(0.055, 0.06, 0.072) * (0.45 + diff * 0.7) + vec3<f32>(spec);
    if (rn.z > 0.5 && hp.y > 0.015 && hp.y < 0.095) {
      let tick = smoothstep(0.92, 0.99, abs(sin(rp.x * 46.0)));
      railCol += vec3<f32>(0.22, 0.21, 0.19) * tick * smoothstep(0.06, 0.02, hp.y) * 0.42;
      for (var i = 0; i < 5; i = i + 1) {
        let dotD = length(vec2<f32>(rp.x - getPrismLocalX(i), hp.y - 0.072));
        let dotMask = smoothstep(0.024, 0.012, dotD);
        railCol = mix(railCol, getPrismColor(i) * (1.1 + getPrismBoost(i) * 0.4), dotMask * 0.88);
      }
    }
    return railCol;
  }

  if (tBench < tWall && tBench < 1e4) {
    return shadeStoneBench(ro + rd * tBench, benchFront);
  }

  if (tWall > 0.0) {
    let wp = ro + rd * tWall;
    if (wp.y < 0.0) {
      return mix(vec3<f32>(0.68, 0.64, 0.57), vec3<f32>(0.025, 0.028, 0.036), u.darkMode);
    }
    return shadeBackWall(wp);
  }

  return mix(vec3<f32>(0.84, 0.82, 0.78), vec3<f32>(0.03, 0.035, 0.045), u.darkMode);
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let aspect = u.resolution.x / max(u.resolution.y, 1.0);
  let ndc = vec2<f32>((in.uv.x * 2.0 - 1.0) * aspect, (in.uv.y * 2.0 - 1.0));

  let ro = u.camPos.xyz;
  let target = u.camTarget.xyz;
  let fwd = normalize(target - ro);
  let right = normalize(cross(fwd, vec3<f32>(0.0, 1.0, 0.0)));
  let up = cross(right, fwd);

  let focal = 1.0 / tan(radians(11.25));
  let rd = normalize(fwd * focal + right * ndc.x + up * ndc.y);

  var curRo = ro;
  var curRd = rd;
  var transmittance = vec3<f32>(1.0);
  var accumLight = vec3<f32>(0.0);

  for (var hop = 0; hop < 3; hop = hop + 1) {
    var t = 0.0;
    var hitId = -1;
    for (var step = 0; step < 48; step = step + 1) {
      let p = curRo + curRd * t;
      let m = mapGlass(p);
      if (m.x < 0.0018) {
        hitId = i32(m.y + 0.5);
        break;
      }
      t += m.x;
      if (t > 20.0) { break; }
    }

    if (hitId < 0) {
      break;
    }

    let hitP = curRo + curRd * t;
    let rawN = calcGlassNormal(hitP, hitId);
    // Subtle hand-cast molten glass striae normal perturbation
    let striae = fbm2(hitP.xy * 2.4 + vec2<f32>(0.4, -0.2));
    let striaeX = fbm2(hitP.xy * 2.4 + vec2<f32>(0.43, -0.2));
    let striaeY = fbm2(hitP.xy * 2.4 + vec2<f32>(0.4, -0.17));
    let N = normalize(rawN + vec3<f32>((striae - striaeX) * 1.6, (striae - striaeY) * 1.6, 0.0));
    let V = -curRd;
    let ndv = clamp(dot(N, V), 0.0, 1.0);
    let fresnel = 0.05 + 0.95 * pow(1.0 - ndv, 3.3);

    // Dichroic thin-film interference shift inside the Unlighthouse spectrum
    let baseCol = getPrismColor(hitId);
    let filmPhase = (1.0 - ndv) * 1.15 + striae * 0.42 + dot(hitP.xy, vec2<f32>(0.22, -0.18)) + u.lightPos.x * 0.04;
    let filmCol = dichroicSpectrum(filmPhase);
    let shiftAmt = mix(0.24, 0.76, pow(1.0 - ndv, 1.35)) * select(0.84, 0.62, hitId == 0);
    let pCol = mix(baseCol, filmCol, shiftAmt * 0.82);
    let boost = getPrismBoost(hitId);
    let ldir = normalize(u.lightPos.xyz - hitP);
    let H = normalize(ldir + V);
    let R = reflect(-V, N);

    let keySpec = pow(max(dot(N, H), 0.0), 120.0) * (1.75 + boost * 0.9);
    let stripTop = pow(max(dot(R, normalize(vec3<f32>(0.25 + u.lightPos.x * 0.08, 0.88, 0.35))), 0.0), 26.0);
    let stripSide = pow(max(dot(R, normalize(vec3<f32>(-0.82, 0.42, 0.38))), 0.0), 34.0);

    let disp = vec3<f32>(
      pow(1.0 - ndv, 3.6) * 0.28,
      pow(1.0 - ndv, 4.4) * 0.16,
      pow(1.0 - ndv, 3.0) * 0.36
    ) * select(1.0 + boost * 0.5, 0.35, hitId == 0);

    let specCol = mix(vec3<f32>(1.0, 0.99, 0.96), mix(pCol, vec3<f32>(1.0), 0.72), 0.25);
    let reflEnergy = specCol * (keySpec + stripTop * (0.48 + fresnel) + stripSide * (0.30 + fresnel * 0.72))
      + disp
      + mix(pCol, vec3<f32>(1.0), 0.52) * fresnel * boost * mix(0.62, 1.25, u.darkMode);

    accumLight += transmittance * reflEnergy;

    let refrIn = refract(curRd, N, 1.0 / 1.54);
    var insideT = 0.02;
    for (var inner = 0; inner < 18; inner = inner + 1) {
      let ip = hitP + refrIn * insideT;
      let dIn = sdSinglePrism(ip, hitId);
      if (dIn > 0.002) { break; }
      insideT += max(abs(dIn), 0.025);
      if (insideT > 1.2) { break; }
    }

    let absorbBase = select(vec3<f32>(1.0) - pCol * 0.88, vec3<f32>(0.92, 0.91, 0.90), hitId == 0);
    let density = select(4.8, 7.2, hitId == 0);
    let beer = exp(-absorbBase * (insideT * density + 0.18));
    transmittance *= beer * (1.0 - fresnel * 0.35);

    let backLit = pow(max(dot(-V, ldir), 0.0), 2.1) * select(1.0, 0.22, hitId == 0);
    accumLight += transmittance * pCol * (0.16 + backLit * 0.36 + boost * 0.42) * mix(0.68, 1.20, u.darkMode);

    let exitP = hitP + refrIn * insideT;
    let exitN = -calcGlassNormal(exitP, hitId);
    var refrOut = refract(refrIn, exitN, 1.54);
    if (length(refrOut) < 0.01) {
      refrOut = refrIn;
    }
    curRo = exitP + refrOut * 0.02;
    curRd = normalize(refrOut);
  }

  let bgCol = traceBackground(curRo, curRd);
  var col = accumLight + transmittance * bgCol;

  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  col = clamp((col * (a * col + b)) / (col * (c * col + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
  col = pow(col, vec3<f32>(1.0 / 2.2));

  return vec4<f32>(col, 1.0);
}
`

export async function createWebGPUOpticalStage(
  canvas: HTMLCanvasElement,
  onDeviceLost?: () => void,
  { acceptAdapter }: { acceptAdapter?: (adapter: GPUAdapter) => boolean } = {},
): Promise<WebGPUOpticalController | null> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator))
    return null

  const gpuApi = navigator.gpu
  if (!gpuApi)
    return null

  const adapter = await gpuApi.requestAdapter({ powerPreference: 'high-performance' }).catch(() => {
    // WebGPU adapter unavailable on this browser/GPU; caller falls through to Tier 2 WebGL2.
    return null
  })
  if (!adapter)
    return null

  if (acceptAdapter && !acceptAdapter(adapter))
    return null

  const rawDevice = await adapter.requestDevice().catch(() => {
    // WebGPU device acquisition declined or unsupported; caller falls through to Tier 2 WebGL2.
    return null
  })
  if (!rawDevice)
    return null

  const ctx = canvas.getContext('webgpu')
  if (!ctx) {
    rawDevice.destroy()
    return null
  }

  const device = new Device(rawDevice, adapter.info)
  const format = gpuApi.getPreferredCanvasFormat()
  ctx.configure({
    device: device.gpu,
    format,
    alphaMode: 'opaque',
  })

  let disposed = false

  if (onDeviceLost) {
    void rawDevice.lost.then((info) => {
      if (disposed || info.reason === 'destroyed')
        return
      onDeviceLost()
    })
  }

  // 40 floats = 160 bytes (exact 16-byte aligned WGSL Uniforms struct: 10 vec4 slots)
  const uniformData = new Float32Array(40)
  let shader: ReturnType<Device['createShader']> | null = null
  let uniformBuffer: ReturnType<Device['createBuffer']> | null = null
  let pipeline: GPURenderPipeline
  let bindGroup: GPUBindGroup

  device.pushErrorScope('validation')
  try {
    shader = device.createShader(HERO_OPTICAL_WGSL)
    uniformBuffer = device.createBuffer({
      size: uniformData.byteLength,
      usage: ['uniform', 'copy_dst'],
      label: 'hero-optical-uniforms',
    })

    pipeline = device.gpu.createRenderPipeline({
      layout: 'auto',
      vertex: {
        module: shader.gpu,
        entryPoint: 'vs_main',
      },
      fragment: {
        module: shader.gpu,
        entryPoint: 'fs_main',
        targets: [
          { format },
        ],
      },
      primitive: {
        topology: 'triangle-list',
      },
    })

    bindGroup = device.gpu.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: { buffer: uniformBuffer.gpu },
        },
      ],
    })
  }
  catch {
    // WebGPU shader/pipeline creation threw; tear down partial resources and fall through to Tier 2 WebGL2.
    await device.popErrorScope().catch(() => {
      // Ignore secondary scope pop error while cleaning up a failed WebGPU init.
      return null
    })
    disposed = true
    uniformBuffer?.dispose()
    shader?.dispose()
    device.dispose()
    return null
  }

  const initErr = await device.popErrorScope().catch(() => {
    // Scope pop rejected on a broken/lost WebGPU device; treat as init failure so caller falls back.
    return new Error('WebGPU validation scope failed')
  })
  if (initErr) {
    disposed = true
    uniformBuffer.dispose()
    shader.dispose()
    device.dispose()
    return null
  }

  let pixelWidth = Math.max(1, canvas.width)
  let pixelHeight = Math.max(1, canvas.height)

  return {
    resize(width: number, height: number, dpr: number) {
      if (disposed)
        return
      const scale = Math.min(dpr, 1.5)
      pixelWidth = Math.max(1, Math.round(width * scale))
      pixelHeight = Math.max(1, Math.round(height * scale))
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    },
    render(time: number, state: OpticalSimSnapshot) {
      if (disposed)
        return
      // Slot 0: resolution, time, darkMode
      uniformData[0] = pixelWidth
      uniformData[1] = pixelHeight
      uniformData[2] = time
      uniformData[3] = state.dark
      // Slot 1: lightPos
      uniformData[4] = state.lightX
      uniformData[5] = state.lightY
      uniformData[6] = state.lightZ
      uniformData[7] = 0
      // Slot 2: camPos
      uniformData[8] = state.camX
      uniformData[9] = state.camY
      uniformData[10] = state.camZ
      uniformData[11] = 0
      // Slot 3: camTarget
      uniformData[12] = state.camX * 0.14
      uniformData[13] = state.lookY
      uniformData[14] = 0.0
      uniformData[15] = 0
      // Slot 4: boostA (0..3)
      uniformData[16] = state.prismBoosts[0]
      uniformData[17] = state.prismBoosts[1]
      uniformData[18] = state.prismBoosts[2]
      uniformData[19] = state.prismBoosts[3]
      // Slot 5: boostB (boost4, hoveredIdx, hoverStrength, 0)
      uniformData[20] = state.prismBoosts[4]
      uniformData[21] = state.hoveredIndex
      uniformData[22] = state.hoverStrength
      uniformData[23] = 0
      // Slot 6: yawA (0..3)
      uniformData[24] = state.prismYaws[0]
      uniformData[25] = state.prismYaws[1]
      uniformData[26] = state.prismYaws[2]
      uniformData[27] = state.prismYaws[3]
      // Slot 7: yawB (yaw4, lift4, ringColorIdx, 0)
      uniformData[28] = state.prismYaws[4]
      uniformData[29] = state.prismLifts[4]
      uniformData[30] = state.ringColorIdx
      uniformData[31] = 0
      // Slot 8: liftA (0..3)
      uniformData[32] = state.prismLifts[0]
      uniformData[33] = state.prismLifts[1]
      uniformData[34] = state.prismLifts[2]
      uniformData[35] = state.prismLifts[3]
      // Slot 9: ring (originX, originZ, radius, strength)
      uniformData[36] = state.ringOriginX
      uniformData[37] = state.ringOriginZ
      uniformData[38] = state.ringRadius
      uniformData[39] = state.ringStrength

      uniformBuffer.write(uniformData)

      const encoder = device.gpu.createCommandEncoder()
      const textureView = ctx.getCurrentTexture().createView()
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: textureView,
            clearValue: { r: 0.03, g: 0.03, b: 0.04, a: 1 },
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.draw(3, 1, 0, 0)
      pass.end()
      device.gpu.queue.submit([
        encoder.finish(),
      ])
    },
    dispose() {
      if (disposed)
        return
      disposed = true
      uniformBuffer.dispose()
      shader.dispose()
      device.dispose()
    },
  }
}
