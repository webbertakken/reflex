import type { KnownSentence } from '@reflex/problems'
import type { Vocabulary } from './vocabulary.ts'

/** One word of a vocabulary, whatever list it is on. */
export type Word =
  | { readonly kind: 'event'; readonly word: readonly [string, string, string?] }
  | { readonly kind: 'step'; readonly word: string }
  | { readonly kind: 'platform'; readonly word: string }
  | { readonly kind: 'way'; readonly word: string; readonly expected: number }
  | { readonly kind: 'sentence'; readonly word: string; readonly sentence: KnownSentence }

type Changing = { -readonly [Field in keyof Vocabulary]: Vocabulary[Field] }

/** An action may have been told without a type before it had any, and an older version still does. */
const eventsWith = (
  events: Vocabulary['events'],
  [category, action, type]: readonly [string, string, string?],
): Vocabulary['events'] => {
  const types = events[category]?.[action]
  const added = type === undefined ? [] : [type]
  const all = types === undefined ? added : [...(types.length === 0 ? [''] : types), type ?? '']
  return { ...events, [category]: { ...events[category], [action]: all } }
}

/** The words of a vocabulary one by one, so that those of two can be held against each other. */
export const Words = {
  of: ({ events, steps, platforms, ways, sentences }: Vocabulary): readonly Word[] => [
    ...Object.entries(events).flatMap(([category, actions]) =>
      Object.entries(actions).flatMap(([action, types]): Word[] =>
        types.length === 0
          ? [{ kind: 'event', word: [category, action] }]
          : types.map((type) => ({ kind: 'event', word: [category, action, type] })),
      ),
    ),
    ...steps.map((word): Word => ({ kind: 'step', word })),
    ...platforms.map((word): Word => ({ kind: 'platform', word })),
    ...Object.entries(ways).map(([word, expected]): Word => ({ kind: 'way', word, expected })),
    ...sentences.map((sentence): Word => ({ kind: 'sentence', word: sentence.words, sentence })),
  ],

  /** What tells one from every other, also when what is said beside it changed. */
  keyOf: ({ kind, word }: Word): string => JSON.stringify([kind, word]),

  /** The vocabulary with these words as well. */
  addedTo: (vocabulary: Vocabulary, words: readonly Word[]): Vocabulary => {
    const all: Changing = { ...vocabulary }
    for (const one of words) {
      if (one.kind === 'event') all.events = eventsWith(all.events, one.word)
      else if (one.kind === 'step') all.steps = [...all.steps, one.word]
      else if (one.kind === 'platform') all.platforms = [...all.platforms, one.word]
      else if (one.kind === 'way') all.ways = { ...all.ways, [one.word]: one.expected }
      else all.sentences = [...all.sentences, one.sentence]
    }
    return all
  },
} as const
