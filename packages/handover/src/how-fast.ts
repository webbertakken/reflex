import type { Happenings } from './happenings.ts'
import { Timings, type Rating } from './timings.ts'

/** So many timings have a row. */
const MOST = 8

/** How long something takes, as a place between good and poor. */
export type OnScale = {
  readonly name: string
  readonly means: string
  /** What three of four stayed within, as in `1.4 s`. */
  readonly now: string
  /** The same in as many days before, or null while there is nothing to hold it against. */
  readonly was: string | null
  readonly rating: Rating
  readonly verdict: 'worse' | 'better' | null
  /** From 0 to 1: a third is good, a third could be better, and a third is poor. */
  readonly place: number
  /** Where it stops to be good and where it begins to be poor, as in `50 ms` and `200 ms`. */
  readonly bounds: readonly [good: string, poor: string]
}

export type HowFast = {
  /** Those that got slower first, then what is furthest from good. */
  readonly first: readonly OnScale[]
  /** The names of those that have no room, and of those that came too rarely to tell. */
  readonly others: readonly string[]
  readonly few: readonly string[]
}

/** Each third holds what is within its bounds, and the last one ends at twice what is poor. */
const placeOf = (value: number, good: number, poor: number): number => {
  if (value <= good) return value / good / 3
  if (value <= poor) return 1 / 3 + (value - good) / (poor - good) / 3
  return Math.min(1, 2 / 3 + (value - poor) / poor / 3)
}

/** How fast a project is: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const HowFast = {
  /** Null where nothing that is timed came with a bound for good and for poor. */
  of: ({ timings }: Happenings): HowFast | null => {
    const told = timings.flatMap(({ told: its, distance, bound: { good, poor, unit } }) => {
      return good === undefined || poor === undefined || good === poor
        ? []
        : [{ its, value: distance * good, good, poor, unit }]
    })
    const known = told.flatMap(({ its, value, good, poor, unit }): OnScale[] =>
      its.now === null || its.rating === null
        ? []
        : [
            {
              name: its.name,
              means: its.means,
              now: its.now,
              was: its.was,
              rating: its.rating,
              verdict: its.verdict,
              place: placeOf(value, good, poor),
              bounds: [Timings.says(good, unit), Timings.says(poor, unit)],
            },
          ],
    )
    const few = told.filter(({ its }) => its.now === null && its.many > 0)
    if (known.length + few.length === 0) return null
    return {
      first: known.slice(0, MOST),
      others: known.slice(MOST).map(({ name }) => name),
      few: few.map(({ its }) => its.name),
    }
  },
} as const
