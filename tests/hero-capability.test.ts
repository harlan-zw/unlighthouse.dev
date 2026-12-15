import assert from 'node:assert/strict'
import test from 'node:test'
import { hasWebGL, isSoftwareRenderer, resolveHeroEngineRequest } from '../app/sections/landing/heroCapability.ts'

function withCanvasContexts(contexts: Record<string, string | null>, run: () => void) {
  const fakeContext = (renderer: string) => ({
    RENDERER: 0x1F01,
    getExtension: () => null,
    getParameter: () => renderer,
  })
  const previous = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = {
    createElement: () => ({
      getContext: (kind: string) => {
        const renderer = contexts[kind]
        return renderer
          ? fakeContext(renderer)
          : null
      },
    }),
  }
  try {
    run()
  }
  finally {
    ;(globalThis as { document?: unknown }).document = previous
  }
}

test('treats CPU WebGL renderers as unable to run the 3D hero', () => {
  const software = [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'Google SwiftShader',
    'llvmpipe (LLVM 17.0.6, 256 bits)',
    'Mesa softpipe',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Apple Software Renderer',
  ]
  for (const renderer of software)
    assert.equal(isSoftwareRenderer(renderer), true, renderer)
})

test('keeps hardware WebGL renderers on the 3D hero', () => {
  const hardware = [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002786) Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
    'Mali-G78',
    'Adreno (TM) 740',
    'Intel(R) Iris(R) Xe Graphics',
    'Apple GPU',
  ]
  for (const renderer of hardware)
    assert.equal(isSoftwareRenderer(renderer), false, renderer)
})

test('an unknown renderer name does not block the 3D hero', () => {
  assert.equal(isSoftwareRenderer(undefined), false)
  assert.equal(isSoftwareRenderer(''), false)
})

test('requires WebGL 2, because the 3D renderer cannot run on WebGL 1', () => {
  withCanvasContexts({ webgl2: null, webgl: 'Mali-T720' }, () => {
    assert.equal(hasWebGL(), false)
    assert.equal(hasWebGL({ allowSoftware: true }), false)
  })
  withCanvasContexts({ webgl2: 'Adreno (TM) 740', webgl: 'Adreno (TM) 740' }, () => {
    assert.equal(hasWebGL(), true)
  })
  withCanvasContexts({ webgl2: 'Google SwiftShader' }, () => {
    assert.equal(hasWebGL(), false)
    assert.equal(hasWebGL({ allowSoftware: true }), true)
  })
})

test('reads the hero engine from the query string and data saver', () => {
  assert.equal(resolveHeroEngineRequest({ search: '', saveData: false }), 'auto')
  assert.equal(resolveHeroEngineRequest({ search: '?hero=2d', saveData: false }), '2d')
  assert.equal(resolveHeroEngineRequest({ search: '?hero=webgl', saveData: false }), 'webgl')
  assert.equal(resolveHeroEngineRequest({ search: '?hero=webgpu', saveData: false }), 'webgpu')
  assert.equal(resolveHeroEngineRequest({ search: '?hero=nope', saveData: false }), 'auto')
  assert.equal(resolveHeroEngineRequest({ search: '', saveData: true }), '2d')
  assert.equal(resolveHeroEngineRequest({ search: '?hero=webgl', saveData: true }), 'webgl')
})
