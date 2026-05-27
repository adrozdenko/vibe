import { spawn, type ChildProcess } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PortPlan } from '../ports'

const frontendRoot = fileURLToPath(new URL('../..', import.meta.url))
const repositoryRoot = resolve(frontendRoot, '..')
const backendRoot = resolve(repositoryRoot, 'backend')

let backendProcess: ChildProcess | null = null
let webProcess: ChildProcess | null = null

async function waitForUrl(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // not ready yet
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${url}`)
}

function normalizeEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter((e): e is [string, string] => typeof e[1] === 'string'),
  )
}

export async function startDevServers(plan: PortPlan): Promise<void> {
  const backendEnv = normalizeEnv({
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(plan.backendPort),
    DATABASE_URL: plan.databaseUrl,
    JWT_SECRET:
      process.env.JWT_SECRET ?? 'web-e2e-secret-at-least-thirty-two-characters',
    CORS_ORIGINS: [plan.webUrl, 'http://localhost:5173'].join(','),
    COOKIE_SECURE: 'false',
  })

  backendProcess = spawn('bun', ['run', 'start'], {
    cwd: backendRoot,
    env: backendEnv,
    stdio: 'inherit',
  })

  await waitForUrl(`${plan.backendUrl}/health`, 120_000)

  webProcess = spawn(
    'bun',
    ['run', 'dev', '--host', '127.0.0.1', '--port', String(plan.webPort)],
    {
      cwd: frontendRoot,
      env: normalizeEnv({ ...process.env, VITE_API_URL: plan.backendUrl }),
      stdio: 'inherit',
    },
  )

  await waitForUrl(plan.webUrl, 120_000)
}

export function stopDevServers(): void {
  backendProcess?.kill()
  webProcess?.kill()
  backendProcess = null
  webProcess = null
}
