import type { MeasuredBriefly } from '@reflex/ledger'
import { Budget, type State } from '@reflex/measuring'

type Standed = MeasuredBriefly['each'][number]

/** What hurts most first. Of the last three there is nothing to say. */
const STATES = ['over', 'too close', 'over once', 'worse', 'back', 'within', 'kept'] as const

const rankOf = (state: State): number => STATES.indexOf(state)

/** How near it is to its budget by its last stretch, or beyond it from 1 on. */
const nearness = ({ standing: { budget, stretches } }: Standed): number =>
  budget === null
    ? 0
    : Math.max(...stretches.slice(-1).map(({ middle }) => Budget.share(budget, middle)))

/** Which of several measurements a word is about. */
export const LoudFirst = {
  is: ({ state }: Pick<Standed, 'state'>): boolean => rankOf(state) < rankOf('back'),

  /** By how they stand, and then by how far each is from its budget. */
  of: <One extends Standed>(those: readonly One[]): readonly One[] =>
    those.toSorted(
      (one, other) => rankOf(one.state) - rankOf(other.state) || nearness(other) - nearness(one),
    ),
} as const
