import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMockGPUDevice, Device } from '@vgpu/core'
import { HERO_OPTICAL_WGSL } from '../app/sections/landing/heroOpticalWebGPU.ts'

test('hero optical WebGPU shader parses and exposes vs_main and fs_main entry points through @vgpu/core', () => {
  const mockGpu = createMockGPUDevice()
  const device = new Device(mockGpu)

  const shader = device.createShader(HERO_OPTICAL_WGSL)

  assert.ok(shader.entryPoints.includes('vs_main'), 'expected vertex entry point vs_main')
  assert.ok(shader.entryPoints.includes('fs_main'), 'expected fragment entry point fs_main')
  assert.ok(shader.code.includes('struct Uniforms'), 'expected Uniforms struct in WGSL source')

  shader.dispose()
  device.dispose()
})
