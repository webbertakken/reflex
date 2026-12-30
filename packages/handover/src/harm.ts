import type { ProblemInNews } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { InRuns } from './in-runs.ts'
import { State } from './state.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

/** How bad a problem is for whoever uses the project: docs/specs/004-interface-design/parts.md, "The harm". */
export type Harm = {
  readonly is: 'goes on' | 'now and then' | 'once' | 'stopped'
  readonly says: Wording
}

/** From one in so many on, whoever uses it meets it soon enough to call it broken (default). */
const MANY = 100

const lately = ({ hours }: ProblemInNews): number =>
  hours.came.reduce((sum, count) => sum + count, 0)

/** As in `2½ hours ago`. By the hour nothing shorter is known. */
const agoOf = ({ rate: { silentFor } }: ProblemInNews): string =>
  silentFor < HOUR ? 'within the last hour' : `${Clock.span(silentFor)} ago`

/** One in so many meets it. Where nobody knows of how many, it is not called broken, and else the worst. */
const eachOf = (problem: ProblemInNews): number => InRuns.of(problem)?.each ?? MANY + 1

const isOf = (problem: ProblemInNews): Harm['is'] => {
  if (problem.errors === 1) return 'once'
  if (State.stopped(problem) !== null) return 'stopped'
  return problem.rate.goesOn ? 'goes on' : 'now and then'
}

export const Harm = {
  each: eachOf,

  /** One sentence for all pages: how often it came, how many meet it, and whether it goes on. */
  of: (problem: ProblemInNews): Harm => {
    const [is, met, today] = [isOf(problem), InRuns.of(problem), lately(problem)]
    if (is === 'once') {
      const among = met === null || met.each === 1 ? '' : ` in ${met.among}`
      return { is, says: say`It came once${among}, ${agoOf(problem)}.` }
    }

    const share = met === null ? '' : `, ${met.within}`
    if (is === 'goes on') {
      return { is, says: say`${Count.of(today, 'error')} in 24 hours${share}, and more come.` }
    }
    const many =
      today > 0 ? `${Count.of(today, 'error')} in 24 hours` : Count.of(problem.errors, 'error')
    return { is, says: say`${many}${share}. The last one came ${agoOf(problem)}.` }
  },

  /**
   * Whether it goes on and hits so many that it is broken for them. Where nobody knows of how many, it
   * is only when nothing ran there at all.
   */
  isBroken: (problem: ProblemInNews, ran: number): boolean =>
    problem.rate.goesOn && (eachOf(problem) <= MANY || (InRuns.of(problem) === null && ran === 0)),

  /** What goes on first, and among those what most of them meet. */
  byWorst: (one: ProblemInNews, other: ProblemInNews): number =>
    Number(other.rate.goesOn) - Number(one.rate.goesOn) ||
    eachOf(one) - eachOf(other) ||
    lately(other) - lately(one),
} as const
