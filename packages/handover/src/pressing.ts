import type { ProblemInNews } from '@reflex/ledger'
import { InHand } from './in-hand.ts'

/**
 * What needs a person now, by one rule for every page. The first page has it under Decide and in its
 * headline, and it alone has a bright button. Everything else that asks something can wait:
 * docs/specs/004-interface-design/parts.md, "A thing to decide".
 */
export const Pressing = {
  /** A problem that goes on, or whose agent stands still until somebody answers. */
  problem: ({ rate, task }: Pick<ProblemInNews, 'rate' | 'task'>): boolean =>
    rate.goesOn || (task !== null && InHand.isAsking(task)),
} as const
