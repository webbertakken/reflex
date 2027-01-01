import { onceFor } from './once-for.ts'

/** Twice 30 days, so that the last 30 can be held against those before them. */
const DAYS = 60

/** How many weeks a year has here. */
const WEEKS = 52

/** Twice 24, so that a day can be held against the one before it at any hour. */
const HOURS = 48

/** How often something happened over the last 60 days. */
export type Lately = {
  /** On each of them in UTC, of which the last one is running. */
  readonly days: readonly number[]
  /**
   * On the day so many days ago, until the hour that began last. So what a day brought yet is never
   * held against a whole one.
   */
  readonly untilHour: Readonly<Record<0 | 1 | 7 | 30, number>>
  /** In each of the last 48 whole hours and in the running one behind them, or none where nothing came. */
  readonly hours: readonly number[]
}

/** The same, and how often it happened within a year. */
export type Course = Lately & {
  /** In each of its weeks, of which the last one ends today, or all of them in one number. */
  readonly year: readonly number[]
  /** The things that it is the sum of, or nothing of one thing. */
  readonly of?: readonly Course[]
  /** By when at the latest it could be told, or null where nobody wrote that down. */
  readonly knownSince?: number | null
  /** What it is a kind of, where that was told by other kinds not long ago. */
  readonly kindOf?: ToldAnew
}

/** Something whose kinds were other ones, or none, until some moment. */
export type ToldAnew = {
  readonly since: number
  /** How many kinds it has and had, or none where it is not told any more. */
  readonly many: number
  /** All of it, for that was told all along. */
  readonly all: Course
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** As many places as the longest list has, to be copied: that is sooner done than to fill another one. */
const NOTHING = Array.from({ length: Math.max(DAYS, WEEKS, HOURS + 1) }, () => 0)

/**
 * What they come to in each of so many places. A page sums tens of thousands, so one list is made for
 * all of them, and none where there is only one.
 */
const sumsOf = (many: number, each: readonly (readonly number[])[]): readonly number[] => {
  const [only] = each
  if (each.length === 1 && only?.length === many) return only

  const sums = NOTHING.slice(0, many)
  for (const counts of each) {
    const known = Math.min(many, counts.length)
    for (let nth = 0; nth < known; nth++) sums[nth] = Number(sums[nth]) + Number(counts[nth])
  }
  return sums
}

/** Nearly everything is done by people alone, and then agents and the makers' own work share one course without anything. */
const isNothing = onceFor(
  ({ days, untilHour, hours, year }: Course): boolean =>
    hours.length === 0 &&
    untilHour[0] + untilHour[1] + untilHour[7] + untilHour[30] === 0 &&
    !year.some((count) => count !== 0) &&
    !days.some((count) => count !== 0),
)

export const Course = {
  days: DAYS,
  hours: HOURS,
  weeks: WEEKS,

  /** So many hours, days or weeks, with these counts in their places and none in all others. */
  line: (
    many: number,
    counts: readonly (readonly [nth: number, count: number])[],
  ): readonly number[] => {
    const line = NOTHING.slice(0, many)
    for (const [nth, count] of counts) line[nth] = Number(line[nth]) + count
    return line
  },

  /** How often it happened in the whole year. */
  inYear: ({ year }: Course): number => sumOf(year),

  /** What several things come to together, of which each may be told since another moment. */
  together: (all: readonly Course[]): Course => {
    const [only, ...others] = all
    if (only !== undefined && others.length === 0) return only
    return { ...Course.sum(all), of: all.flatMap((one) => one.of ?? [one]) }
  },

  /** What some of them come to together, such as those of persons and of agents. */
  sum: (all: readonly Course[]): Course => {
    const those = all.filter((one) => !isNothing(one))
    const until = (ago: keyof Course['untilHour']): number =>
      sumOf(those.map(({ untilHour }) => untilHour[ago]))

    const known = all.flatMap(({ knownSince }) => knownSince ?? [])
    const inHours = those.map(({ hours }) => hours).filter((hours) => hours.length > 0)

    return {
      ...(known.length > 0 && { knownSince: Math.min(...known) }),
      days: sumsOf(
        DAYS,
        those.map(({ days }) => days),
      ),
      untilHour: { 0: until(0), 1: until(1), 7: until(7), 30: until(30) },
      hours: sumsOf(inHours.at(-1)?.length ?? 0, inHours),
      year: sumsOf(
        WEEKS,
        those.map(({ year }) => year),
      ),
    }
  },
} as const
