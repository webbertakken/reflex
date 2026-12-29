const MOST = 300

/** What changes from one line to the next. The order counts: a moment is made of numbers. */
const BLANKS: readonly (readonly [RegExp, string])[] = [
  [/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g, '<ts>'],
  [/\b[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\b/gi, '<uuid>'],
  // The link of a message of Svelte is all that it says, and tells one from the other.
  [/\b(?!https:\/\/svelte\.dev\/e\/)[a-z][\d+.a-z-]*:\/\/[^\s"'<>]+/gi, '<url>'],
  // With its question, so that one address is one fault.
  [/(?<![\w:<>]|:\/)(?:~|\.{1,2})?\/[\w.@+-]+(?:\/[\w.@+-]*)*(?:\?[^\s"'<>]*)?/g, '<path>'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '<ip>'],
  [/\b0x[\da-f]+\b/gi, '<hex>'],
  [/\b(?=[\da-f]*\d)(?=[\da-f]*[a-f])[\da-f]{7,}\b/gi, '<hex>'],
  [/"(?:[^"\\]|\\.)*"/g, '<str>'],
  // Without a space inside, or an apostrophe would find the next one.
  [/'(?!<)[^\s']+'/g, '<str>'],
  [/\b\d+(?:\.\d+)?(?:ms|s|m|h|%|[KMGT]i?B|B)?(?!\w)/g, '<num>'],
]

/** What stands for a part of a line that changes, wherever the words of a fault are shown. */
const BLANK = /(<(?:ts|uuid|url|path|ip|hex|str|num|redacted)>)/

/** The words of a fault: docs/specs/011-logs/faults.md, "Its words". */
export const FaultWords = {
  of: (row: string): string =>
    BLANKS.reduce((words, [changing, blank]) => words.replace(changing, blank), row)
      .slice(0, MOST)
      .trimEnd(),

  /** Its words and its blanks, one after the other. */
  parts: (words: string): readonly { readonly text: string; readonly isBlank: boolean }[] =>
    words
      .split(BLANK)
      .map((text, at) => ({ text, isBlank: at % 2 === 1 }))
      .filter(({ text }) => text !== ''),
} as const
