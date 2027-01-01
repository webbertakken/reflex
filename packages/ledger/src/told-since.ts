import { ByEvent, Change, Day, type ProjectEvent } from '@reflex/counting'

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** Since when each part of a sum could be told: docs/specs/006-counting/changes.md, "What is compared". */
export const ToldSince = {
  of: (
    events: readonly ProjectEvent[],
    /** By when at the latest the vocabulary had each, by its words in JSON. */
    known: ReadonlyMap<string, number>,
    /** How often each came on every day of late that had any. */
    counts: ReadonlyMap<Day, readonly number[]>,
    /** When each left the vocabulary that did, by its words in JSON. */
    gone: ReadonlyMap<string, number>,
  ) => ({
    /** Whether nine in ten of it could be told by then. */
    isNearlyAll: (
      /** How often each comes now. */
      now: readonly number[],
      moment: number,
      /** How often each came on that day by then, or on all of it. */
      onThatDay: readonly number[],
    ): boolean => {
      const day = Day.of(new Date(moment))
      const told = events.filter((event, nth) => {
        const since = known.get(JSON.stringify(event))
        return (
          (since !== undefined && since <= moment) ||
          Number(onThatDay[nth]) > 0 ||
          [...counts].some(([one, each]) => one < day && Number(each[nth]) > 0)
        )
      })
      const those = new Set(told)
      const others = ByEvent.of(
        told.filter((one) => gone.has(JSON.stringify(one))),
        (one) => [one],
      )
      // What was told by other kinds was told.
      const isTold = (event: ProjectEvent): boolean =>
        those.has(event) || others.within([event[0], event[1]]).length > 0
      const late = events.map((event, nth) => (isTold(event) ? 0 : Number(now[nth])))
      return sumOf(late) <= Change.mayBeToldLate * sumOf(now)
    },
  }),
} as const
