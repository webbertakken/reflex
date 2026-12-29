import type { InRoundKept } from '@reflex/ledger'
import { Budget } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'

/** A round of one measurement, as a row. */
export type RoundTold = {
  readonly at: string
  readonly commit: string
  readonly is: string
  readonly isOver: boolean
  /** Whether it counts, which one of a commit that is not on the main branch does not. */
  readonly isPushed: boolean
  /** How fast its machine was beside the reference, or null when nobody knows. */
  readonly machine: string | null
  readonly link: string | null
}

const inPercent = (speed: number): string => `${Math.round(speed * 100)}%`

export const RoundTold = {
  /** How fast a machine is, as a share of the reference. */
  inPercent,

  of: (
    { at, commit, measured, budget, isPushed, speed, link }: InRoundKept,
    unit: string | null,
    clock: Clock,
  ): RoundTold => ({
    at: clock.moment(at),
    commit: Commits.short(commit),
    is: Amount.of(measured, unit),
    isOver: budget !== null && Budget.isOver(budget, measured) === true,
    isPushed,
    machine: speed === null ? null : inPercent(speed),
    link,
  }),
} as const
