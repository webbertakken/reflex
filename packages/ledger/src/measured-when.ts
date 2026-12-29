import type { Budget, Move } from '@reflex/measuring'
import type { MeasurementKept, RoundOf } from './measurements.ts'

/** What somebody asks for at a measurement: docs/specs/015-measurements/measurements.md. */
export type MeasuredWish = 'budget' | 'repair' | 'why'

/** A move, with the rounds between which it was. */
export type MoveKept = Move & { readonly before: RoundOf; readonly began: RoundOf }

/** What was measured when somebody asked, for a move goes again and a budget changes. */
export type MeasuredWhen = Pick<MeasurementKept, 'group' | 'name' | 'unit'> &
  (
    | {
        readonly wants: 'budget' | 'repair'
        readonly budget: Budget
        /** The budget that would have held nearly all of the last rounds. */
        readonly wouldHold: Budget
        /** In how many of the last rounds it was over. */
        readonly over: number
        readonly of: number
      }
    | { readonly wants: 'why'; readonly budget: Budget | null; readonly move: MoveKept }
  )
