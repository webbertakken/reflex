import { Measured } from './measured.ts'

/** Rounds in a row between which nothing moved. */
export type Stretch = {
  readonly from: number
  readonly to: number
  readonly middle: Measured
}

const FEWEST = 3

/** What moved by less than this is not worth a word. */
const LEAST_TIMES = 1.1

/** Chance alone splits them as clearly at most once in a hundred times. */
const MIXED = 999
const AS_CLEAR = 10

const ALMOST = 1e-9

/** The place of each in the order of all of them. Those that are the same share one. */
const ranksOf = (all: readonly Measured[]): readonly number[] => {
  const sorted = all.toSorted(Measured.inOrder)
  return all.map((one) => {
    const first = sorted.findIndex((other) => Measured.inOrder(other, one) === 0)
    const last = sorted.findLastIndex((other) => Measured.inOrder(other, one) === 0)
    return (first + last) / 2 + 1
  })
}

/**
 * How much some ranks differ before and after the place where they do most, counted in how far chance
 * goes for so many on each side: the test of Mann and Whitney at every place.
 */
const clearnessFor = (ranks: readonly number[]): ((mixed: readonly number[]) => number) => {
  const many = ranks.length
  const mean = (many + 1) / 2
  const spread = ranks.reduce((all, rank) => all + (rank - mean) ** 2, 0) / (many * (many - 1))

  return (mixed) => {
    let clearest = 0
    let apart = 0
    for (const [nth, rank] of mixed.entries()) {
      if (nth >= FEWEST && nth <= many - FEWEST) {
        clearest = Math.max(clearest, Math.abs(apart) / Math.sqrt(nth * (many - nth) * spread))
      }
      apart += rank - mean
    }
    return clearest
  }
}

/** The same numbers each time, so that a page says today what it said a moment ago. */
const dice = (seed: number): (() => number) => {
  let last = seed
  return () => {
    last = (last * 1_664_525 + 1_013_904_223) % 2 ** 32
    return last / 2 ** 32
  }
}

/** Whether they are split as clearly when their order means nothing. */
const isByChance = (
  ranks: readonly number[],
  clearestOf: (mixed: readonly number[]) => number,
): boolean => {
  const clear = clearestOf(ranks)
  const throwIt = dice(ranks.length)
  const mixed = [...ranks]
  let asClear = 1
  for (let time = 0; time < MIXED && asClear <= AS_CLEAR; time += 1) {
    for (let last = mixed.length - 1; last > 0; last -= 1) {
      const other = Math.floor(throwIt() * (last + 1))
      ;[mixed[last], mixed[other]] = [Number(mixed[other]), Number(mixed[last])]
    }
    if (clearestOf(mixed) >= clear - ALMOST) asClear += 1
  }
  return asClear > AS_CLEAR
}

/** docs/specs/015-measurements/measurements.md, "When it moved". */
type Times = (one: Measured, other: Measured) => number

/**
 * How many times the one is the other, and the same both ways. Nothing at all counts as half of the
 * least that was measured, for no number is so many times nought.
 */
const timesAmong = (all: readonly Measured[]): Times => {
  const some = all.map(Measured.bound).filter((bound) => bound > 0)
  const least = some.length === 0 ? 1 : Math.min(...some) / 2
  return (one, other) => {
    const [is, was] = [Measured.bound(one) || least, Measured.bound(other) || least]
    return Math.max(is / was, was / is)
  }
}

const middleOf = (numbers: readonly number[]): number =>
  Number(numbers.toSorted((one, other) => one - other)[Math.floor(numbers.length / 2)])

const stepsOf = (all: readonly Measured[], times: Times): readonly number[] =>
  all.flatMap((one, nth) => all.slice(nth + 1, nth + 2).map((next) => times(one, next)))

/** How far those on each side are from their middle one. */
const awayFromMiddle = (all: readonly Measured[], times: Times): number => {
  const its = Measured.middle(all)
  return all.reduce((sum, one) => sum + Math.log(times(one, its)), 0)
}

/** Where each side is nearest to its own middle one. An order alone does not tell the last of the old from the first of the new. */
const splitOf = (all: readonly Measured[], times: Times): number =>
  Array.from({ length: all.length - 2 * FEWEST + 1 }, (_, nth) => nth + FEWEST)
    .map((at) => ({
      at,
      away: awayFromMiddle(all.slice(0, at), times) + awayFromMiddle(all.slice(at), times),
    }))
    .reduce((best, one) => (one.away < best.away - ALMOST ? one : best)).at

const movedAt = (all: readonly Measured[], times: Times): number | null => {
  if (all.length < 2 * FEWEST) return null

  const ranks = ranksOf(all)
  const clearestOf = clearnessFor(ranks)
  const at = splitOf(all, times)
  const [before, after] = [all.slice(0, at), all.slice(at)]

  const swing = middleOf([...stepsOf(before, times), ...stepsOf(after, times)])
  const far = times(Measured.middle(before), Measured.middle(after))
  const isFar = far > Math.max(LEAST_TIMES, swing)
  return isFar && !isByChance(ranks, clearestOf) ? at : null
}

const stretchesOf = (all: readonly Measured[], times: Times, first: number): readonly Stretch[] => {
  const at = movedAt(all, times)
  if (at === null)
    return [{ from: first, to: first + all.length - 1, middle: Measured.middle(all) }]
  return [
    ...stretchesOf(all.slice(0, at), times, first),
    ...stretchesOf(all.slice(at), times, first + at),
  ]
}

/** docs/specs/015-measurements/measurements.md, "When it moved". */
export const Moves = {
  /** So many rounds stand on each side of a move at least. */
  fewest: FEWEST,

  /** How far it usually goes from one round to the next, in times, or null of a single one. */
  swing: (all: readonly Measured[]): number | null =>
    all.length < 2 ? null : middleOf(stepsOf(all, timesAmong(all))),

  /** The rounds in stretches, with a move between each two of them. */
  stretches: (all: readonly Measured[]): readonly Stretch[] =>
    all.length === 0 ? [] : stretchesOf(all, timesAmong(all), 0),
} as const
