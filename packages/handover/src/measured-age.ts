const DAY = 86_400_000

/** Fewer rounds than this have no pace. */
const PACED = 3

/** So long without a round is old where there is no pace, so many times its pace where there is one, and never sooner than that. */
const [OLD, TIMES, SOONEST] = [14 * DAY, 4, 3 * DAY]

type Rounds = {
  readonly many: number
  readonly since: number
  readonly last: { readonly at: number }
}

export const MeasuredAge = {
  /** Whether so long ago says nothing of today any more: docs/specs/015-measurements/measurements.md, "How old it is". */
  isOld: ({ many, since, last }: Rounds, now: number): boolean => {
    const pace = (last.at - since) / Math.max(1, many - 1)
    const longest = many < PACED ? OLD : Math.min(OLD, Math.max(SOONEST, TIMES * pace))
    return now - last.at > longest
  },
} as const
