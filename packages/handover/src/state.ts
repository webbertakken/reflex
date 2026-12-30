import type { ProblemNow } from '@reflex/ledger'
import { Problem, Stopped, type Came, type Stop } from '@reflex/problems'
import { InHand } from './in-hand.ts'
import { MeasuredWords } from './measured-words.ts'

const WORDS = {
  new: 'Repair it?',
  stopped: 'Close it?',
  asking: 'Answer it?',
  back: 'Came back',
  waiting: 'Waiting',
  'in hand': 'In repair',
  repaired: 'Repaired',
  'being proven': 'Holding',
  proven: 'Solved',
  'only counted': 'Counted',
  closed: 'Closed',
  'of its user': 'Not ours',
} as const

/** What a problem asks or tells before anything is read: docs/specs/004-interface-design/parts.md, "The state". */
export type State = keyof typeof WORDS

/** A problem, and how often its errors come, where that is known. */
type About = ProblemNow & { readonly rate?: Came }

export const State = {
  /** How it stopped before anybody told of a repair that holds, or null when it asks for one. */
  stopped: ({ sentence, standing: { state }, measured, versions, rate }: About): Stop | null => {
    const isAsking = Problem.isMadeBy(sentence) && (state === 'new' || state === 'back')
    return isAsking && !measured && rate ? Stopped.of({ versions, rate }) : null
  },

  of: (problem: About): State => {
    const { sentence, standing, task, measured } = problem
    if (!Problem.isMadeBy(sentence)) return 'of its user'
    if (State.stopped(problem)) return 'stopped'
    if (MeasuredWords.endedByItself({ standing, measured })) return 'proven'
    return task !== null && InHand.isAsking(task) ? 'asking' : standing.state
  },

  word: (state: State): string => WORDS[state],
} as const
