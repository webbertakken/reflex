import { Count } from './count.ts'
import { fact } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** Errors of the same hours or days, by whether their problem has its repair by now. */
export type OpenAndMended = { readonly open: number; readonly mended: number }

const mendedOf = (count: number): string => `${Count.inDigits(count)} of what is repaired by now`

/** How many errors came, by one rule for every page: docs/specs/004-interface-design/parts.md, "How many errors". */
export const ErrorsTold = {
  /**
   * What is open comes first, and beside it what is repaired by now, as in `2 errors, and 588 of what
   * is repaired by now`. Neither of them ever stands alone where both came.
   */
  of: ({ open, mended }: OpenAndMended): Wording => {
    if (open === 0 && mended === 0) return say`No error`
    if (mended === 0) return say`${fact('errors', Count.of(open, 'error'))}`
    return open === 0
      ? say`${fact('errors', Count.of(mended, 'error'))} of what is repaired by now`
      : say`${fact('errors', Count.of(open, 'error'))}, and ${mendedOf(mended)}`
  },
} as const
