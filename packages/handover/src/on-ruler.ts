import type { InRoundKept } from '@reflex/ledger'
import { Budget, type Measured } from '@reflex/measuring'

/** How near something is to its budget, where 1 is the budget itself and more is over it, whichever way is good. */
export type OnRuler = {
  readonly is: number
  /** Whether no more is known than that it is less. */
  readonly isBound: boolean
  /** Where the last rounds were that told a number, for how much it swings. */
  readonly rounds: readonly number[]
}

/** So many of the last rounds tell how it goes now. */
const LATELY = 20

const isKnown = (measured: Measured): boolean => 'is' in measured

export const OnRuler = {
  /** Null where nobody said what is allowed. */
  of: (
    measured: Measured,
    budget: Budget | null,
    lately: readonly Pick<InRoundKept, 'measured' | 'budget'>[],
  ): OnRuler | null =>
    budget && {
      is: Budget.share(budget, measured),
      isBound: !isKnown(measured) && Budget.isOver(budget, measured) !== true,
      rounds: lately
        .slice(-LATELY)
        .filter((round) => isKnown(round.measured) && Budget.isSame(round.budget, budget))
        .map((round) => Budget.share(budget, round.measured)),
    },
} as const
