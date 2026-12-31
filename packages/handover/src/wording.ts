import type { FactName } from './fact.ts'
import type { PartName } from './parts.ts'

/** A part of a sentence: plain words, or words that are more than that. */
export type Part =
  | { readonly is: 'words'; readonly text: string }
  /** What needs this person. */
  | { readonly is: 'you'; readonly text: string }
  /** What can wait, which stands on the same page. */
  | { readonly is: 'can wait'; readonly text: string }
  /** The name of a project. */
  | { readonly is: 'name'; readonly text: string }
  /** What came of a change, by what the makers say is good. */
  | { readonly is: 'verdict'; readonly text: string; readonly verdict: 'worse' | 'better' }
  /** What must be copied to the letter. */
  | { readonly is: 'version'; readonly text: string }
  /** A project, whose page has more of the same part, its switch, or what was left out. */
  | {
      readonly is: 'project'
      readonly text: string
      readonly part: PartName | 'Autofix' | 'Left out'
    }
  | {
      readonly is: 'fact'
      readonly text: string
      readonly fact: FactName
      /** What its address ends in, where that is more than its name. */
      readonly at?: string
    }

/**
 * A sentence that is made once, for the page, for its text and to be read aloud, so that no reader
 * is told another number than the next.
 */
export type Wording = readonly Part[]

const isWording = (part: string | Part | Wording): part is Wording => Array.isArray(part)

/** Makes a sentence of plain words, parts and other sentences, in the order in which they stand. */
export const say = (
  words: TemplateStringsArray,
  ...between: (string | Part | Wording)[]
): Wording => {
  const parts = words.flatMap((text, index): readonly (string | Part)[] => {
    const next = between[index]
    if (next === undefined) return [text]
    return isWording(next) ? [text, ...next] : [text, next]
  })

  return parts.reduce<Part[]>((sentence, part) => {
    if (typeof part !== 'string') return [...sentence, part]
    if (part === '') return sentence

    const last = sentence.at(-1)
    return last?.is === 'words'
      ? [...sentence.slice(0, -1), { is: 'words', text: last.text + part }]
      : [...sentence, { is: 'words', text: part }]
  }, [])
}

export const Wording = {
  /** The sentence as an agent reads it, and as it is read aloud. */
  text: (wording: Wording): string => wording.map(({ text }) => text).join(''),

  /** One sentence after the other, of those that there are. */
  after: (sentences: readonly (Wording | null)[]): Wording =>
    sentences
      .filter((one) => one !== null)
      .flatMap((one, nth): Wording => (nth === 0 ? one : say` ${one}`)),
} as const
