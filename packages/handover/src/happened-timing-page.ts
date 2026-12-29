import { Day } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { Happenings, type DaysOfPage, type HappenedHead, type InSpan } from './happenings.ts'
import { Times } from './times.ts'
import type { InTime, RangeTold, TimingThere, TimingTold } from './timings.ts'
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
  good: ', which is good',
  'could be better': ', which could be better',
  poor: ', which is poor',
} as const

const highestIn = ({ highest }: TimingThere, span: DaysOfPage, now: number): readonly Wording[] => {
  if (highest === null) return []
  const { ago, says } = highest
  const today = Day.of(new Date(now))
  const when = (day: Day): string => Times.name({ day }, now)
  return [
    span === 365
      ? say`Its highest week began on ${when(today - 7 * ago - 6)}, with ${says}.`
      : say`Its highest day was ${when(today - ago)}, with ${says}.`,
  ]
}

export const HappenedTimingPage = {
  /** Null for what is the name of no timing. */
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

    const { told, says, saysMore, ranges, bounds, inTime } = timing
    const many = Count.of(told.many, 'time')
    const rated = told.rating === null ? '' : RATED[told.rating]
    return {
      project,
      span,
      timing: told,
      says:
        says === null
          ? say`${capital(name)}: too few to tell.`
          : say`${capital(name)}: ${says}${rated}.`,
      below: say`${told.means}`,
      until: say`This timing alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.spans.map(([days, called]) => ({ span: days, name: called, ...inTime(days) })),
      known: [
        ...(bounds === null ? [] : [say`${bounds}.`]),
        ...saysMore.map((one) => say`${capital(one)}.`),
        ...highestIn(timing, span, now),
        say`It was counted ${many} ${its.within}.${told.now === null ? '' : ' All of these numbers are estimates, for only the range of each is counted.'}`,
      ],
      ranges,
    }
  },
} as const
