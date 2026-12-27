/** A sentence that the project, or a tool it runs, may write in an error. */
export type KnownSentence = {
  /** Its words, with a blank for each word of somebody else, as in `can't load [file]`. */
  readonly words: string
  /** Whose the error is that says this: a user's own error makes no problem. */
  readonly owner: 'project' | 'user'
  /** The kind of its repair, such as "a file that is gone". */
  readonly repair?: string
  /** What it means in plain words, such as "The pictures of a page are gone." */
  readonly means?: string
}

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

export const KnownSentence = {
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

  /**
   * The sentence with exactly these words, or null when the project has none such: then the words
   * are a stranger's, and what holds them is refused.
   */
  of: (words: string, sentences: readonly KnownSentence[]): KnownSentence | null =>
    sentences.find((sentence) => sentence.words === words) ?? null,

  /**
   * What trust is given to. A sentence that names no kind of repair is a kind of its own; an
   * unknown error has none, so it is never trusted.
   */
  kindOfRepair: (sentence: KnownSentence | null): string | null =>
    sentence === null ? null : (sentence.repair ?? sentence.words),
} as const
