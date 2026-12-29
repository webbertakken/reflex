import { Measured, type Budget } from '@reflex/measuring'

const WHOLE = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const FEW = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 })

/** Whole from a hundred on, and in three figures below that. */
const inFigures = (value: number): string => (value >= 100 ? WHOLE : FEW).format(value)

const withUnit = (number: string, unit: string | null): string => {
  if (unit === null) return number
  return unit === '%' ? `${number}%` : `${number} ${unit}`
}

/** What no more is known of than a bound says so. */
const inWords = (measured: Measured): string => {
  const bound = inFigures(Measured.bound(measured))
  if ('is' in measured) return bound
  return 'under' in measured ? `under ${bound}` : `over ${bound}`
}

const allowed = (budget: Budget): string =>
  'atMost' in budget ? inFigures(budget.atMost) : `at least ${inFigures(budget.atLeast)}`

/** Values that somebody measured, as a person would say them. */
export const Amount = {
  /** As in `54 ms`, `under 50 ms` and `5%`. */
  of: (measured: Measured, unit: string | null): string => withUnit(inWords(measured), unit),

  /** As in `50 ms` and `at least 4,000 a second`. */
  allowed: (budget: Budget, unit: string | null): string => withUnit(allowed(budget), unit),

  /** As in `84 ms, was under 50 ms, of 100 ms`. */
  wasAndIs: (
    { is, was }: { readonly is: Measured; readonly was: Measured },
    budget: Budget | null,
    unit: string | null,
  ): string => {
    const its = budget === null ? [] : [`of ${Amount.allowed(budget, unit)}`]
    return [Amount.of(is, unit), `was ${Amount.of(was, unit)}`, ...its].join(', ')
  },

  /** As in `54 of 50 ms`, or without what is allowed when nobody said that. */
  beside: (measured: Measured, budget: Budget | null, unit: string | null): string =>
    withUnit(
      budget === null ? inWords(measured) : `${inWords(measured)} of ${allowed(budget)}`,
      unit,
    ),
} as const
