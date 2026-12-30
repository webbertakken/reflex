import { Count } from './count.ts'
import { fact } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** Errors of the same hours or days, by whether their problem has its repair by now. */
export type OpenAndMended = {
  readonly open: number
  readonly mended: number
  /** When the last of the open ones came, as in `2½ hours ago`, where nothing beside it says so. */
  readonly last?: string | null
}

const mendedOf = (count: number): string => `${Count.inDigits(count)} of what is repaired by now`

/** How many errors came, by one rule for every page: docs/specs/004-interface-design/parts.md, "How many errors". */
export const ErrorsTold = {
  /**
   * What is open comes first, and beside it what is repaired by now, as in `2 errors, and 588 of what
   * is repaired by now`. Neither of them ever stands alone where both came.
   */
  of: ({ open, mended, last = null }: OpenAndMended): Wording => {
    if (open === 0 && mended === 0) return say`No error`
    if (open === 0)
      return say`${fact('errors', Count.of(mended, 'error'))} of what is repaired by now`
    const came = say`${fact('errors', Count.of(open, 'error'))}${last === null ? '' : `, the last one ${last}`}`
    return mended === 0 ? came : say`${came}, and ${mendedOf(mended)}`
  },
} as const
