import type { ProblemInNews } from '@reflex/ledger'
import { Proof, Silence } from '@reflex/problems'
import { Bursts } from './bursts.ts'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import type { Wording } from './wording.ts'

const HOUR = 3_600_000

/** How many hours it shows after the running one. */
const AHEAD = 12

/** The errors of 36 hours: docs/specs/004-interface-design/parts.md, "The dots". */
export type Chart = {
  /** When the first hour began. */
  readonly from: number
  /** The same as a time, for whoever reads it. */
  readonly begins: string
  /** How many errors came in each hour until now. */
  readonly came: readonly number[]
  /** How many more were to be expected in each, and did not come. */
  readonly missed: readonly number[]
  /** How many are to be expected in each hour after now. */
  readonly ahead: readonly number[]
  /** What happened in these hours: the first error, and the version of the repair. */
  readonly marks: readonly { readonly at: number; readonly says: Wording }[]
  readonly says: Wording
}

const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0)

/** How many errors an hour are to be expected, and until when. */
const toCome = (problem: ProblemInNews, now: number) => {
  const { standing, rate } = problem
  if (standing.state === 'proven' || Bursts.are(problem)) return { anHour: 0, until: now }
  if (standing.state !== 'being proven') {
    const anHour = Silence.isBeyondChance(rate) ? 0 : (rate.errors * HOUR) / rate.during
    return { anHour, until: Infinity }
  }
  const ranFor = Math.max(now - standing.since, HOUR)
  return {
    anHour: (standing.expected * HOUR) / ranFor,
    until: Proof.provenAt(standing, now) ?? Infinity,
  }
}

const marksOf = ({ first, task, versions }: ProblemInNews, clock: Clock): Chart['marks'] => {
  const repaired =
    task?.state === 'repaired'
      ? versions.filter(({ version }) => version.name === task.version)
      : []

  return [
    { at: first, says: Handover.at(first, clock) },
    ...repaired.map(({ version }) => ({ at: version.cameOut, says: Handover.in(version.name) })),
  ]
}

export const Chart = {
  /** Null of a problem that brought no error in these hours, and was not to bring any. */
  of: (problem: ProblemInNews, clock: Clock): Chart | null => {
    const { from, came, missed: counted } = problem.hours
    const missed = Bursts.are(problem) ? counted.map(() => 0) : counted
    const [all, away] = [sum(came), Math.round(sum(missed))]
    if (all + away === 0) return null

    const { anHour, until } = toCome(problem, clock.now)
    const next = from + came.length * HOUR
    return {
      from,
      begins: clock.time(from),
      came,
      missed,
      ahead: Array.from({ length: AHEAD }, (_, hour) => {
        const share = (until - next) / HOUR - hour
        return anHour * Math.min(Math.max(share, 0), 1)
      }),
      marks: marksOf(problem, clock).filter(({ at }) => at >= from),
      says: Handover.lately(all, away),
    }
  },
} as const
