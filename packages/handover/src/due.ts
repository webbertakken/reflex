import type { Vital } from '@reflex/ledger'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** What is due may be so late before it is missed: an hour, or this share of its interval (default). */
const LATE = { least: HOUR, share: 1 / 10 } as const

/** On so many days it has to have come at about the same time before anybody can say when it is due (default). */
const OFTEN = 3

/**
 * In how many days it comes again: the longest time between two days on which it came, for only those
 * days are known. Before two such days are known it is held to be one.
 */
const everyOf = (each: Vital['each']): number => {
  const days = each.flatMap((count, day) => (count === null || count > 0 ? [day] : []))
  const between = days.slice(1).map((day, nth) => day - Number(days[nth]))
  return Math.max(1, ...between)
}

/** When something that comes by the clock is to come again, by the days on which it came: docs/specs/006-counting/pulse.md, "When it is due". */
export const Due = {
  /** Whether it comes by the clock: one that came once says nothing of when the next one is due. */
  isKnown: ({ onTime = 0 }: Pick<Vital, 'onTime'>): boolean => onTime >= OFTEN,

  at: ({ each }: Pick<Vital, 'each'>, last: number): number => last + everyOf(each) * DAY,

  isMissed: (vital: Pick<Vital, 'each'>, last: number, now: number): boolean => {
    const due = Due.at(vital, last)
    return now > due + Math.max(LATE.least, (due - last) * LATE.share)
  },
} as const
