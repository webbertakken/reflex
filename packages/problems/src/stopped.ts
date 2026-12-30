import { Problem, type InVersion } from './problem.ts'
import { Silence, type Came } from './silence.ts'
import type { Version } from './version.ts'

/** How it is known that errors stopped, though nobody told of a repair. */
export type Stop =
  | { readonly is: 'silent'; readonly for: number }
  /** So many runs of the versions after the last one that had it, of which this is the first. */
  | { readonly is: 'only in older versions'; readonly runs: number; readonly since: Version }

const sinceTheLast = (versions: readonly InVersion[], pause?: number): Stop | null => {
  const last = versions.findLastIndex(({ errors }) => errors > 0)
  const [next] = versions.slice(last + 1)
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
} as const
