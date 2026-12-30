import type { MeasuredCounts } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { say, type Part, type Wording } from './wording.ts'

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const isOrAre = (count: number): string => (count === 1 ? 'is' : 'are')

/** What is measured, in a sentence: docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredShort = {
  /** As in `Five of 38 measurements are over budget, and four got worse within it.`. */
  says: ({ all, budgets, over, worse: got, isWorseWithin }: MeasuredCounts): Wording => {
    const more =
      got === 0
        ? say``
        : say`, and ${Count.inWords(got)} got worse${isWorseWithin ? ' within it' : ''}`
    if (budgets === 0) {
      return say`${capital(Count.ofInWords(all, 'measurement'))} without a budget${more}.`
    }
    const them = Count.ofInWords(budgets, 'measurement')
    if (over === 0) return say`None of ${them} is over budget${more}.`
    return say`${capital(Count.inWords(over))} of ${them} ${worse(`${isOrAre(over)} over budget`)}${more}.`
  },
} as const
