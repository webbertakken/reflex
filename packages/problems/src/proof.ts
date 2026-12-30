/**
 * How often versions ran, and for how long. How long goes for a server alone, where an error may
 * come in no run at all: from a job, or from another process.
 */
export type Ran = { readonly runs: number; readonly during?: number }

/** What was counted of a problem, from its first error on, in the versions without its repair. */
export type Counted = Ran & {
  readonly errors: number
  /** The longest that none came before another one did, where that ever was. */
  readonly pause?: number
}

/** A proof is wrong once in so many times. */
const WRONG_ONCE_IN = 20

/** So few errors tell so little of how often they come that each hour more moves the proof by days. */
const FEW = 4

/** The first error only starts the clock: those after it tell how often the error comes. */
const afterTheFirst = ({ errors }: Counted): number => Math.max(errors - 1, 0)

/** Every error came in a run, also in one that was never told. */
const runsOf = ({ errors, runs }: Counted): number => Math.max(errors, runs, 1)

/** How many times as much as before it ran since then: by the runs or by the hours, whichever says less. */
const timesBefore = (before: Counted, since: Ran): number =>
  Math.min(
    since.runs / runsOf(before),
    before.during === undefined || since.during === undefined
      ? Infinity
      : since.during / before.during,
  )

/** How many times as much as before proves it. The fewer errors came, the less is known of how often they come. */
const timesNeeded = (before: Counted): number => WRONG_ONCE_IN ** (1 / afterTheFirst(before)) - 1

/** For how long it has to run without the error, and 0 where no hours are known. */
const lastsNeeded = (before: Counted): number =>
  before.during === undefined ? 0 : Math.max(before.during * timesNeeded(before), before.pause ?? 0)

/** Errors that do not come prove a repair: docs/research/proof.md has the working-out. */
export const Proof = {
  /** How many errors were to be expected since the repair, had it done nothing. */
  expected: (before: Counted, since: Ran): number =>
    afterTheFirst(before) * timesBefore(before, since),

  /** How much of the proof is there, from 0 to 1 and beyond. */
  share: (before: Counted, since: Ran): number =>
    Math.min(
      since.runs / Proof.runsNeeded(before),
      before.during === undefined || since.during === undefined
        ? Infinity
        : since.during / lastsNeeded(before),
    ),

  /** How many runs without the error prove its repair; after a single one, no number will do. */
  runsNeeded: (before: Counted): number => runsOf(before) * timesNeeded(before),

  lastsNeeded,

  /** Whether errors that came more than once came too seldom to say when a repair of them is proven. */
  isUnforeseen: ({ errors }: Pick<Counted, 'errors'>): boolean => errors > 1 && errors < FEW,

  /** When a repair is proven, if it goes on running as it did since then; null when nobody can say. */
  provenAt: (
    {
      runs,
      needed,
      since,
      lasts = 0,
      isUnforeseen = false,
    }: {
      runs: number
      needed: number
      since: number
      lasts?: number
      isUnforeseen?: boolean
    },
    now: number,
  ): number | null =>
    Number.isFinite(needed) && !isUnforeseen
      ? since + Math.max(((now - since) * needed) / runs, lasts)
      : null,
} as const
