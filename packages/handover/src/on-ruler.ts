import { Budget, type Measured } from '@reflex/measuring'

/** How near something is to its budget, where 1 is the budget itself and more is over it, whichever way is good. */
export type OnRuler = {
  readonly is: number
  /** Whether no more is known than that it is less. */
  readonly isBound: boolean
}

export const OnRuler = {
  /** Null where nobody said what is allowed. */
  of: (measured: Measured, budget: Budget | null): OnRuler | null =>
    budget && {
      is: Budget.share(budget, measured),
      isBound: !('is' in measured) && Budget.isOver(budget, measured) !== true,
    },
} as const
