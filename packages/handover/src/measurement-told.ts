import type { MeasurementListed, MeasurementNow } from '@reflex/ledger'
import { Measured, Standing, type Budget, type Move, type State } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** A measurement among others. */
export type MeasurementRow = {
  readonly name: string
  /** Its address, behind that of the page of all of them. */
  readonly path: string
  readonly state: State
  /** What it was last, beside what is allowed. */
  readonly is: string
  /** How it stands, in words. */
  readonly stands: string
  /** When that was, or null when the last round had it. */
  readonly at: string | null
}

/** How often one was over its budget. */
type Over = {
  readonly budget: Budget
  readonly over: number
  readonly of: number
  readonly unit: string | null
}

const STANDS = {
  over: 'over its budget',
  'too close': 'too close to tell',
  'over once': 'over once',
  worse: 'worse, within its budget',
  back: 'back within its budget',
  within: 'within its budget',
  kept: 'without a budget',
} as const satisfies Record<State, string>

/** What is measured in one of these takes longer, and everything else goes up. */
const OF_TIME: ReadonlySet<string | null> = new Set(['ns', 'µs', 'us', 'ms', 's', 'min', 'h'])

/** What one measurement is called and was, wherever it is told of. */
export const MeasurementTold = {
  nameOf: ({ group, name }: Pick<MeasurementNow, 'group' | 'name'>): string => `${group}, ${name}`,

  stands: ({ state, standing: { budget, isOverNow } }: MeasurementNow): string => {
    if (state === 'worse' && budget === null) return 'worse'
    // Fewer rounds within its budget came than would prove that it ended.
    return state === 'over' && !isOverNow ? 'over its budget until lately' : STANDS[state]
  },

  isTime: (unit: string | null): boolean => OF_TIME.has(unit),

  /** Whether it gets further within its budget by taking less long. */
  isFaster: (budget: Budget, unit: string | null): boolean =>
    'atMost' in budget && OF_TIME.has(unit),

  /** What it moved lately, where nothing about its budget is worth more words. */
  movedLately: ({ state, standing }: MeasurementNow, now: number): Move | null =>
    state === 'worse' || state === 'within' || state === 'kept'
      ? Standing.movedLately(standing, now)
      : null,

  /** As in `It was over its budget of 100 ms in 4 of the last 20 rounds.`. */
  wasOver: ({ budget, over, of, unit }: Over): Wording =>
    say`It was over its budget of ${Amount.allowed(budget, unit)} in ${Count.inDigits(over)} of the last ${Count.of(of, 'round')}.`,

  /** The same with the budget that would have held nearly all of them. */
  tooClose: (
    { wouldHold, ...over }: Omit<Over, 'unit'> & { readonly wouldHold: Budget },
    unit: string | null,
  ): Wording =>
    say`${MeasurementTold.wasOver({ ...over, unit })} ${capital(Amount.allowed(wouldHold, unit))} would hold 19 of 20 rounds.`,

  /** What a move did to it, as in `takes longer`. */
  went: ({ was, is }: Move, unit: string | null): string => {
    const isMore = Measured.inOrder(is, was) > 0
    if (OF_TIME.has(unit)) return isMore ? 'takes longer' : 'takes less long'
    return isMore ? 'went up' : 'went down'
  },

  row: (one: MeasurementListed, lastRound: number | null, clock: Clock): MeasurementRow => {
    const { name, path, state, unit, latest } = one
    return {
      name,
      path,
      state,
      is: Amount.beside(latest.measured, latest.budget, unit),
      stands: MeasurementTold.stands(one),
      at: latest.round === lastRound ? null : clock.moment(latest.at),
    }
  },
} as const
