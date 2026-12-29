import type { Env } from './surroundings.ts'

/** What a small process of its own does, in one line that Node and Bun both run without a file. */
const SEND = `fetch(process.env.REFLEX_TO,{method:'POST',body:process.env.REFLEX_MESSAGE,redirect:'manual',signal:AbortSignal.timeout(5000),headers:{'content-type':'application/json',...(process.env.REFLEX_KEY&&{authorization:'Bearer '+process.env.REFLEX_KEY})}}).catch(()=>{})`

/** Node and Bun by themselves. Any other name is a program that one of them was packed into. */
const RUNTIME = /[/\\](?:node|nodejs|bun)(?:\.exe)?$/i

export type Program = {
  readonly execPath: string
  readonly isBun: boolean
  readonly pid: number
  /** The process that started it. */
  readonly ppid: number
}

export type HowHanded = {
  readonly args: readonly string[]
  readonly env: Env
  /** How long the program waits for it, in milliseconds; null when it does not. */
  readonly waits: number | null
}

/**
 * How a program that ends hands its last message to another process, or null when nothing beside it
 * can send: docs/specs/009-sending/tool.md, "How it is sent".
 */
export const HandOver = {
  of: ({ execPath, isBun, pid, ppid }: Program): HowHanded | null => {
    const isPacked = !RUNTIME.test(execPath)
    if (isPacked && !isBun) return null

    return {
      args: ['-e', SEND],
      // A tool that Bun packed is Bun itself again when it is told so.
      env: isPacked ? { BUN_BE_BUN: '1' } : {},
      // A container ends with its first process or with the one that this started, and a service of
      // the system with its main one. Whatever else runs there ends with it.
      waits: pid === 1 || ppid === 1 ? 2000 : null,
    }
  },
} as const
