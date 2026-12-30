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

export const Course = {
  days: DAYS,
  hours: HOURS,
  weeks: WEEKS,

  /** How often it happened in the whole year. */
  inYear: ({ year }: Course): number => sumOf(year),

  /** What several things come to together, of which each may be told since another moment. */
  together: (all: readonly Course[]): Course => ({
    ...Course.sum(all),
    of: all.flatMap((one) => one.of ?? [one]),
  }),

  /** What some of them come to together, such as those of persons and of agents. */
  sum: (all: readonly Course[]): Course => {
    const until = (ago: keyof Course['untilHour']): number =>
      sumOf(all.map(({ untilHour }) => untilHour[ago]))

    const known = all.flatMap(({ knownSince }) => knownSince ?? [])

    return {
      ...(known.length > 0 && { knownSince: Math.min(...known) }),
      days: all.reduce<readonly number[]>(
        (sums, { days }) => sums.map((sum, nth) => sum + Number(days[nth])),
        Array.from({ length: DAYS }, () => 0),
      ),
      untilHour: { 0: until(0), 1: until(1), 7: until(7), 30: until(30) },
      hours: all.reduce<readonly number[]>(
        (sums, { hours }) =>
          hours.length === 0 ? sums : hours.map((one, nth) => one + (sums[nth] ?? 0)),
        [],
      ),
      year: all.reduce<readonly number[]>(
        (sums, { year }) => sums.map((sum, nth) => sum + (year[nth] ?? 0)),
        Array.from({ length: WEEKS }, () => 0),
      ),
    }
  },
} as const
