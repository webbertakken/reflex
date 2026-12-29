/** One of the ranges into which something falls, and how often it did. */
export type InRange = {
  /** Where it begins, which is where the one before it ends. */
  readonly from: number
  /** The most that it holds, or null of the last one, which holds all that is more. */
  readonly upTo: number | null
  readonly count: number
}

/** What a share of them took at most: a number, or more than that when nobody knows by how much. */
export type AtMost = { readonly value: number; readonly isOver: boolean }

/** With fewer than these nothing is said of them. */
const ENOUGH = 20
const ENOUGH_IN_A_DAY = 5

/** So much of all of them has to have moved, and by so many times what chance does. */
const MOVED = 0.05
const BEYOND_CHANCE = 3

const manyIn = (ranges: readonly InRange[]): number =>
  ranges.reduce((sum, { count }) => sum + count, 0)

/**
 * What a share of these took at most. Within a range they are taken to lie evenly, but for the first
 * one: nothing takes no time at all, so of that only its end is known.
 */
const atMost = (ranges: readonly InRange[], share: number): AtMost | null => {
  const wanted = share * manyIn(ranges)
  const there = ranges.filter(({ count }) => count > 0)
  const before = (nth: number): number => manyIn(there.slice(0, nth))
  const nth = there.findIndex(({ count }, at) => before(at) + count >= wanted)
  const its = there[nth]
  if (its === undefined) return null

  const { from, upTo, count } = its
  if (upTo === null) return { value: from, isOver: true }
  if (from === 0) return { value: upTo, isOver: false }
  return { value: from + ((wanted - before(nth)) / count) * (upTo - from), isOver: false }
}

/** How long something takes, known by the ranges into which it fell: docs/specs/006-counting/names.md. */
export const Ranges = {
  many: manyIn,

  /** Null of too few. */
  atMost: (ranges: readonly InRange[], share: number): AtMost | null =>
    manyIn(ranges) < ENOUGH ? null : atMost(ranges, share),

  /** The same of a single day, which needs fewer. */
  onDay: (ranges: readonly InRange[], share: number): AtMost | null =>
    manyIn(ranges) < ENOUGH_IN_A_DAY ? null : atMost(ranges, share),

  /**
   * Whether more or fewer of them stay within a bound than before, beyond chance: the bound up to
   * which it is good, or else the end of the range in which most of this share was before.
   */
  turned: (
    now: readonly InRange[],
    before: readonly InRange[],
    { good, share }: { readonly good: number | undefined; readonly share: number },
  ): 'slower' | 'faster' | null => {
    const [many, were] = [manyIn(now), manyIn(before)]
    const was = atMost(before, share)
    if (was === null || many < ENOUGH || were < ENOUGH) return null

    const ends = before.map(({ upTo }) => upTo ?? Infinity)
    const bound = good ?? Math.min(...ends.filter((end) => end >= was.value))
    const within = (ranges: readonly InRange[]): number =>
      manyIn(ranges.filter(({ upTo }) => upTo !== null && upTo <= bound))
    const both = (within(now) + within(before)) / (many + were)
    const moved = within(now) / many - within(before) / were
    const byChance = Math.sqrt(both * (1 - both) * (1 / many + 1 / were))
    if (Math.abs(moved) < MOVED || Math.abs(moved) < BEYOND_CHANCE * byChance) return null
    return moved < 0 ? 'slower' : 'faster'
  },
} as const
