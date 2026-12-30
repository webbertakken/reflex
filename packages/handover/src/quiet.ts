import type { ProblemInNews } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** The end of the hour in which the last error came: a ledger knows no more than the hour of it. */
const since = ({ rate }: Pick<ProblemInNews, 'rate'>, now: number): number =>
  Math.round((now - rate.silentFor) / MINUTE) * MINUTE

/** For how long no error had come when the version with its repair came out, or null where nobody knows. */
const beforeRepair = (problem: ProblemInNews, now: number): number | null => {
  const { task, versions, standing } = problem
  const holds = standing.state === 'being proven' || standing.state === 'proven'
  if (task?.state !== 'repaired' || !holds) return null
  const its = versions.find(({ version }) => version.name === task.version)?.version
  return its === undefined ? null : its.cameOut - since(problem, now)
}

/** Since when none came: docs/specs/004-interface-design/parts.md, "How it stopped". */
export const Quiet = {
  since,

  /**
   * What a repair proves less, because its errors stayed away before it was out already, and for
   * longer than they ever did before they came back. Null where it proves all that it can.
   */
  doubt: (problem: ProblemInNews, now: number): Wording | null => {
    const quiet = beforeRepair(problem, now)
    if (quiet === null || quiet < HOUR || quiet <= (problem.pause ?? 0) || problem.errors === 1) {
      return null
    }
    return say`The last error came ${Clock.span(quiet)} before its repair was out, so it may have stopped by itself.`
  },
} as const
