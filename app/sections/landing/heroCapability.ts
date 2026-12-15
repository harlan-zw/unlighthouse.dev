export type HeroEngineRequest = 'auto' | 'webgpu' | 'webgl' | '2d'

// CPU rasterizers that browsers use when the GPU is blocked or hardware acceleration is off.
const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|software (?:renderer|rasterizer)|basic render driver/i

export function isSoftwareRenderer(renderer: string | undefined): boolean {
  return Boolean(renderer) && SOFTWARE_RENDERER_RE.test(renderer!)
}

/** `?hero=2d|webgl|webgpu` forces an engine. Data saver picks the static hero. */
export function resolveHeroEngineRequest({ search, saveData }: { search: string, saveData: boolean }): HeroEngineRequest {
  const param = new URLSearchParams(search).get('hero')
  if (param === '2d' || param === 'webgl' || param === 'webgpu')
    return param
  return saveData
    ? '2d'
    : 'auto'
}

export function readHeroEngineRequest(): HeroEngineRequest {
  if (typeof window === 'undefined')
    return '2d'
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  return resolveHeroEngineRequest({
    search: window.location.search,
    saveData: Boolean(nav.connection?.saveData),
  })
}

/** True when WebGL 2 runs on a GPU. Software WebGL counts only when `allowSoftware` is set. */
export function hasWebGL({ allowSoftware = false }: { allowSoftware?: boolean } = {}): boolean {
  try {
    const options: WebGLContextAttributes = { failIfMajorPerformanceCaveat: !allowSoftware }
    // The three.js renderer needs WebGL 2, so a WebGL 1 context cannot run the 3D hero.
    const gl = document.createElement('canvas').getContext('webgl2', options)
    if (!gl)
      return false
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = String(gl.getParameter(debugInfo ? debugInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return allowSoftware || !isSoftwareRenderer(renderer)
  }
  catch {
    return false
  }
}

/** A fallback adapter renders on the CPU. The flag moved from the adapter to `adapter.info`. */
export function isFallbackAdapter(adapter: GPUAdapter): boolean {
  const flags = adapter as GPUAdapter & { isFallbackAdapter?: boolean, info?: { isFallbackAdapter?: boolean } }
  return Boolean(flags.isFallbackAdapter || flags.info?.isFallbackAdapter)
}

async function hasHardwareWebGPU(): Promise<boolean> {
  // Chrome exposes navigator.gpu even when no GPU adapter exists, so ask for one.
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => {
    // A rejected adapter request means no WebGPU on this device.
    return null
  })
  return Boolean(adapter) && !isFallbackAdapter(adapter!)
}

/** Check before the 3D stage chunk loads. The stage still checks each engine itself. */
export async function canAttemptHero3D(request: HeroEngineRequest): Promise<boolean> {
  if (request === '2d')
    return false
  if (request !== 'auto')
    return true
  return hasWebGL() || await hasHardwareWebGPU()
}
