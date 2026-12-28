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

export const KnownSentence = {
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
