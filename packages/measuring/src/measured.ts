/** What a measurement was. Under and over say that no more is known than a bound. */
export type Measured =
  | { readonly is: number }
  | { readonly under: number }
  | { readonly over: number }

/** What the makers allow a measurement to be at most, or at least. */
export type Budget = { readonly atMost: number } | { readonly atLeast: number }

const boundOf = (measured: Measured): number => {
  if ('is' in measured) return measured.is
  return 'under' in measured ? measured.under : measured.over
}

/** Where it stands beside another with the same number: what is under that comes first. */
const sideOf = (measured: Measured): number => {
  if ('is' in measured) return 0
  return 'under' in measured ? -1 : 1
}

const inOrder = (one: Measured, other: Measured): number =>
  boundOf(one) - boundOf(other) || sideOf(one) - sideOf(other)

/** docs/specs/015-measurements/measurements.md, "A round". */
export const Measured = {
  /** The number that is known of it, whether it is that, or under or over it. */
  bound: boundOf,

  /** The lowest first. */
  inOrder,

  /** The middle one. Between two it lies halfway, or is the lower one when a bound is all that is known. */
  middle: (all: readonly Measured[]): Measured => {
    const sorted = all.toSorted(inOrder)
    const half = Math.floor(sorted.length / 2)
    const [lower, upper = lower] = sorted.slice(half - 1 + (sorted.length % 2), half + 1)
    if (lower === undefined || upper === undefined) throw new Error('nothing was measured')
    if (sorted.length % 2 === 1) return lower
    return 'is' in lower && 'is' in upper ? { is: (lower.is + upper.is) / 2 } : lower
  },
} as const

export const Budget = {
  allowed: (budget: Budget): number => ('atMost' in budget ? budget.atMost : budget.atLeast),

  /** Whether it is over its budget, or null when only a bound is known and that does not tell. */
  isOver: (budget: Budget, measured: Measured): boolean | null => {
    const bound = boundOf(measured)
    if ('atMost' in budget) {
      if ('under' in measured) return bound <= budget.atMost ? false : null
      if ('over' in measured) return bound >= budget.atMost ? true : null
      return bound > budget.atMost
    }
    if ('under' in measured) return bound <= budget.atLeast ? true : null
    if ('over' in measured) return bound >= budget.atLeast ? false : null
    return bound < budget.atLeast
  },

  /** How many times what it allows something is, where more than one is over it, whichever way is good. */
  share: (budget: Budget, measured: Measured): number => {
    const [is, allowed] = [boundOf(measured), Budget.allowed(budget)]
    const [part, whole] = 'atMost' in budget ? [is, allowed] : [allowed, is]
    if (whole === 0) return part === 0 ? 1 : Infinity
    return part / whole
  },

  isSame: (one: Budget | null, other: Budget | null): boolean =>
    JSON.stringify(one) === JSON.stringify(other),
} as const
