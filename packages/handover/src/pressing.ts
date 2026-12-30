import type { ProblemInNews } from '@reflex/ledger'
import { Met } from '@reflex/problems'
import { InHand } from './in-hand.ts'

type GoingOn = Pick<ProblemInNews, 'rate' | 'harm' | 'sentence' | 'versions' | 'isOutsideRuns'>

/**
 * What needs a person now, by one rule for every page. The first page has it under Decide and in its
 * headline, and it alone has a bright button. Everything else that asks something can wait:
 * docs/specs/004-interface-design/parts.md, "A thing to decide".
 */
export const Pressing = {
  /** Whether it goes on, and for more than a very few. */
  goesOn: (problem: GoingOn): boolean => problem.rate.goesOn && !Met.isByFew(problem),

  /** A problem that goes on, or whose agent stands still until somebody answers. */
  problem: (problem: GoingOn & Pick<ProblemInNews, 'task'>): boolean =>
    Pressing.goesOn(problem) || (problem.task !== null && InHand.isAsking(problem.task)),
} as const
