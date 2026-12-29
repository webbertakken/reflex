import type { HappenedThere } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { Happenings, SPANS, type DaysOfPage, type HappenedHead, type InSpan } from './happenings.ts'
import type { InTime, RangeTold, TimingTold } from './timings.ts'
import { say, type Wording } from './wording.ts'

/** How long three of four took at most in one of the times that a page can be about. */
export type TimingInSpan = InTime & Pick<InSpan, 'span' | 'name'>

/** How long one thing takes: docs/specs/004-interface-design/pages.md, "The page of a timing". */
export type HappenedTimingPage = Omit<HappenedHead, 'times'> & {
  readonly timing: TimingTold
  readonly times: readonly TimingInSpan[]
  /** What half of them and 19 of 20 took at most, or that there are too few. */
  readonly known: readonly Wording[]
  readonly ranges: readonly RangeTold[]
}

const RATED = {
  good: 'That is good.',
  'could be better': 'That could be better.',
  poor: 'That is poor.',
} as const

export const HappenedTimingPage = {
  /** Null for what is the name of no timing, or of one that never was told. */
  of: (
    project: string,
    there: HappenedThere,
    name: string,
    span: DaysOfPage,
    now: number,
  ): HappenedTimingPage | null => {
    const its = Happenings.of(project, there, span, now)
    const timing = its.timings.find(({ told }) => told.name === name)
    if (timing === undefined) return null

    const { told, half, nearlyAll, ranges, inTime } = timing
    const many = Count.of(told.many, 'time')
    const rated = told.rating === null ? '' : ` ${RATED[told.rating]}`
    return {
      project,
      span,
      timing: told,
      says:
        told.now === null
          ? say`${capital(name)}: too few to tell how long.`
          : say`${capital(name)}: three of four took at most ${told.now}.`,
      below: say`${told.means}${rated}`,
      until: say`This timing alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: SPANS.map(([days, called]) => ({ span: days, name: called, ...inTime(days) })),
      known: [
        ...(half === null ? [] : [say`Half of them took at most ${half}.`]),
        ...(nearlyAll === null ? [] : [say`19 of 20 took at most ${nearlyAll}.`]),
        say`It was counted ${many} ${its.within}.`,
      ],
      ranges,
    }
  },
} as const
