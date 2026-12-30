import { Ranges, type InRange, type ProjectEvent } from '@reflex/counting'
import type { TimingOfEvents } from '@reflex/messages'
import { Count } from './count.ts'

const [SECOND, MINUTE, HOUR] = [1000, 60_000, 3_600_000]

/** This share of them has to be timed for their time to be that of all. */
const NEARLY_ALL = 0.9

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** In whole seconds, minutes or hours, and never less than it was, as in `40 seconds` and `1 hour`. */
const spanSaid = (span: number): string => {
  if (span < MINUTE) return Count.of(Math.max(1, Math.ceil(span / SECOND)), 'second')
  return span < 1.5 * HOUR && span !== HOUR
    ? Count.of(Math.ceil(span / MINUTE), 'minute')
    : Count.of(Math.ceil(span / HOUR), 'hour')
}

/** How long something in this range took: most of it is near its shorter end, so by the geometric middle. */
const middleOf = ({ from, upTo }: InRange): number =>
  from === 0 ? Number(upTo) / 2 : Math.sqrt(from * (upTo ?? from))

/** How long those took that somebody timed, by the ranges into which they fell. */
export type Waits = {
  readonly ranges: readonly InRange[]
  /** How many were timed in each hour. */
  readonly timed: readonly number[]
  /** Whether nearly all of them were timed. */
  readonly isAll: boolean
}

export const Waits = {
  /** Null where nobody timed any. */
  of: (
    timing: TimingOfEvents | undefined,
    /** How often it came in each hour, whether or not it was timed. */
    often: readonly number[],
    hoursOf: (event: ProjectEvent) => readonly number[],
  ): Waits | null => {
    if (timing === undefined) return null
    const each = timing.ranges.map(({ events, upTo = null }, nth) => ({
      from: timing.ranges[nth - 1]?.upTo ?? 0,
      upTo,
      hours: often.map((_, hour) => sumOf(events.map((event) => hoursOf(event)[hour] ?? 0))),
    }))
    const timed = often.map((_, hour) => sumOf(each.map(({ hours }) => Number(hours[hour]))))
    if (sumOf(timed) === 0) return null
    return {
      ranges: each.map(({ from, upTo, hours }) => ({ from, upTo, count: sumOf(hours) })),
      timed,
      isAll: Waits.isNearlyAll(timed, often),
    }
  },

  isNearlyAll: (timed: readonly number[], often: readonly number[]): boolean =>
    sumOf(timed) >= NEARLY_ALL * sumOf(often),

  /** What all of it comes to, only to tell what held people up the most: it is longer than the day has hours. */
  together: ({ ranges }: Waits): number => sumOf(ranges.map((one) => one.count * middleOf(one))),

  /** How far the longest of them went, to tell which of several did. */
  furthest: ({ ranges }: Waits): number =>
    Math.max(...ranges.filter(({ count }) => count > 0).map(({ upTo }) => upTo ?? Infinity)),

  /** As in `up to 1 hour` and `over 4 hours`, by the last range into which any fell. */
  longest: (waits: Waits): string => {
    const upTo = Waits.furthest(waits)
    const last = Math.max(...waits.ranges.map(({ from }) => from))
    return upTo === Infinity ? `over ${spanSaid(last)}` : `up to ${spanSaid(upTo)}`
  },

  /** As in `half of them took 2 minutes or less`, or null of too few. */
  half: ({ ranges }: Waits): string | null => {
    const half = Ranges.atMost(ranges, 0.5)
    if (half === null) return null
    // It is worked out within a range, so the last seconds of it are made up.
    const isRough = half.value > 10 * SECOND && half.value < MINUTE
    const span = spanSaid(
      isRough ? Math.ceil(half.value / (10 * SECOND)) * 10 * SECOND : half.value,
    )
    return half.isOver ? `half of them took over ${span}` : `half of them took ${span} or less`
  },
} as const
