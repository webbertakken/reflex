import { Problem, type InVersion } from './problem.ts'
import { Silence, type Came } from './silence.ts'
import type { Version } from './version.ts'

const HOUR = 3_600_000

/** How it is known that errors stopped, though nobody told of a repair. */
export type Stop =
  | { readonly is: 'silent'; readonly for: number }
  /** So many runs of the versions after the last one that had it, of which this is the first that ran. */
  | { readonly is: 'only in older versions'; readonly runs: number; readonly since: Version }

const sinceTheLast = (versions: readonly InVersion[], pause?: number): Stop | null => {
  const last = versions.findLastIndex(({ errors }) => errors > 0)
  // One that never ran says nothing of its errors, whatever came out with it.
  const next = versions.slice(last + 1).find(({ runs }) => runs > 0)
  if (last < 0 || next === undefined) return null

  const standing = Problem.standing(
    { repairedIn: next.version, foundProven: null },
    versions,
    pause,
  )
  if (standing.state !== 'proven') return null
  const runs = versions.slice(last + 1).reduce((sum, one) => sum + one.runs, 0)
  return { is: 'only in older versions', runs, since: next.version }
}

/** Whether errors stopped by themselves: docs/specs/007-problems/problems.md, "What stopped". */
export const Stopped = {
  /** Null for as long as they may go on. The versions stand in the order in which they came out. */
  of: ({
    versions,
    rate,
  }: {
    readonly versions: readonly InVersion[]
    readonly rate: Came
  }): Stop | null =>
    sinceTheLast(versions, rate.pause) ??
    (Silence.isBeyondChance(rate) ? { is: 'silent', for: rate.silentFor } : null),

  /**
   * For how long no error had come when a repair came out, where that was longer than they ever stayed
   * away before they came back: then they may have stopped by themselves. Null where the repair proves
   * all that it can. The last error is known by the end of its hour.
   */
  beforeRepair: ({
    repairedIn,
    versions,
    lastError,
    pause = 0,
  }: {
    readonly repairedIn: string
    readonly versions: readonly InVersion[]
    readonly lastError: number
    readonly pause?: number | undefined
  }): number | null => {
    const its = versions.find(({ version }) => version.name === repairedIn)?.version
    if (its === undefined) return null
    const quiet = its.cameOut - lastError
    return quiet >= HOUR && quiet > pause ? quiet : null
  },
} as const
