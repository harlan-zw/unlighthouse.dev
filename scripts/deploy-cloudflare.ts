import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { resolveWorkerSecrets, withWorkerSecretsFile } from '@harlan-zw/nuxt-cloudflare/deploy'
import { CLOUDFLARE_REQUIRED_SECRETS } from '../shared/cloudflare.ts'

function runCommand(command: string, args: string[]): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, { stdio: 'inherit' })
    child.once('error', rejectPromise)
    child.once('close', (code) => {
      if (code === 0)
        resolvePromise()
      else
        rejectPromise(new Error(`Wrangler exited with code ${code ?? 1}`))
    })
  })
}

async function main(): Promise<void> {
  const versionTag = process.env.PUBLIC_EGRESS_VERSION_TAG ?? ''
  if (!/^public-egress-v1-[a-f0-9]{40}$/.test(versionTag))
    throw new Error('PUBLIC_EGRESS_VERSION_TAG requires the public egress marker and commit SHA')

  const resolvedSecrets = resolveWorkerSecrets(CLOUDFLARE_REQUIRED_SECRETS, process.env)
  if (resolvedSecrets._tag === 'missing')
    throw new Error(`Missing Worker secrets: ${resolvedSecrets.names.join(', ')}`)

  // Validate the runtime credential independently from the build credential.
  const github = await fetch('https://api.github.com/user', {
    headers: {
      'Authorization': `Bearer ${resolvedSecrets.secrets.NUXT_GITHUB_ACCESS_TOKEN}`,
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'unlighthouse-deploy',
    },
    signal: AbortSignal.timeout(10_000),
  })
  if (!github.ok)
    throw new Error(`GitHub rejected the runtime access token (HTTP ${github.status}). Deployment stopped.`)

  await withWorkerSecretsFile({
    secrets: resolvedSecrets.secrets,
    use: secretsPath => runCommand(
      resolve(process.cwd(), 'node_modules/.bin/wrangler'),
      [
        'deploy',
        '--secrets-file',
        secretsPath,
        '--tag',
        versionTag,
      ],
    ),
  })
}

main().catch((error: unknown) => {
  console.error(error instanceof Error
    ? error.stack
    : String(error))
  process.exitCode = 1
})
