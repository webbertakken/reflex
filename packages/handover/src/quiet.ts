import type { ProblemInNews } from '@reflex/ledger'
import { Stopped } from '@reflex/problems'
import { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

const MINUTE = 60_000

/** The end of the hour in which the last error came: a ledger knows no more than the hour of it. */
const since = ({ rate }: Pick<ProblemInNews, 'rate'>, now: number): number =>
  Math.round((now - rate.silentFor) / MINUTE) * MINUTE

/** Since when none came: docs/specs/004-interface-design/parts.md, "How it stopped". */
export const Quiet = {
  since,

  /**
   * What a repair proves less, because its errors stayed away before it was out already, and for
   * longer than they ever did before they came back. Null where it proves all that it can.
   */
  doubt: (problem: ProblemInNews, now: number): Wording | null => {
    const { task, versions, pause, standing, errors } = problem
    const holds = standing.state === 'being proven' || standing.state === 'proven'
    if (task?.state !== 'repaired' || !holds || errors === 1) return null

    const lastError = since(problem, now)
    const quiet = Stopped.beforeRepair({ repairedIn: task.version, versions, lastError, pause })
    if (quiet === null) return null
    return say`The last error came ${Clock.span(quiet)} before its repair was out, so it may have stopped by itself.`
  },
} as const
