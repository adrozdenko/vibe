/**
 * E2E orchestrator: Docker setup → dev servers → bun test → teardown.
 * Run via: bun run e2e
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import globalSetup from './global-setup'
import globalTeardown from './global-teardown'
import { applyE2ePortEnv, resolveE2ePorts } from './ports'
import { startDevServers, stopDevServers } from './helpers/server'

const webRoot = fileURLToPath(new URL('..', import.meta.url))
const specsDir = resolve(webRoot, 'e2e/specs')

await globalSetup()

const portPlan = await resolveE2ePorts()
applyE2ePortEnv(portPlan)
await startDevServers(portPlan)

const result = spawnSync(
  'bun',
  ['test', specsDir, '--timeout', '90000'],
  { stdio: 'inherit' },
)

stopDevServers()
await globalTeardown()

process.exit(result.status ?? 0)
