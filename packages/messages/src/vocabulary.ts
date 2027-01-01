import type { EventList } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { fields, listOf, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const MOST = 5000

/** All that a project may tell. Whatever is not in it is refused. */
export type Vocabulary = {
  /** How the users of the project are counted. */
  readonly users: 'repositories' | 'visitors' | 'visits'
  readonly events: EventList
  readonly steps: readonly string[]
  /** What the project can run on: systems, browsers and tools. */
  readonly platforms: readonly string[]
  /** Each way in, with how many repositories its makers expect to come by it. */
  readonly ways: { readonly [way: string]: number }
  readonly sentences: readonly KnownSentence[]
}

const objectOf = <const Value extends v.GenericSchema>(value: Value) =>
  v.pipe(
    v.custom<object>(
      (sent) => typeof sent === 'object' && !Array.isArray(sent),
      'has to be an object',
    ),
    v.record(shortText, value, 'has to be an object'),
  )

const sentence = fields({
  words: shortText,
  owner: v.picklist(['project', 'user'], 'has to be project or user'),
  repair: v.exactOptional(shortText),
  means: v.exactOptional(shortText),
})

const vocabulary = fields({
  users: v.picklist(
    ['repositories', 'visitors', 'visits'],
    'has to be repositories, visitors or visits',
  ),
  events: v.optional(objectOf(objectOf(listOf(shortText, MOST))), {}),
  steps: v.optional(listOf(shortText, MOST), []),
  platforms: v.optional(listOf(shortText, MOST), []),
  ways: v.optional(
    objectOf(
      wholeNumber(1, Number.MAX_SAFE_INTEGER, 'has to be how many repositories are expected'),
    ),
    {},
  ),
  sentences: v.optional(listOf(sentence, MOST), []),
})

/** All that the makers may leave out. */
const WITHOUT: Omit<Vocabulary, 'users'> = {
  events: {},
  steps: [],
  platforms: [],
  ways: {},
  sentences: [],
}

const wasRead = (sent: unknown): sent is Pick<Vocabulary, 'users'> & Partial<Vocabulary> =>
  sent instanceof Object && 'users' in sent && typeof sent.users === 'string'

export const Vocabulary = {
  /** Whether a project with it can only tell that it ran. */
  isEmpty: ({ events, steps, sentences }: Vocabulary): boolean =>
    Object.keys(events).length + steps.length + sentences.length === 0,

  /**
   * The same of a text that was read before it was kept. A project reads it each time that somebody
   * asks it something after a pause, so no word of it is looked at again.
   */
  again: (text: string): Vocabulary => {
    const kept: unknown = JSON.parse(text)
    if (!wasRead(kept)) throw new Error('the vocabulary that is kept: users has to be there')
    return { ...WITHOUT, ...kept }
  },

  /** Reads what the makers of a project hand to Reflex. They wrote it, so any part may be named. */
  read: Reader.ofJson(vocabulary, () => true) satisfies (text: string) => Reading<Vocabulary>,
} as const
