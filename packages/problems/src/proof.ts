/** What was counted of a problem, from its first error on, in the versions without its repair. */
export type Counted = { readonly errors: number; readonly runs: number }

/** A proof is wrong once in so many times. */
const WRONG_ONCE_IN = 20

/** The first error only starts the clock: those after it tell how often the error comes. */
const afterTheFirst = ({ errors }: Counted): number => Math.max(errors - 1, 0)

/** Every error came in a run, also in one that was never told. */
const runsOf = ({ errors, runs }: Counted): number => Math.max(errors, runs, 1)

/** Errors that do not come prove a repair: docs/research/proof.md has the working-out. */
export const Proof = {
  /** How many errors were to be expected in the runs since the repair, had it done nothing. */
  expected: (before: Counted, runsSince: number): number =>
    (afterTheFirst(before) * runsSince) / runsOf(before),

  /**
   * How many runs without the error prove its repair. The fewer errors came before it, the less is
   * known of how often they come, and the more runs it takes; after a single one, no number will do.
   */
  runsNeeded: (before: Counted): number =>
    runsOf(before) * (WRONG_ONCE_IN ** (1 / afterTheFirst(before)) - 1),

  /** When a repair is proven, if it goes on running as it did since then; null when that is never. */
  provenAt: (
    { runs, needed, since }: { runs: number; needed: number; since: number },
    now: number,
  ): number | null => (Number.isFinite(needed) ? since + ((now - since) * needed) / runs : null),
} as const
