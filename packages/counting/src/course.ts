/** Twice 30 days, so that the last 30 can be held against those before them. */
const DAYS = 60

/** How often something happened over the last 60 days. */
export type Course = {
  /** On each of them in UTC, of which the last one is running. */
  readonly days: readonly number[]
  /**
   * On the day so many days ago, until the hour that began last. So what a day brought yet is never
   * held against a whole one.
   */
  readonly untilHour: Readonly<Record<0 | 1 | 7 | 30, number>>
}

export const Course = {
  days: DAYS,

  /** What some of them come to together, such as those of persons and of agents. */
  sum: (all: readonly Course[]): Course => {
    const until = (ago: keyof Course['untilHour']): number =>
      all.reduce((sum, { untilHour }) => sum + untilHour[ago], 0)

    return {
      days: Array.from({ length: DAYS }, (_, nth) =>
        all.reduce((sum, { days }) => sum + (days[nth] ?? 0), 0),
      ),
      untilHour: { 0: until(0), 1: until(1), 7: until(7), 30: until(30) },
    }
  },
} as const
