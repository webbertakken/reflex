import type { MeasurementListed, ProblemInNews, SpellKept } from '@reflex/ledger'
import { GroupOver } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredWords } from './measured-words.ts'
import { RoundsLine } from './rounds-line.ts'
import { Thing, type WholeThing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** A group that is over its budget, with the measurement that is furthest over. */
export type MeasuredLead = {
  readonly thing: WholeThing
  readonly worst: {
    readonly name: string
    readonly path: string
    /** The middle of the rounds since it began. */
    readonly is: string
    /** What it was before that, as in `under 50 ms before 9 December`, or null when nobody knows. */
    readonly was: string | null
    /** What is allowed now, or null where the makers took that away. */
    readonly budget: string | null
    readonly line: RoundsLine
  }
  readonly known: readonly Wording[]
}

/** One that is over its budget by its last rounds. */
type OverStill = MeasurementListed & { readonly standing: { readonly spell: SpellKept } }

const isOverStill = (one: MeasurementListed): one is OverStill => one.state === 'over'

const worstOf = (one: OverStill, clock: Clock): MeasuredLead['worst'] => {
  const { name, path, unit, lately, latest, standing } = one
  const before = standing.stretches.at(-2)
  return {
    name,
    path,
    is: Amount.of(MeasuredWords.during(one) ?? latest.measured, unit),
    was:
      before === undefined
        ? null
        : `${Amount.of(before.middle, unit)} before ${clock.moment(standing.spell.began.at)}`,
    budget: standing.budget && Amount.allowed(standing.budget, unit),
    line: RoundsLine.of(one, lately, clock),
  }
}

/** How many of them were over the last time that they were measured, where there are several. */
const overLast = (those: readonly OverStill[]): readonly Wording[] => {
  if (those.length === 1) return []
  const over = those.filter(({ standing }) => standing.isOverNow).length
  return over === 0
    ? [say`None of them was over in its last round.`]
    : [
        say`${capital(Count.inWords(over))} of them ${over === 1 ? 'was' : 'were'} over in the last round.`,
      ]
}

export const MeasuredLead = {
  /** What there is to say of the problem of a group, by those of its measurements that are over. */
  of: (
    project: string,
    problem: ProblemInNews,
    measurements: readonly MeasurementListed[],
    clock: Clock,
  ): readonly MeasuredLead[] => {
    const those = GroupOver.inOrder(
      measurements.filter(isOverStill).filter(({ group }) => group === problem.step),
      ({ standing }) => ({ times: standing.timesBudget, budget: standing.budget }),
    )
    return those.slice(0, 1).map((worst) => ({
      thing: Thing.whole({ project, problem }, clock),
      worst: worstOf(worst, clock),
      known: [...overLast(those), MeasuredKnown.proof(those.map(({ standing }) => standing.spell))],
    }))
  },
} as const
