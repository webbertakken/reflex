import type { FaultShown, FaultState } from '@reflex/ledger'
import { Handover } from './handover.ts'
import { State } from './state.ts'
import { Wording } from './wording.ts'

/** The problem that a fault is, as it is called everywhere. */
export type ProblemOfFault = {
  readonly number: number
  readonly says: string
  readonly to: string
}

const WORDS = {
  new: 'New',
  ongoing: 'Ongoing',
  resolved: 'Resolved',
  ignored: 'Ignored',
  'came back': 'Came back',
} as const satisfies Record<FaultState, string>

/** How a fault stands: docs/specs/011-logs/faults.md, "A fault and a problem". */
export const FaultStanding = {
  /** In a word, which is that of its problem where it is one. */
  word: ({ state, problem }: Pick<FaultShown, 'state' | 'problem'>): string =>
    problem === null ? WORDS[state] : State.word(State.of(problem)),

  /** Where it arose, or null where its words begin with that, or where it is what wrote it. */
  arose: ({ words, arose, sources }: Pick<FaultShown, 'words' | 'arose' | 'sources'>) =>
    words.startsWith(`[${arose}]`) || words.startsWith(arose) || arose === sources[0]?.name
      ? null
      : arose,

  problem: ({ problem }: Pick<FaultShown, 'problem'>, project: string): ProblemOfFault | null =>
    problem && {
      number: problem.number,
      says: Wording.text(Handover.heading(problem)),
      to: `/${project}/${problem.number}`,
    },
} as const
