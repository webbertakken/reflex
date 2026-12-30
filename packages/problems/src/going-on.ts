import { Silence, type Came } from './silence.ts'

/** So many errors in a day are more than a slip. */
const FEW = 3

/** Errors of which the next one is due within so long go on, and rarer ones only happen. */
const SOON = 6 * 3_600_000

/** Whether errors go on, and so need somebody now: docs/specs/007-problems/problems.md, "What goes on". */
export const GoingOn = {
  is: (inADay: number, rate: Came): boolean =>
    inADay >= FEW && (rate.errors / rate.during) * SOON >= 1 && !Silence.isBeyondChance(rate),
} as const
