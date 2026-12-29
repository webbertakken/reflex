import type { KnownSentence } from './known-sentence.ts'
import { RecognisedSentence } from './recognised-sentence.ts'
import { literally, longestPart } from './sentence-parts.ts'

/** Recognises sentences in many short texts one after the other, of which few hold any. */
export const Recogniser = {
  of: (sentences: readonly KnownSentence[]): ((text: string) => KnownSentence | null) => {
    const speaking = sentences.filter((sentence) => longestPart(sentence) !== '')
    if (speaking.length === 0) return () => null

    const any = new RegExp(speaking.map((one) => literally(longestPart(one))).join('|'))
    return (text) => (any.test(text) ? RecognisedSentence.in(text, speaking) : null)
  },
} as const
