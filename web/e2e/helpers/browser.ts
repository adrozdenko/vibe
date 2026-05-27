import { spawnSync } from 'node:child_process'

const TIMEOUT_MS = 30_000

function run(args: string[]): string {
  const result = spawnSync('agent-browser', args, {
    encoding: 'utf-8',
    timeout: TIMEOUT_MS,
  })

  if (result.status !== 0) {
    throw new Error(`agent-browser ${args[0]} failed:\n${result.stderr || result.stdout}`)
  }

  return result.stdout.trim()
}

export class PageSnapshot {
  constructor(readonly raw: string) {}

  hasText(pattern: string | RegExp): boolean {
    return typeof pattern === 'string' ? this.raw.includes(pattern) : pattern.test(this.raw)
  }

  findRef(pattern: string | RegExp): string | undefined {
    for (const line of this.raw.split('\n')) {
      const matched =
        typeof pattern === 'string'
          ? line.toLowerCase().includes(pattern.toLowerCase())
          : pattern.test(line)
      if (!matched) continue
      const ref = line.match(/@[a-z]\d+/i)?.[0]
      if (ref) return ref
    }
  }

  requireRef(pattern: string | RegExp): string {
    const ref = this.findRef(pattern)
    if (!ref) {
      throw new Error(
        `Ref not found for: ${String(pattern)}\n\nPage snapshot:\n${this.raw}`,
      )
    }
    return ref
  }
}

export type Cookie = {
  name: string
  value: string
  domain: string
  path: string
  httpOnly: boolean
  secure: boolean
  sameSite: string
}

export const page = {
  open(url: string): void {
    run(['open', url])
  },

  snapshot(): PageSnapshot {
    return new PageSnapshot(run(['snapshot']))
  },

  click(ref: string): void {
    run(['click', ref])
  },

  fill(ref: string, value: string): void {
    run(['fill', ref, value])
  },

  press(ref: string, key: string): void {
    run(['press', ref, key])
  },

  reload(): void {
    run(['reload'])
  },

  url(): string {
    return run(['url'])
  },

  cookies(): Cookie[] {
    try {
      return JSON.parse(run(['cookies'])) as Cookie[]
    } catch {
      return []
    }
  },

  screenshot(outPath?: string): void {
    run(outPath ? ['screenshot', outPath] : ['screenshot'])
  },

  close(): void {
    try {
      run(['close'])
    } catch {
      // best-effort
    }
  },
}
