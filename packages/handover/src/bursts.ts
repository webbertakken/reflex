import type { ProblemInNews } from '@reflex/ledger'
import { Problem, Silence } from '@reflex/problems'

/** What was counted before the version with its repair came out, or all of it where there is none. */
const countedOf = ({ task, versions, rate, first, pause = 0 }: ProblemInNews) => {
  if (task?.state !== 'repaired') return rate
  const its = versions.find(({ version }) => version.name === task.version)?.version
  if (its === undefined) return rate
  return { during: its.cameOut - first, ...Problem.without(its, versions), pause }
}

export const Bursts = {
  /** For how long they stay away between two bursts at the longest, or null where they come evenly. */
  pause: (problem: ProblemInNews): number | null => {
    const counted = countedOf(problem)
    return Silence.isInBursts(counted) ? counted.pause : null
  },

  /**
   * Whether its errors come many at a time, so that nobody can say how many an hour are to be
   * expected: docs/specs/004-interface-design/parts.md, "The dots".
   */
  are: (problem: ProblemInNews): boolean => Bursts.pause(problem) !== null,
} as const
