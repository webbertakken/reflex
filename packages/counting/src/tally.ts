import { SharedNumber } from './shared-number.ts'

const FEWEST_PLACES = 8

/** The share of the places in use, at most, in a tally that suits its crowd. */
const FULLEST = 0.5

/** The numbers seen in one month: one bit for each place, which is also how it is kept. */
export type Tally = Uint8Array

export type Moves = { readonly onboarded: number; readonly offboarded: number }

const placesOf = (tally: Tally): number => tally.length * 8

const viewOf = ({ buffer, byteOffset }: Tally): DataView => new DataView(buffer, byteOffset)

const add = (tally: Tally, number: SharedNumber): Tally => {
  const place = SharedNumber.fold(number, placesOf(tally)) - 1
  const [at, bit] = [place >> 3, 1 << (place & 7)]
  const byte = viewOf(tally).getUint8(at)

  return (byte & bit) === 0 ? tally.with(at, byte | bit) : tally
}

const of = (places: number, numbers: Iterable<SharedNumber>): Tally =>
  Array.from(numbers).reduce(add, new Uint8Array(places / 8))

/** Everything that was seen in one of two tallies with as many places. */
const either = (one: Tally, other: Tally): Tally => {
  const seen = viewOf(other)
  return one.map((byte, at) => byte | seen.getUint8(at))
}

/** The same numbers on fewer places: halves fold onto each other, for places double evenly. */
const foldTo = (length: number, tally: Tally): Tally => {
  const half = tally.length / 2
  return tally.length === length
    ? tally
    : foldTo(length, either(tally.subarray(0, half), tally.subarray(half)))
}

const sameSize = (months: readonly Tally[]): Tally[] =>
  months.map((month) => foldTo(Math.min(...months.map(({ length }) => length)), month))

const bitsIn = (byte: number): number => (byte === 0 ? 0 : 1 + bitsIn(byte & (byte - 1)))

/** Linear counting: the fuller a tally, the more repositories share a place. A full one tells nothing. */
const estimate = (tally: Tally): number => {
  const places = placesOf(tally)
  const free = places - tally.reduce((sum, byte) => sum + bitsIn(byte), 0)
  return places * Math.log(places / free)
}

const known = (estimated: number): number | null => (Number.isFinite(estimated) ? estimated : null)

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
    (sum, chosen) => sum + (chosen.length % 2 === 1 ? 1 : -1) * estimate(chosen.reduce(either)),
    0,
  )

const repositories = (tally: Tally): number | null => known(estimate(tally))

/** The fewest places that at most half fill with this many repositories: fewer hide them better. */
const placesFor = (expected: number): number => {
  const room = expected / -Math.log(1 - FULLEST)
  const places = 2 ** Math.ceil(Math.log2(Math.max(room, FEWEST_PLACES)))

  return Math.min(places, SharedNumber.last)
}

/** How many repositories it takes on average to fill a tally, one by one. */
const toFill = (places: number): number => places * Math.log(places)

export const Tally = {
  of,

  /** The tally with this number in it: the same one, when somebody has that place already. */
  add,

  /** How many repositories there were, or null when the tally is full and cannot tell. */
  repositories,

  /**
   * How many repositories were seen in every one of these months: in two of them for who stayed, in
   * three for who came three months in a row. Null when a month is too full to tell.
   */
  inEvery: (months: readonly Tally[]): number | null => known(inEvery(months)),

  /** How many repositories came and how many went between two months, or null when one is too full. */
  moves: (before: Tally, after: Tally): Moves | null => {
    const stayed = known(inEvery([before, after]))
    if (stayed === null) return null

    const smallest = Math.min(before.length, after.length)
    const onlyIn = (month: Tally): number => estimate(foldTo(smallest, month)) - stayed
    return { onboarded: onlyIn(after), offboarded: onlyIn(before) }
  },

  placesFor,

  /** The places for a month, by the crowd of the month before it. */
  placesAfter: (before: Tally): number =>
    placesFor(repositories(before) ?? toFill(placesOf(before))),
} as const
