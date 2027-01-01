import { Day } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import type { Answered } from './answered.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { Happenings, type DaysOfPage, type HappenedHead, type InSpan } from './happenings.ts'
import { Times } from './times.ts'
import type { InTime, RangeTold, SharesTold, TimingThere, TimingTold } from './timings.ts'
import { say, type Wording } from './wording.ts'

/** How long three of four took at most in one of the times that a page can be about. */
export type TimingInSpan = InTime & Pick<InSpan, 'span' | 'name'>

/** How long one thing takes: docs/specs/004-interface-design/pages.md, "The page of a timing". */
export type HappenedTimingPage = Omit<HappenedHead, 'times'> & {
  readonly timing: TimingTold
  /** Null of too few to tell. */
  readonly answer: Answered | null
  readonly times: readonly TimingInSpan[]
  /** What half of them and 19 of 20 took at most, or that there are too few. */
  readonly known: readonly Wording[]
  readonly ranges: readonly RangeTold[]
  /** How many were good, could be better and were poor, or none where its makers do not say or too few came. */
  readonly shares: SharesTold
  /** Up to where it is good, by which its line has a mark, or null. */
  readonly good: number | null
}

const RATED = {
  good: ', which is good',
  'could be better': ', which could be better',
  poor: ', which is poor',
} as const

const highestIn = (
  { highest }: TimingThere,
  { stretch }: Happenings,
  now: number,
): readonly Wording[] => {
  if (highest === null) return []
  const { ago, says } = highest
  const today = Day.of(new Date(now))
  const when = (day: Day): string => Times.name({ day }, now)
  if (stretch.isByHour) return [say`Its highest hour was ${stretch.during(ago)}, with ${says}.`]
  return [
    stretch.span === 365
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
    clock: Clock,
  ): HappenedTimingPage | null => {
    const its = Happenings.of(project, there, span, clock)
    const timing = its.timings().find(({ told }) => told.name === name)
    if (timing === undefined) return null

    const { told, says, saysMore, ranges, shares, good, bounds, inTime } = timing
    const many = Count.of(told.many, 'time')
    const rated = told.rating === null ? '' : RATED[told.rating]
    return {
      project,
      span,
      ends: its.stretch.ends,
      timing: told,
      says:
        says === null
          ? say`${capital(name)}: too few to tell.`
          : say`${capital(name)}: ${String(told.now)}${rated}.`,
      answer:
        told.now === null
          ? null
          : {
              name: capital(name),
              number: told.now,
              of: `${told.isTime ? 'at most' : 'or less'}, for three of four ${its.within}`,
              beside:
                told.was === null || told.was === told.now
                  ? null
                  : say`${capital(its.stretch.than)} it was ${told.was}.`,
            },
      below: say`${told.means}${says === null ? '' : ` ${capital(says)}.`}`,
      until: say`This timing alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.spans.map(([days, called]) => ({ span: days, name: called, ...inTime(days) })),
      known: [
        ...(bounds === null ? [] : [say`${bounds}.`]),
        ...(saysMore.length === 0 ? [] : [say`${capital(saysMore.join(', and '))}.`]),
        ...highestIn(timing, its, clock.now),
        say`It was counted ${many} ${its.within}.${told.now === null ? '' : ' All of these numbers are estimates, for only the range of each is counted.'}`,
      ],
      ranges,
      shares: says === null ? [] : shares,
      good,
    }
  },
} as const
