import type { KnownSentence } from './known-sentence.ts'

const BLANK = /\[[a-z]+(?: [a-z]+)*\]/

const WORD = /[\p{L}\p{N}_]/u

/** The colours that a terminal shows and a log keeps. */
const COLOURS = new RegExp(`${String.fromCodePoint(27)}\\[[\\d;]*m`, 'g')

/** What stands around the blanks of a sentence, letter for letter. */
const partsOf = ({ words }: KnownSentence): string[] => words.split(BLANK)

/** The part that is the least likely to be found by chance; empty when a sentence is all blanks. */
const longestPart = (sentence: KnownSentence): string =>
  partsOf(sentence).reduce((longest, part) => (part.length > longest.length ? part : longest), '')

const literally = (text: string): string =>
  text.replaceAll(/[$()*+./?[\\\]^{|}-]/g, String.raw`\$&`)

/** Whether a word can begin or end here, for a sentence is never found inside a longer one. */
const isBetweenWords = (line: string, at: number): boolean =>
  !(WORD.test(line.charAt(at - 1)) && WORD.test(line.charAt(at)))

/**
 * Whether a line holds these parts in their order, with something in every blank between them. Each
 * part is taken where it first fits, which leaves the most room for the rest: so nothing is ever
 * read twice, and a line of any length costs no more than its length.
 */
const holds = (line: string, parts: readonly string[]): boolean => {
  let end = -1

  for (const [index, part] of parts.entries()) {
    const fits = (at: number) =>
      (index > 0 || isBetweenWords(line, at)) &&
      (index < parts.length - 1 || isBetweenWords(line, at + part.length))

    let at = line.indexOf(part, end + 1)
    while (at !== -1 && !fits(at)) at = line.indexOf(part, at + 1)
    if (at <= end) return false

    end = at + part.length
  }

  return true
}

/**
 * The lines that may hold one of these sentences. One expression looks for all of them at once, for
 * the log of a build can be 50 MB long.
 */
const linesToRead = (text: string, sentences: readonly KnownSentence[]): string[] => {
  const any = new RegExp(
    sentences.map((sentence) => literally(longestPart(sentence))).join('|'),
    'g',
  )
  const lines: string[] = []

  for (let hit = any.exec(text); hit !== null; hit = any.exec(text)) {
    const start = text.lastIndexOf('\n', hit.index) + 1
    const end = text.indexOf('\n', hit.index)
    const line = text.slice(start, end === -1 ? undefined : end)
    lines.push(line.trim())
    any.lastIndex = start + line.length + 1
  }

  return lines
}

/** Apart from `KnownSentence`, for each page of a site loads this and nothing that Reflex does with it. */
export const RecognisedSentence = {
  /**
   * The first of these sentences that an error holds, or null when it is unknown. It runs on the
   * machine where the error happened, and nothing else of the error may leave that machine.
   */
  in: (error: string, sentences: readonly KnownSentence[]): KnownSentence | null => {
    const speaking = sentences.filter((sentence) => longestPart(sentence) !== '')
    const lines = linesToRead(error.replaceAll(COLOURS, ''), speaking)
    const isThere = (sentence: KnownSentence): boolean => {
      const parts = partsOf(sentence)
      return lines.some((line) => holds(line, parts))
    }

    return speaking.find(isThere) ?? null
  },
} as const
