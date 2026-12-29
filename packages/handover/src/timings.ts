import { Change, Ranges, type AtMost, type Course, type InRange } from '@reflex/counting'
import type { TimingOfEvents } from '@reflex/messages'
import { Count } from './count.ts'
import type { DaysOfPage, Verdict } from './happenings.ts'

/** What is told of something that takes its time: how long three of four took at most. */
const MOST_OF_THEM = 0.75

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
  /** How many there were. */
  readonly many: number
  readonly rating: Rating | null
  /** Worse is slower, or null when it did not change more than chance does. */
  readonly verdict: Exclude<Verdict, 'neither'> | null
  /** How long three of four took on each of the last days, or null of a day with too few. */
  readonly days: readonly (number | null)[]
}

/** Each of the ranges by its bound, as in `up to 500 ms`, and how often it fell into that. */
export type RangeTold = { readonly name: string; readonly now: number }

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

const saidOf = (one: AtMost | null, unit: TimingOfEvents['unit']): string | null =>
  one && `${one.isOver ? 'over ' : ''}${told(one.value, unit)}`

const ratingOf = (one: AtMost | null, { good, poor }: TimingOfEvents): Rating | null => {
  if (one === null || (good === undefined && poor === undefined)) return null
  if (poor !== undefined && (one.value > poor || (one.isOver && one.value >= poor))) return 'poor'
  return good !== undefined && one.value <= good && !one.isOver ? 'good' : 'could be better'
}

/** How the page of these days counts, and what each of them brought. */
type Counting = {
  readonly span: DaysOfPage
  readonly courseOf: (events: TimingOfEvents['ranges'][number]['events']) => Course
  readonly isEarly: (span: DaysOfPage) => boolean
  /** How often it came in these days. */
  readonly counted: (course: Course, span: DaysOfPage) => { readonly now: number }
  readonly line: (course: Course) => readonly number[]
}

/** How long one thing takes, by the ranges into which it fell. */
export const Timings = {
  of: (project: string, timing: TimingOfEvents, counting: Counting) => {
    const { span, courseOf, counted, isEarly, line } = counting
    const { unit, good } = timing
    const courses = timing.ranges.map(({ events, upTo = null }, nth) => ({
      from: timing.ranges[nth - 1]?.upTo ?? 0,
      upTo,
      course: courseOf(events),
    }))
    const ranges = (countOf: (course: Course) => number): readonly InRange[] =>
      courses.map(({ course, ...range }) => ({ ...range, count: countOf(course) }))

    const nowIn = (days: DaysOfPage) => ranges((course) => counted(course, days).now)
    const wasIn = (days: DaysOfPage) =>
      days === 365 || isEarly(days) ? null : ranges((course) => Change.of(course, days).was)
    const inTime = (days: DaysOfPage): InTime => {
      const was = wasIn(days)
      return {
        now: saidOf(Ranges.atMost(nowIn(days), MOST_OF_THEM), unit),
        was: was && saidOf(Ranges.atMost(was, MOST_OF_THEM), unit),
      }
    }

    const [now, was] = [nowIn(span), wasIn(span)]
    const most = Ranges.atMost(now, MOST_OF_THEM)
    const turned = was && Ranges.turned(now, was, { good, share: MOST_OF_THEM })
    const lines = courses.map(({ course }) => line(course))
    const its: TimingTold = {
      project,
      name: timing.name,
      means: timing.means,
      ...inTime(span),
      many: Ranges.many(now),
      rating: ratingOf(most, timing),
      verdict: turned && (turned === 'slower' ? 'worse' : 'better'),
      days: Array.from({ length: Math.max(...lines.map(({ length }) => length)) }, (_, day) =>
        Ranges.onDay(
          courses.map(({ from, upTo }, nth) => ({ from, upTo, count: Number(lines[nth]?.[day]) })),
          MOST_OF_THEM,
        ),
      ),
    }
    return {
      told: its,
      /** How far from good it is: 1 is just good, and 0 is what nobody can say. */
      distance: most === null || good === undefined ? 0 : most.value / good,
      inTime,
      half: saidOf(Ranges.atMost(now, 0.5), unit),
      nearlyAll: saidOf(Ranges.atMost(now, 0.95), unit),
      ranges: now.map(({ from, upTo, count }): RangeTold => ({
        name: upTo === null ? `over ${told(from, unit)}` : `up to ${told(upTo, unit)}`,
        now: count,
      })),
    }
  },
} as const

export type TimingThere = ReturnType<typeof Timings.of>
