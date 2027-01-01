import type { EventNames } from '@reflex/messages'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { Happenings } from './happenings.ts'
import { Timings, type Rating } from './timings.ts'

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
  /** Of which days it is, as in `since 28 December`. */
  readonly within: string
  /** What got slower or is poor, the worst first: only that is worth a look. */
  readonly first: readonly OnScale[]
  /** The others, what is furthest from good first. */
  readonly rest: readonly OnScale[]
  /** What is to say of those in a line, as in `Five could be better, and two are good.`, or null without any. */
  readonly says: string | null
}

const countIn = (rest: readonly OnScale[], rating: Rating): number =>
  rest.filter((one) => one.rating === rating).length

/** How long something bad lasted, where that is poor. It is told where that is, and named here. */
type PoorElsewhere = Pick<OnScale, 'name' | 'now'>

/** As in `A job in line is poor, at 12 min. Nothing else is poor, and nothing got slower.` */
const calmSays = (
  elsewhere: readonly PoorElsewhere[],
  isAnyWorse: boolean,
  within: string,
): readonly string[] => [
  ...elsewhere.map(({ name, now }) => `${name} is poor, at ${now}.`),
  ...(isAnyWorse
    ? []
    : [`Nothing ${elsewhere.length > 0 ? 'else ' : ''}is poor ${within}, and nothing got slower.`]),
]

/** As in `Nothing is poor in 7 days, and nothing got slower. Five could be better, and two are good.` */
const restSays = (
  rest: readonly OnScale[],
  elsewhere: readonly PoorElsewhere[],
  isAnyWorse: boolean,
  within: string,
): string | null => {
  const [between, good] = [countIn(rest, 'could be better'), countIn(rest, 'good')]
  const parts = [
    ...(between > 0 ? [`${Count.inWords(between)} could be better`] : []),
    ...(good > 0 ? [`${Count.inWords(good)} ${good === 1 ? 'is' : 'are'} good`] : []),
  ]
  if (parts.length === 0) return null
  return [...calmSays(elsewhere, isAnyWorse, within), `${capital(parts.join(', and '))}.`].join(' ')
}

/** Each third holds what is within its bounds, and the last one ends at twice what is poor. */
const placeOf = (value: number, good: number, poor: number): number => {
  if (value <= good) return value / good / 3
  if (value <= poor) return 1 / 3 + (value - good) / (poor - good) / 3
  return Math.min(1, 2 / 3 + (value - poor) / poor / 3)
}

/** Only this is worth a look. */
const isWorse = ({ rating, verdict }: OnScale): boolean => rating === 'poor' || verdict === 'worse'

/** How fast a project is: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const HowFast = {
  /** Null where nothing that is timed came with a bound for good and for poor. */
  of: (
    { timings: timingsOf, within }: Happenings,
    { names }: Pick<EventNames, 'names'>,
  ): HowFast | null => {
    const timings = timingsOf()
    // How long something bad lasted is told where that is.
    const ofBad = new Set(names.map(({ lasts }) => lasts))

    const elsewhere = timings.flatMap(({ told: { name, now, rating } }) =>
      ofBad.has(name) && rating === 'poor' && now !== null ? [{ name, now }] : [],
    )

    const told = timings.flatMap(({ told: its, distance, bound: { good, poor, unit } }) => {
      return ofBad.has(its.name) || good === undefined || poor === undefined || good === poor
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
    if (known.length === 0) return null
    const rest = known.filter((one) => !isWorse(one))
    return {
      within,
      first: known.filter(isWorse),
      rest,
      says: restSays(rest, elsewhere, known.length > rest.length, within),
    }
  },
} as const
