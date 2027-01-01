import { Ranges, type AtMost, type Course, type InRange } from '@reflex/counting'
import type { TimingOfEvents } from '@reflex/messages'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { DaysOfPage, Verdict } from './happenings.ts'
import { Share } from './share.ts'

/** What is told of something that takes its time: how long three of four took at most. */
const MOST_OF_THEM = 0.75

/** Each share as people say it, and what is left of all of them beyond it. */
const SHARES = {
  half: { of: 0.5, they: 'half of them', others: 'more than half of them' },
  most: { of: MOST_OF_THEM, they: 'three of four', others: 'more than one of four' },
  nearlyAll: { of: 0.95, they: '19 of 20', others: 'more than one of 20' },
} as const

export type Rating = 'good' | 'could be better' | 'poor'

/** How long three of four took at most in some days, and in as many before them. */
export type InTime = {
  /** As in `1.4 s` and `over 30 s`, or null of too few. */
  readonly now: string | null
  /** Null while there is nothing to hold it against. */
  readonly was: string | null
}

export type TimingTold = InTime & {
  readonly project: string
  readonly name: string
  readonly means: string
  /** Whether it is a time, and not a number of another kind. */
  readonly isTime: boolean
  /** How many there were. */
  readonly many: number
  readonly rating: Rating | null
  /** Worse is slower, or null when it did not change more than chance does. */
  readonly verdict: Exclude<Verdict, 'neither'> | null
  /** How long three of four took on each of the last days, or null of a day with too few. */
  readonly days: readonly (number | null)[]
}

/** Each of the ranges by its bounds, as in `500 ms to 1 s`, and how often it fell into that. */
export type RangeTold = {
  readonly name: string
  readonly now: number
  /** How good it is to fall into it, or null where its makers do not say. */
  readonly rating: Rating | null
}

/** How many of all were good, could be better and were poor. */
export type SharesTold = readonly {
  readonly rating: Rating
  readonly share: number
  readonly says: string
}[]

const RATINGS = ['good', 'could be better', 'poor'] as const

/** An estimate is told with two figures, for more would be made up. */
const inTwoFigures = (value: number): number => Number(value.toPrecision(2))

const SECOND = 1000
const MINUTE = 60 * SECOND

const told = (value: number, unit: TimingOfEvents['unit']): string => {
  const rounded = inTwoFigures(value)
  if (unit === undefined || rounded < SECOND) return `${rounded}${unit === undefined ? '' : ' ms'}`
  return rounded < 2 * MINUTE
    ? `${inTwoFigures(rounded / SECOND)} s`
    : `${Count.inDigits(inTwoFigures(rounded / MINUTE))} min`
}

/** As in `three of four took at most 1.4 s`, and `more than one of four took over 30 s`. */
const sentenceOf = (
  share: keyof typeof SHARES,
  ranges: readonly InRange[],
  unit: TimingOfEvents['unit'],
): string | null => {
  const { of, they, others } = SHARES[share]
  const one = Ranges.atMost(ranges, of)
  if (one === null) return null
  const bound = told(one.value, unit)
  if (one.isOver) return `${others} ${unit === undefined ? 'went' : 'took'} over ${bound}`
  return `${they} ${unit === undefined ? 'stayed within' : 'took at most'} ${bound}`
}

const saidOf = ({ value, isOver }: AtMost, unit: TimingOfEvents['unit']): string =>
  `${isOver ? 'over ' : ''}${told(value, unit)}`

const ratingOf = (one: AtMost | null, { good, poor }: TimingOfEvents): Rating | null => {
  if (one === null || (good === undefined && poor === undefined)) return null
  // By the number that is told, or "100 ms" could be too slow where up to 100 ms is good.
  const value = inTwoFigures(one.value)
  if (poor !== undefined && (value > poor || (one.isOver && value >= poor))) return 'poor'
  return good !== undefined && value <= good && !one.isOver ? 'good' : 'could be better'
}

/** As in `up to 50 ms`, `50 to 100 ms` and `over 100 ms`. */
const rangeOf = (from: number, upTo: number | null, unit: TimingOfEvents['unit']): string => {
  const least = told(from, unit)
  if (upTo === null) return `over ${least}`
  const most = told(upTo, unit)
  if (from === 0) return `up to ${most}`
  const [, its] = most.split(' ')
  return `${its === undefined ? least : least.replace(` ${its}`, '')} to ${most}`
}

/** A range that reaches over a bound of its makers is as good as its worse end. */
const goodnessOf = (
  { from, upTo }: Pick<InRange, 'from' | 'upTo'>,
  { good, poor }: TimingOfEvents,
): Rating | null => {
  if (good === undefined && poor === undefined) return null
  if (poor !== undefined && from >= poor) return 'poor'
  return good !== undefined && upTo !== null && upTo <= good ? 'good' : 'could be better'
}

const sharesOf = (ranges: readonly RangeTold[], many: number): SharesTold =>
  RATINGS.flatMap((rating) => {
    const its = ranges.filter((one) => one.rating === rating).reduce((sum, { now }) => sum + now, 0)
    if (its === 0) return []
    const share = its / many
    return [{ rating, share, says: its === many ? '100 %' : Share.says(share) }]
  })

const boundsOf = ({ good, poor, unit }: TimingOfEvents): string | null => {
  const said = [
    ...(good === undefined ? [] : [`up to ${told(good, unit)} is good`]),
    ...(poor === undefined ? [] : [`over ${told(poor, unit)} is poor`]),
  ]
  return said.length === 0 ? null : capital(said.join(', and '))
}

/** The highest of the whole days, and how long ago that was, or null of less than two that are known. */
const highestOf = (
  days: readonly (AtMost | null)[],
): (AtMost & { readonly ago: number }) | null => {
  const [first, ...others] = days
    .flatMap((one, day) => (one === null ? [] : [{ ...one, ago: days.length - 1 - day }]))
    .filter(({ ago }) => ago > 0)
    .toSorted((one, other) => other.value - one.value || one.ago - other.ago)
  return first === undefined || others.length === 0 ? null : first
}

/** How the page of these days counts, and what each of them brought. */
type Counting = {
  readonly span: DaysOfPage
  readonly courseOf: (events: TimingOfEvents['ranges'][number]['events']) => Course
  /** How often it came in these days. */
  readonly counted: (course: Course, span: DaysOfPage) => { readonly now: number }
  /** How often each had come in as many before those, or null while nobody knows. */
  readonly eachBefore: (courses: readonly Course[], span: DaysOfPage) => readonly number[] | null
  readonly line: (course: Course) => readonly number[]
}

const TURNS = ['worse', 'better', null] as const

type InTurn = { readonly told: Pick<TimingTold, 'verdict' | 'many'>; readonly distance: number }

const inTurn = ({ told: { verdict } }: InTurn): number => TURNS.indexOf(verdict)

/** How long one thing takes, by the ranges into which it fell. */
export const Timings = {
  /** What got slower first, then what got faster, then what is furthest from good. */
  inOrder: <One extends InTurn>(all: readonly One[]): readonly One[] =>
    all.toSorted(
      (one, other) =>
        inTurn(one) - inTurn(other) ||
        other.distance - one.distance ||
        other.told.many - one.told.many,
    ),

  /** As in `1.4 s`, or the number itself where that is no time. */
  says: told,

  of: (project: string, timing: TimingOfEvents, counting: Counting) => {
    const { span, courseOf, counted, eachBefore, line } = counting
    const { unit, good } = timing
    const courses = timing.ranges.map(({ events, upTo = null }, nth) => ({
      from: timing.ranges[nth - 1]?.upTo ?? 0,
      upTo,
      course: courseOf(events),
    }))
    const ranges = (countOf: (course: Course) => number): readonly InRange[] =>
      courses.map(({ course, ...range }) => ({ ...range, count: countOf(course) }))

    const nowIn = (days: DaysOfPage) => ranges((course) => counted(course, days).now)
    const wasIn = (days: DaysOfPage): readonly InRange[] | null => {
      const counts = eachBefore(
        courses.map(({ course }) => course),
        days,
      )
      return (
        counts && courses.map(({ from, upTo }, nth) => ({ from, upTo, count: Number(counts[nth]) }))
      )
    }
    const mostOf = (those: readonly InRange[]): string | null => {
      const most = Ranges.atMost(those, MOST_OF_THEM)
      return most && saidOf(most, unit)
    }
    const inTime = (days: DaysOfPage): InTime => {
      const was = wasIn(days)
      return { now: mostOf(nowIn(days)), was: was && mostOf(was) }
    }

    const [now, was] = [nowIn(span), wasIn(span)]
    const most = Ranges.atMost(now, MOST_OF_THEM)
    const turned = was && Ranges.turned(now, was, { good, share: MOST_OF_THEM })
    const lines = courses.map(({ course }) => line(course))
    const days = Array.from({ length: Math.max(...lines.map(({ length }) => length)) }, (_, day) =>
      Ranges.onDay(
        courses.map(({ from, upTo }, nth) => ({ from, upTo, count: Number(lines[nth]?.[day]) })),
        MOST_OF_THEM,
      ),
    )
    const highest = highestOf(days)
    const [half, those] = [sentenceOf('half', now, unit), sentenceOf('most', now, unit)]
    const its: TimingTold = {
      project,
      name: timing.name,
      means: timing.means,
      isTime: unit !== undefined,
      ...inTime(span),
      many: Ranges.many(now),
      rating: ratingOf(most, timing),
      verdict: turned && (turned === 'slower' ? 'worse' : 'better'),
      days: days.map((one) => one && one.value),
    }
    const rangesTold = now.map(({ from, upTo, count }): RangeTold => ({
      name: rangeOf(from, upTo, unit),
      now: count,
      rating: goodnessOf({ from, upTo }, timing),
    }))
    return {
      told: its,
      /** Where its makers say that it is good, and where that it is poor. */
      bound: { good, poor: timing.poor, unit },
      /** How far from good it is: 1 is just good, and 0 is what nobody can say. */
      distance: most === null || good === undefined ? 0 : most.value / good,
      inTime,
      says: those,

      /** What is known of the others: half of them and 19 of 20, as far as each says something more. */
      saysMore: [
        Ranges.atMost(now, 0.5)?.value === most?.value ? null : half,
        sentenceOf('nearlyAll', now, unit),
      ].filter((one) => one !== null),

      highest: highest && { ago: highest.ago, says: saidOf(highest, unit) },
      ranges: rangesTold,
      shares: sharesOf(rangesTold, its.many),
      good: good ?? null,

      /** As in `Up to 1 s is good, and over 4 s is poor`, or null when its makers say neither. */
      bounds: boundsOf(timing),
    }
  },
} as const

export type TimingThere = ReturnType<typeof Timings.of>
