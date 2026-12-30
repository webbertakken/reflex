import type { ProblemInNews } from '@reflex/ledger'
import { Proof } from '@reflex/problems'
import { Clock } from './clock.ts'
import { State } from './state.ts'

const HOUR = 3_600_000

/** How long nothing may come until a repair is proven, if it is used as it is now. */
const proofLasts = ({ errors, first, pause = 0 }: ProblemInNews, now: number): number =>
  Proof.lastsNeeded({ errors, runs: 0, during: Math.max(now - first, HOUR), pause })

const proofOf = (problem: ProblemInNews, now: number): string => {
  if (problem.measured) return 'Enough rounds within the budget prove it.'
  // Errors that stopped before a repair stay away with or without it.
  if (State.stopped(problem)) return 'It stopped already, so no count can prove that repair.'
  if (Proof.isUnforeseen(problem)) return 'It came too seldom to say how long its proof takes.'
  const lasts = proofLasts(problem, now)
  return Number.isFinite(lasts)
    ? `It is proven after about ${Clock.span(lasts)} in use without an error.`
    : 'It came only once, so no count can prove it: if it comes back, it asks again.'
}

/** What comes of it when a person lets an agent repair a problem: docs/specs/004-interface-design/parts.md, "A choice". */
export const Go = {
  brings: (problem: ProblemInNews, now: number): string =>
    `The next agent that is free repairs it, or asks you. ${proofOf(problem, now)}`,
} as const
