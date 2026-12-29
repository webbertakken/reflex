/** Whether something was over its budget in a round, and how fast its machine was beside the reference. */
export type OnMachine = { readonly isOver: boolean; readonly speed: number | null }

type Half = { readonly over: number; readonly of: number }

/** Chance explains it at most once in so many times. */
const WRONG_ONCE_IN = 20

/** With fewer rounds over than these no split of them says anything. */
const FEWEST = 3

/** In how many ways so many can be taken out of these. */
const ways = (of: number, taken: number): number =>
  Array.from({ length: taken }, (_, nth) => (of - nth) / (nth + 1)).reduce(
    (all, one) => all * one,
    1,
  )

/** How likely chance alone puts as many of them on the slower half, or more: the test of Fisher. */
const chanceOf = (slower: Half, faster: Half): number => {
  const [over, all] = [slower.over + faster.over, slower.of + faster.of]
  const most = Math.min(slower.of, over)
  return (
    Array.from({ length: most - slower.over + 1 }, (_, nth) => slower.over + nth)
      .map((there) => ways(slower.of, there) * ways(faster.of, over - there))
      .reduce((sum, one) => sum + one, 0) / ways(all, over)
  )
}

const halfOf = (rounds: readonly OnMachine[]): Half => ({
  over: rounds.filter(({ isOver }) => isOver).length,
  of: rounds.length,
})

/** docs/specs/015-measurements/measurements.md, "Its machine". */
export const Machine = {
  /** On which half of the machines it was over how often, or null when that is no more than chance. */
  explains: (
    rounds: readonly OnMachine[],
  ): { readonly slower: Half; readonly faster: Half } | null => {
    const known = rounds.flatMap(({ isOver, speed }) => (speed === null ? [] : [{ isOver, speed }]))
    const sorted = known.map(({ speed }) => speed).toSorted((one, other) => one - other)
    const middle = sorted[Math.floor(sorted.length / 2)] ?? 0
    // Machines are often as fast as each other, so the middle one goes to the half that is smaller.
    const isBelow = known.filter(({ speed }) => speed < middle).length
    const isAbove = known.filter(({ speed }) => speed > middle).length
    const isSlower = (speed: number): boolean =>
      speed < middle || (speed === middle && isBelow < isAbove)
    const slower = halfOf(known.filter(({ speed }) => isSlower(speed)))
    const faster = halfOf(known.filter(({ speed }) => !isSlower(speed)))

    const isTold =
      slower.over + faster.over >= FEWEST && chanceOf(slower, faster) * WRONG_ONCE_IN <= 1
    return isTold ? { slower, faster } : null
  },
} as const
