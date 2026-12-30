import type { Vital } from '@reflex/ledger'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** What comes by the clock may be this late before it is missed (default). */
const LATE = HOUR

/**
 * In how many days it comes again: the longest time between two days on which it came, for only those
 * days are known. Before two such days are known it is held to be one.
 */
const everyOf = (each: Vital['each']): number => {
  const days = each.flatMap((count, day) => (count === null || count > 0 ? [day] : []))
  const between = days.slice(1).map((day, nth) => day - Number(days[nth]))
  return Math.max(1, ...between)
}

/** When something is to come again, by the days on which it came: docs/specs/006-counting/pulse.md, "When it is due". */
export const Due = {
  at: ({ each }: Pick<Vital, 'each'>, last: number): number => last + everyOf(each) * DAY,

  isMissed: (vital: Pick<Vital, 'each'>, last: number, now: number): boolean =>
    now > Due.at(vital, last) + LATE,
} as const
