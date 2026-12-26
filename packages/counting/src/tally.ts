import { SharedNumber } from './shared-number.ts'

const FEWEST_PLACES = 8

/** The share of the places in use, at most, in a tally that suits its crowd. */
const FULLEST = 0.5

/** The numbers seen in one month, each on one of so many places. */
export type Tally = { readonly places: number; readonly seen: ReadonlySet<number> }

export type Moves = { readonly onboarded: number; readonly offboarded: number }

const of = (places: number, numbers: Iterable<SharedNumber>): Tally => ({
  places,
  seen: new Set(Array.from(numbers, (number) => SharedNumber.fold(number, places))),
})

/** Everything that was seen in any of these months, on the places of the smallest. */
const either = (months: readonly Tally[]): Tally =>
  of(
    Math.min(...months.map(({ places }) => places)),
    months.flatMap(({ seen }) => [...seen]),
  )

/** Linear counting: the fuller a tally, the more projects share a place. A full one tells nothing. */
const estimate = ({ places, seen }: Tally): number => -places * Math.log(1 - seen.size / places)

const known = (estimated: number): number | null => (Number.isFinite(estimated) ? estimated : null)

const sameSize = (months: readonly Tally[]): Tally[] => {
  const { places } = either(months)
  return months.map(({ seen }) => of(places, seen))
}

/** Every choice of one or more of these months. */
const choices = (months: readonly Tally[]): Tally[][] =>
  months
    .reduce<Tally[][]>(
      (chosen, month) => [...chosen, ...chosen.map((some) => [...some, month])],
      [[]],
    )
    .slice(1)

/** Told by how full the months are, alone and together: inclusion and exclusion. */
const inEvery = (months: readonly Tally[]): number =>
  choices(sameSize(months)).reduce(
    (sum, chosen) => sum + (chosen.length % 2 === 1 ? 1 : -1) * estimate(either(chosen)),
    0,
  )

export const Tally = {
  of,

  /** How many projects there were, or null when the tally is full and cannot tell. */
  projects: (tally: Tally): number | null => known(estimate(tally)),

  /**
   * How many projects were seen in every one of these months: in two of them for who stayed, in
   * three for who came three months in a row. Null when a month is too full to tell.
   */
  inEvery: (months: readonly Tally[]): number | null => known(inEvery(months)),

  /** How many projects came and how many went between two months, or null when one is too full. */
  moves: (before: Tally, after: Tally): Moves | null => {
    const stayed = known(inEvery([before, after]))
    if (stayed === null) return null

    const { places } = either([before, after])
    const onlyIn = ({ seen }: Tally): number => estimate(of(places, seen)) - stayed
    return { onboarded: onlyIn(after), offboarded: onlyIn(before) }
  },

  /** The fewest places that at most half fill with this many projects: fewer hide them better. */
  placesFor: (expected: number): number => {
    const room = expected / -Math.log(1 - FULLEST)
    const places = 2 ** Math.ceil(Math.log2(Math.max(room, FEWEST_PLACES)))

    return Math.min(places, SharedNumber.last)
  },
} as const
