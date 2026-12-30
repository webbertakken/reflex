import type { FaultShown, FaultState, WhyState } from '@reflex/ledger'
import { FaultWords } from '@reflex/lines'
import { Handover } from './handover.ts'
import { LinePieces } from './line-pieces.ts'
import { State } from './state.ts'
import { Wording } from './wording.ts'

/** The words of a fault, and which of them differ from line to line. */
export type FaultSaid = ReturnType<typeof FaultWords.parts>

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

/** What an agent makes of it says more than that it came. */
const LOOKED = {
  asking: 'Waits for you',
  answered: 'Answered',
  'in hand': 'Looked into',
  waiting: 'Looked into',
} as const satisfies Record<WhyState, string>

/** What somebody decided, or what came after an answer, goes before what an agent said. */
const isPast = (state: FaultState, looked: WhyState): boolean =>
  state === 'resolved' || state === 'ignored' || (state === 'came back' && looked === 'answered')

/** How a fault stands: docs/specs/011-logs/faults.md, "A fault and a problem". */
export const FaultStanding = {
  /** In a word, which is that of its problem where it is one. */
  word: ({ state, problem, looked }: Pick<FaultShown, 'state' | 'problem' | 'looked'>): string => {
    if (problem !== null) return State.word(State.of(problem))
    return looked === null || isPast(state, looked) ? WORDS[state] : LOOKED[looked]
  },

  /** Its words with what stood in each blank when it last came, for that says at once what they mean. */
  said: ({ words, row }: Pick<FaultShown, 'words' | 'row'>): FaultSaid =>
    FaultWords.filled(words, row).map(({ text, isBlank }) => ({
      text: isBlank ? LinePieces.short(text) : text,
      isBlank,
    })),

  inText: (said: FaultSaid): string => said.map(({ text }) => text).join(''),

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
