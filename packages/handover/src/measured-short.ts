import type { MeasuredCounts } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { say, type Part, type Wording } from './wording.ts'

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const isOrAre = (count: number): string => (count === 1 ? 'is' : 'are')

/** What is measured, in a sentence: docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredShort = {
  /** As in `Five of 38 are over budget, and four got worse within it.`, or with a noun after the number. */
  says: ({ all, budgets, over, worse: got, isWorseWithin }: MeasuredCounts, noun = ''): Wording => {
    const more =
      got === 0
        ? say``
        : say`, and ${Count.inWords(got)} got worse${isWorseWithin ? ' within it' : ''}`
    if (budgets === 0) {
      return say`${capital(Count.ofInWords(all, 'measurement'))} without a budget${more}.`
    }
    const them = noun === '' ? Count.inWords(budgets) : Count.ofInWords(budgets, noun)
    if (over === 0) return say`None of ${them} is over budget${more}.`
    return say`${capital(Count.inWords(over))} of ${them} ${worse(`${isOrAre(over)} over budget`)}${more}.`
  },

  /** As in `5 of 38 over` and `24 within`. */
  count: ({ all, budgets, over }: MeasuredCounts): string => {
    if (budgets === 0) return `${Count.inDigits(all)} without a budget`
    return over === 0
      ? `${Count.inDigits(budgets)} within`
      : `${Count.inDigits(over)} of ${Count.inDigits(budgets)} over`
  },
} as const
