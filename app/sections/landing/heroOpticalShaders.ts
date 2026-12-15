/**
 * Custom GLSL shaders for the programmatic Unlighthouse kinetic optical hero stage:
 * 1. Optical Crystal Prism Shader (Snell refraction, RGB prismatic dispersion, kinetic bevel flares)
 * 2. Shadow & AO Shader (grounding rail + prism cast shadows reacting to lift & twist)
 * 3. Fresnel Cellular Caustics Shader (shimmering crystal caustic filaments + expanding Fresnel scan ring)
 */

export const PRISM_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec3 vLocalNormal;

void main() {
  vLocalPos = position;
  vLocalNormal = normalize(normal);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const PRISM_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uDeepColor;
uniform vec3 uLightPos;
uniform sampler2D uGlassMap;
uniform float uHasGlassMap;
uniform float uDarkMode;
uniform float uBoost;
uniform float uIsObsidian;
uniform float uShell; // 0.0 = inner BackSide shell, 1.0 = outer FrontSide shell

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec3 vLocalNormal;

float softboxSpec(vec3 R, vec3 boxDir, float sharpness) {
  float d = max(dot(R, normalize(boxDir)), 0.0);
  return pow(d, sharpness);
}

// Thin-film dichroic interference restricted to Unlighthouse's optical spectrum (cyan, emerald, amber, coral)
vec3 dichroicSpectrum(float t) {
  vec3 c0 = vec3(0.055, 0.647, 0.914); // Cyan
  vec3 c1 = vec3(0.063, 0.725, 0.506); // Emerald
  vec3 c2 = vec3(0.961, 0.620, 0.043); // Amber
  vec3 c3 = vec3(0.957, 0.247, 0.369); // Coral
  float f = fract(t) * 3.0;
  if (f < 1.0) return mix(c0, c1, f);
  if (f < 2.0) return mix(c1, c2, f - 1.0);
  return mix(c2, c3, f - 2.0);
}

vec3 sampleRefractedPage(vec3 origin, vec3 dir, float darkMode) {
  float tWall = (-2.75 - origin.z) / min(dir.z, -0.05);
  float hitY = origin.y + dir.y * clamp(tWall, 0.2, 8.0);
  float hitX = origin.x + dir.x * clamp(tWall, 0.2, 8.0);

  float above = smoothstep(-0.4, 0.4, hitY);
  float sheen = 0.5 + 0.5 * sin(hitX * 5.0 + hitY * 14.0);
  vec3 envLight = mix(vec3(0.84, 0.86, 0.87), vec3(0.95), above) - sheen * 0.03;
  vec3 envDark = mix(vec3(0.07, 0.08, 0.10), vec3(0.14, 0.17, 0.22), above) + sheen * 0.02;
  return mix(envLight, envDark, darkMode);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) {
    N = -N;
  }
  vec3 V = normalize(cameraPosition - vWorldPos);

  float faceFlatness = abs(vLocalNormal.z);
  float isRim = 1.0 - smoothstep(0.32, 0.88, faceFlatness);
  float isBevel = smoothstep(0.18, 0.55, faceFlatness) * (1.0 - smoothstep(0.55, 0.94, faceFlatness));
  float frostedFoot = (1.0 - smoothstep(-0.78, -0.58, vLocalPos.y)) * (1.0 - isRim * 0.5);

  // Sample Nano Banana molten optical crystal striae relief map (/brand/textures/glass-striae.webp)
  float hC = 0.5;
  vec3 perturbedN = N;
  if (uHasGlassMap > 0.5) {
    vec2 gUv = vLocalPos.xy * 0.62 + 0.5;
    float eps = 0.006;
    hC = texture2D(uGlassMap, gUv).r;
    float hX = texture2D(uGlassMap, gUv + vec2(eps, 0.0)).r;
    float hY = texture2D(uGlassMap, gUv + vec2(0.0, eps)).r;
    vec2 striaeGrad = vec2(hC - hX, hC - hY) * 18.0;
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N + vec3(0.0001, 0.0, 0.0)));
    vec3 B = normalize(cross(N, T));
    perturbedN = normalize(N + (T * striaeGrad.x + B * striaeGrad.y) * 0.55 * (1.0 - isRim * 0.5));
  }

  float ndv = clamp(dot(perturbedN, V), 0.0, 1.0);
  float fresnel = 0.045 + 0.955 * pow(1.0 - ndv, 3.3);

  vec3 L = normalize(uLightPos - vWorldPos);
  vec3 H = normalize(L + V);
  vec3 R = reflect(-V, perturbedN);

  // High-contrast cut-crystal specular flashes (blaze vividly as prisms turn & spin)
  float keySpec = pow(max(dot(perturbedN, H), 0.0), 128.0) * (1.70 + uBoost * 0.92);
  float keyBroad = pow(max(dot(perturbedN, H), 0.0), 16.0) * 0.34;

  float stripTop = softboxSpec(R, vec3(0.25 + uLightPos.x * 0.09, 0.88, 0.35), 28.0);
  float stripLeft = softboxSpec(R, vec3(-0.82, 0.42, 0.38), 36.0);
  float stripRight = softboxSpec(R, vec3(0.84, 0.38, 0.34), 32.0);
  float warmBounce = softboxSpec(R, vec3(0.0, -0.78, 0.45), 6.0);

  // Multi-wavelength Snell refraction (R: 1.49, G: 1.54, B: 1.60)
  vec3 refrR = refract(-V, perturbedN, 1.0 / 1.49);
  vec3 refrG = refract(-V, perturbedN, 1.0 / 1.54);
  vec3 refrB = refract(-V, perturbedN, 1.0 / 1.60);
  vec3 refrEnv = vec3(
    sampleRefractedPage(vWorldPos, refrR, uDarkMode).r,
    sampleRefractedPage(vWorldPos, refrG, uDarkMode).g,
    sampleRefractedPage(vWorldPos, refrB, uDarkMode).b
  );

  // Angle-shifting dichroic thin-film interference inside Unlighthouse's optical spectrum
  float filmPhase = (1.0 - ndv) * 1.15 + hC * 0.42 + dot(vLocalPos.xy, vec2(0.22, -0.18)) + uLightPos.x * 0.04;
  vec3 filmCol = dichroicSpectrum(filmPhase);
  float shiftAmt = mix(0.24, 0.76, pow(1.0 - ndv, 1.35)) * (uIsObsidian > 0.5 ? 0.62 : 0.84);
  vec3 activeColor = mix(uColor, filmCol, shiftAmt * 0.82);
  vec3 activeDeep = mix(uDeepColor, filmCol * 0.55, shiftAmt * 0.60);

  float opticalDepth = mix(0.26, 1.0, max(isRim, 1.0 - ndv));
  vec3 glassTint = mix(activeColor, activeDeep, clamp(opticalDepth * 0.84 + isRim * 0.34, 0.0, 1.0));

  float backLight = pow(max(dot(-V, L), 0.0), 2.0);
  float internalTrans = (0.36 + backLight * 0.72 + uBoost * 0.80) * (1.0 - uIsObsidian * 0.68);

  if (uShell < 0.5) {
    vec3 innerCol = glassTint * mix(0.56, 0.96, internalTrans);
    float tirEdge = (isBevel * 0.96 + isRim * 0.65) * (0.48 + stripTop * 0.80 + keySpec * 0.92 + uBoost * 0.75);
    vec3 tirTint = mix(activeColor, vec3(1.0, 0.985, 0.95), uIsObsidian > 0.5 ? 0.60 : 0.50);
    innerCol += tirTint * tirEdge * mix(0.68, 1.12, uDarkMode);

    float darkRim = smoothstep(0.45, 0.95, isRim) * (1.0 - keySpec) * mix(0.38, 0.14, uDarkMode);
    innerCol *= (1.0 - darkRim);

    float innerAlpha = mix(0.16, 0.78, isRim * 0.88 + isBevel * 0.58);
    innerAlpha = mix(innerAlpha, min(innerAlpha + 0.24, 0.90), uIsObsidian);
    gl_FragColor = vec4(innerCol, innerAlpha);
    return;
  }

  vec3 baseBody = mix(refrEnv * mix(activeColor, vec3(1.0), 0.20), glassTint, mix(0.50, 0.82, uDarkMode));
  baseBody += activeColor * (internalTrans * mix(0.26, 0.52, uDarkMode) + warmBounce * (1.0 - uIsObsidian * 0.8) * 0.18);
  baseBody += mix(activeColor, vec3(0.96, 0.94, 0.90), 0.38) * frostedFoot * mix(0.18, 0.32, uDarkMode) * (1.0 + uBoost * 0.5);

  // Diagonal studio reflection streak gliding across molten striae as prism turns
  float faceSheen = smoothstep(-0.3, 0.8, vLocalPos.y * 0.7 + vLocalPos.x * 0.35 + uLightPos.x * 0.08) * (1.0 - isRim);
  float glassDiag = vLocalPos.x * 1.15 - vLocalPos.y * 0.55 - uLightPos.x * 0.14 + dot(perturbedN.xz, vec2(0.45, 0.2));
  float windowStripeA = smoothstep(0.18, 0.015, abs(glassDiag - 0.16)) * (1.0 - isRim) * 0.42;
  float windowStripeB = smoothstep(0.09, 0.01, abs(glassDiag + 0.26)) * (1.0 - isRim) * 0.20;
  float crystalGloss = (windowStripeA + windowStripeB) * (0.68 + uBoost * 0.72);

  baseBody += mix(activeColor, vec3(1.0), 0.60) * faceSheen * mix(0.12, 0.18, uDarkMode) * (1.0 - uIsObsidian * 0.48);

  vec3 specColor = mix(vec3(1.0, 0.99, 0.96), mix(activeColor, vec3(1.0), 0.76), 0.24);
  float specTotal = keySpec * (1.25 + isBevel * 1.65)
    + keyBroad * (0.55 + isBevel * 0.96)
    + stripTop * (0.52 + isBevel * 1.25 + fresnel * 0.82)
    + stripLeft * (0.36 + isRim * 0.92 + fresnel * 0.72)
    + stripRight * (0.32 + isRim * 0.80 + fresnel * 0.62)
    + crystalGloss * (uIsObsidian > 0.5 ? 0.96 : 0.82);

  // Vivid prismatic RGB edge dispersion along curved dichroic star facets
  vec3 dispFringe = vec3(
    pow(1.0 - ndv, 3.5) * 0.30,
    pow(1.0 - ndv, 4.3) * 0.16,
    pow(1.0 - ndv, 2.9) * 0.38
  ) * (isBevel + isRim) * (1.0 - uIsObsidian * 0.48) * (1.0 + uBoost * 0.70);

  vec3 focusRim = mix(activeColor, vec3(1.0, 0.985, 0.94), 0.56)
    * (isBevel * 0.92 + fresnel * 0.74)
    * uBoost
    * mix(0.68, 1.22, uDarkMode);

  vec3 finalCol = baseBody + specColor * specTotal + dispFringe + focusRim;

  // On a white page the added light would bleach the glass, so light mode keeps the pigment.
  vec3 pigment = mix(activeColor, uDeepColor, 0.18 + isRim * 0.45) * (0.82 + faceSheen * 0.22 + uBoost * 0.16);
  finalCol = mix(finalCol, pigment + specColor * specTotal * 0.34, 0.78 * (1.0 - uDarkMode));

  float faceAlpha = uIsObsidian > 0.5
    ? mix(0.68, 0.62, uDarkMode)
    : mix(0.80, 0.42, uDarkMode);

  float edgeAlpha = mix(faceAlpha, 0.95, clamp(isRim * 0.86 + isBevel * 0.48 + fresnel * 0.60 + frostedFoot * 0.18, 0.0, 1.0));
  float finalAlpha = clamp(edgeAlpha + specTotal * 0.42, 0.0, 0.98);

  gl_FragColor = vec4(finalCol, finalAlpha);
}
`

export const BENCH_OVERLAY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const SHADOW_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uLightPos;
uniform vec3 uPrismPos[5];
uniform float uPrismLift[5];
uniform vec3 uRailCenter;
uniform vec2 uRailDir;
uniform float uRailHalfLen;
uniform float uDarkMode;

varying vec3 vWorldPos;

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 xz = vWorldPos.xz;
  vec2 railA = uRailCenter.xz - uRailDir * uRailHalfLen;
  vec2 railB = uRailCenter.xz + uRailDir * uRailHalfLen;

  float dRail = sdSegment(xz, railA, railB);
  float railGap = max(dRail - 0.13, 0.0);
  float railContactAo = exp(-railGap * railGap * 19.0) * 0.60;

  vec2 lightToRail = uRailCenter.xz - uLightPos.xz;
  float railHeight = 0.14;
  vec2 railShadowShift = lightToRail * (railHeight / max(uLightPos.y - railHeight, 1.1)) * 1.25;
  float dRailShadow = sdSegment(xz - railShadowShift, railA, railB);
  float railShadowGap = max(dRailShadow - 0.12, 0.0);
  float railCast = exp(-railShadowGap * railShadowGap * 4.6) * 0.28;

  float prismShadow = 0.0;
  for (int i = 0; i < 5; i++) {
    vec3 pp = uPrismPos[i] + vec3(0.0, uPrismLift[i], 0.0);
    float projT = uLightPos.y / max(uLightPos.y - pp.y * 0.65, 0.55);
    vec2 castCenter = uLightPos.xz + (pp.xz - uLightPos.xz) * projT;
    vec2 ray = castCenter - pp.xz;
    float rayLen = length(ray);
    vec2 rayDir = ray / max(rayLen, 0.001);
    vec2 rayPerp = vec2(-rayDir.y, rayDir.x);

    vec2 rel = xz - mix(pp.xz, castCenter, 0.48);
    float along = dot(rel, rayDir);
    float across = dot(rel, rayPerp);

    float stretch = max(0.36, min(rayLen * 0.62, 1.65));
    float width = 0.24 + abs(along) * 0.2 + uPrismLift[i] * 0.25;
    float ellipse = (along * along) / (stretch * stretch) + (across * across) / (width * width);

    float density = (i == 0) ? 0.35 : 0.075;
    prismShadow += exp(-ellipse * 1.6) * density * (1.0 - uPrismLift[i] * 1.2);
  }

  float shadowAlpha = clamp(railContactAo + railCast + prismShadow, 0.0, 0.74);
  shadowAlpha *= mix(0.5, 0.88, uDarkMode);

  vec3 shadowColor = mix(vec3(0.16, 0.17, 0.19), vec3(0.01, 0.01, 0.02), uDarkMode);
  gl_FragColor = vec4(shadowColor, shadowAlpha);
}
`

/**
 * Cellular crystal caustics + concentric Fresnel beacon arcs + expanding click/runtime scan wavefront
 * + illuminated aluminum slot glow underneath levitating prisms!
 */
export const CAUSTICS_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uLightPos;
uniform vec3 uPrismPos[5];
uniform vec3 uPrismColor[5];
uniform float uPrismBoost[5];
uniform float uPrismYaw[5];
uniform float uPrismLift[5];
uniform vec2 uRingOrigin;
uniform float uRingRadius;
uniform float uRingStrength;
uniform vec3 uRingColor;
uniform float uTime;
uniform float uDarkMode;
uniform float uIntensity;
uniform float uPassMode;

varying vec3 vWorldPos;

float sq(float x) {
  return x * x;
}

// Fast analytical 2-layer crystal interference caustic pattern (looks like real refracted glass optics)
float crystalCausticWeb(vec2 p, float phase) {
  vec2 a = p * 3.2 + vec2(sin(p.y * 2.4 + phase), cos(p.x * 2.1 - phase)) * 0.55;
  vec2 b = p * 5.4 - vec2(cos(p.y * 3.1 - phase * 0.8), sin(p.x * 2.9 + phase * 0.7)) * 0.42;
  float w1 = abs(sin(a.x) * cos(a.y));
  float w2 = abs(sin(b.x + b.y) * cos(b.x - b.y));
  return pow(1.0 - min(w1, 1.0), 4.0) * 0.55 + pow(1.0 - min(w2, 1.0), 5.0) * 0.45;
}

void evalPrismCaustic(
  vec2 xz,
  vec3 prismPos,
  vec3 color,
  float boost,
  float yaw,
  float lift,
  float prismIndex,
  out vec3 tintRGB,
  out float tintWeight,
  out vec3 glowRGB
) {
  float heightDelta = max(uLightPos.y - (prismPos.y + lift) * 0.76, 0.58);
  float t = uLightPos.y / heightDelta;
  vec2 projected = uLightPos.xz + (prismPos.xz - uLightPos.xz) * t;

  // Dynamic prism twist steers the refracted caustic fan angle in real time!
  vec2 delta = projected - prismPos.xz;
  float rawDist = length(delta);
  vec2 baseDir = delta / max(rawDist, 0.001);
  float steerAngle = clamp(sin(yaw) * 0.34, -0.42, 0.42);
  float cs = cos(steerAngle);
  float sn = sin(steerAngle);
  vec2 dir = vec2(baseDir.x * cs - baseDir.y * sn, baseDir.x * sn + baseDir.y * cs);
  vec2 perp = vec2(-dir.y, dir.x);

  float castDist = clamp(rawDist * 1.22 + lift * 1.4, 0.72, 3.15);
  vec2 lobeCenter = prismPos.xz + dir * (castDist * 0.64);

  vec2 rel = xz - lobeCenter;
  float along = dot(rel, dir);
  float across = dot(rel, perp);

  float lenScale = 0.60 + castDist * 0.56;
  float widScale = 0.24 + max(along + lenScale * 0.55, 0.0) * 0.25;

  float u = along / lenScale;
  float v = across / widScale;

  float radial2 = u * u * 1.05 + v * v * 1.45;
  float broadPool = exp(-radial2 * 1.42);

  vec2 footRel = xz - (prismPos.xz + dir * 0.48);
  float footGlow = exp(-dot(footRel * vec2(1.0, 0.85), footRel * vec2(1.0, 0.85)) * 2.45);

  // Crisp optical slot glow directly underneath levitating prism
  vec2 slotRel = xz - prismPos.xz;
  float slotGlow = exp(-dot(slotRel, slotRel) * 9.5) * lift * 4.5;

  // Curved cusp filaments + crisp cellular crystal caustic lattice
  float cuspOffset = 0.22 + 0.14 * sin(u * 2.3 + prismIndex * 0.95 + yaw * 0.8);
  float cuspA = exp(-sq((abs(v) - cuspOffset) * 4.8)) * exp(-sq(u) * 1.65);
  float centerSpine = exp(-sq(v * 5.4)) * exp(-sq((u - 0.08) * 1.42));
  float cellular = crystalCausticWeb(vec2(u * 1.2, v * 1.4), uTime * 0.9 + yaw * 1.6 + prismIndex)
    * exp(-radial2 * 1.6)
    * (0.45 + boost * 0.55);

  float lensRadius = length(vec2(u * 0.85 + 0.55, v * 0.95));
  float fresnelArcs = pow(0.5 + 0.5 * cos(lensRadius * 16.0 - uTime * 1.45), 3.0)
    * exp(-radial2 * 1.75)
    * (0.28 + boost * 0.48);

  float dispShift = 0.062;
  float cuspR = exp(-sq((abs(v - dispShift) - cuspOffset) * 4.2)) * exp(-sq(u) * 1.65);
  float cuspB = exp(-sq((abs(v + dispShift) - cuspOffset) * 4.2)) * exp(-sq(u) * 1.65);
  vec3 dispersedCusp = vec3(cuspR, cuspA, cuspB);

  if (prismIndex < 0.5) {
    float edgeGlint = (cuspA * 0.45 + cellular * 0.42 + fresnelArcs * 0.25 + slotGlow * 0.4) * (0.32 + boost * 0.44);
    tintRGB = vec3(0.32, 0.38, 0.48) * edgeGlint * 0.22;
    tintWeight = edgeGlint * 0.16;
    glowRGB = vec3(0.48, 0.56, 0.72) * edgeGlint * mix(0.18, 0.42, uDarkMode);
    return;
  }

  float energy = 0.98 + boost * 0.96;
  float poolStrength = (broadPool * 0.68 + footGlow * 0.64 + slotGlow * 0.5) * energy;

  tintRGB = color * poolStrength;
  tintWeight = poolStrength;

  vec3 hotColor = mix(color, vec3(1.0, 0.985, 0.95), mix(0.52, 0.34, uDarkMode));
  glowRGB = (
    color * (broadPool * 0.36 + footGlow * 0.44 + fresnelArcs * 0.34 + slotGlow * 0.7)
    + hotColor * (dispersedCusp * 0.58 + centerSpine * 0.48 + cellular * 0.52 + fresnelArcs * 0.24)
  ) * energy;
}

void main() {
  vec2 xz = vWorldPos.xz;
  vec3 sumTintRGB = vec3(0.0);
  float sumTintW = 0.0;
  vec3 sumGlowRGB = vec3(0.0);

  for (int i = 0; i < 5; i++) {
    vec3 tRGB;
    float tW;
    vec3 gRGB;
    evalPrismCaustic(
      xz,
      uPrismPos[i],
      uPrismColor[i],
      uPrismBoost[i],
      uPrismYaw[i],
      uPrismLift[i],
      float(i),
      tRGB,
      tW,
      gRGB
    );
    sumTintRGB += tRGB;
    sumTintW += tW;
    sumGlowRGB += gRGB;
  }

  // Expanding Fresnel Lighthouse scan wavefront radiating across the floor on a pulse
  if (uRingStrength > 0.001) {
    float dRing = length(xz - uRingOrigin);
    float mainBand = exp(-sq((dRing - uRingRadius) * 6.5));
    float innerEcho = exp(-sq((dRing - (uRingRadius - 0.34)) * 9.0)) * 0.42;
    float dispR = exp(-sq((dRing - (uRingRadius + 0.06)) * 6.5));
    float dispB = exp(-sq((dRing - (uRingRadius - 0.06)) * 6.5));
    vec3 ringDisp = vec3(dispR, mainBand, dispB);
    vec3 ringTint = mix(uRingColor, vec3(1.0, 0.98, 0.94), 0.35);

    sumTintRGB += uRingColor * (mainBand * 0.55) * uRingStrength;
    sumTintW += mainBand * 0.38 * uRingStrength;
    sumGlowRGB += (ringTint * ringDisp * 0.72 + uRingColor * innerEcho * 0.45) * uRingStrength;
  }

  float frontMask = smoothstep(2.78, 2.20, xz.y);
  float backMask = smoothstep(-2.4, -1.5, xz.y);
  float sideMask = smoothstep(6.6, 4.5, abs(xz.x));
  float mask = frontMask * backMask * sideMask * uIntensity;

  if (uPassMode < 0.5) {
    vec3 avgColor = sumTintRGB / max(sumTintW, 0.0001);
    float alpha = clamp(sumTintW * 0.50, 0.0, 0.62) * mask * mix(1.0, 0.24, uDarkMode);
    gl_FragColor = vec4(avgColor, alpha);
  }
  else {
    vec3 finalGlow = sumGlowRGB * mask * mix(0.06, 1.18, uDarkMode);
    gl_FragColor = vec4(finalGlow, 1.0);
  }
}
`
