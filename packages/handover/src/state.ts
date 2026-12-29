import type { ProblemNow } from '@reflex/ledger'
import { Problem } from '@reflex/problems'
import { InHand } from './in-hand.ts'
import { MeasuredWords } from './measured-words.ts'

const WORDS = {
  new: 'Repair it?',
  asking: 'Answer it?',
  back: 'Came back',
  waiting: 'Waiting',
  'in hand': 'In repair',
  repaired: 'Repaired',
  'being proven': 'Proving',
  proven: 'Solved',
  'only counted': 'Counted',
  'of its user': 'User error',
} as const

/** What a problem asks or tells before anything is read: docs/specs/004-interface-design/parts.md, "The state". */
export type State = keyof typeof WORDS

export const State = {
  of: ({ sentence, standing, task, measured }: ProblemNow): State => {
    if (!Problem.isMadeBy(sentence)) return 'of its user'
    if (MeasuredWords.endedByItself({ standing, measured })) return 'proven'
    return task !== null && InHand.isAsking(task) ? 'asking' : standing.state
  },

  word: (state: State): string => WORDS[state],
} as const
