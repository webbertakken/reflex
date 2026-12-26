import type { EventList } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { fields, listOf, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const MOST = 5000

/** All that a product may tell. Whatever is not in it is refused. */
export type Vocabulary = {
  /** How the users of the product are counted. */
  readonly users: 'projects' | 'visitors' | 'visits'
  readonly events: EventList
  readonly steps: readonly string[]
  /** What the product can run on: systems, browsers and tools. */
  readonly platforms: readonly string[]
  /** Each way in, with how many projects its makers expect to come by it. */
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
  owner: v.picklist(['product', 'user'], 'has to be product or user'),
  repair: v.exactOptional(shortText),
  means: v.exactOptional(shortText),
})

const vocabulary = fields({
  users: v.picklist(['projects', 'visitors', 'visits'], 'has to be projects, visitors or visits'),
  events: v.optional(objectOf(objectOf(listOf(shortText, MOST))), {}),
  steps: v.optional(listOf(shortText, MOST), []),
  platforms: v.optional(listOf(shortText, MOST), []),
  ways: v.optional(
    objectOf(wholeNumber(1, Number.MAX_SAFE_INTEGER, 'has to be how many projects are expected')),
    {},
  ),
  sentences: v.optional(listOf(sentence, MOST), []),
})

export const Vocabulary = {
  /** Reads what the makers of a product hand to Reflex. They wrote it, so any part may be named. */
  read: Reader.ofJson(vocabulary, () => true) satisfies (text: string) => Reading<Vocabulary>,
} as const
