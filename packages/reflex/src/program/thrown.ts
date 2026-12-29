import { RecognisedSentence, type KnownSentence } from '@reflex/problems'

/** Errors that caused each other are seldom more, and one could be its own cause. */
const DEEPEST = 4

/** What was thrown in words, or none when it cannot be written. */
const written = (thrown: unknown): string => {
  try {
    return String(thrown)
  } catch {
    return ''
  }
}

const codeOf = (error: Error): string =>
  'code' in error && typeof error.code === 'string' ? error.code : ''

/**
 * All that an error says, with what it was caused by: Node hides why a connection failed in there.
 * It is only read on this machine, and no word of it is told but a known sentence.
 */
export const wordsOf = (thrown: unknown, deepest = DEEPEST): string => {
  if (!(thrown instanceof Error)) return written(thrown)
  const cause =
    thrown.cause === undefined || deepest === 1 ? '' : wordsOf(thrown.cause, deepest - 1)
  return [written(thrown), codeOf(thrown), cause].filter((words) => words !== '').join('\n')
}

/**
 * The known sentence of a vocabulary that an error says, or null when it is unknown. A program that
 * may not send hands this to one that may, for no other word of the error is in it.
 */
export const sentenceIn = (
  thrown: unknown,
  { sentences }: { readonly sentences: readonly KnownSentence[] },
): string | null => RecognisedSentence.in(wordsOf(thrown), sentences)?.words ?? null
