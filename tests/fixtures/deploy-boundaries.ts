import { EventEmitter } from 'node:events'
import { registerHooks } from 'node:module'

// Keep the CLI test local. No command reaches Wrangler or a remote service.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'node:child_process')
      return { url: 'fixture:child-process', shortCircuit: true }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === 'fixture:child-process') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export { spawnFixture as spawn } from ${JSON.stringify(import.meta.url)}`,
      }
    }
    return nextLoad(url, context)
  },
})

export function spawnFixture() {
  console.log('fixture deployment invoked')
  const child = new EventEmitter()
  queueMicrotask(() => child.emit('close', 0))
  return child
}

globalThis.fetch = async (_input, init) => {
  const authorization = new Headers(init?.headers).get('authorization')
  const accepted = authorization === 'Bearer fixture-build-token'
    || (authorization === 'Bearer fixture-runtime-token' && process.env.FIXTURE_RUNTIME_STATUS === '200')
  return Response.json(accepted ? { login: 'fixture' } : { message: 'Bad credentials' }, { status: accepted ? 200 : 401 })
}
