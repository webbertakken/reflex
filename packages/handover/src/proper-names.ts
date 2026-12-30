/** Names that are not written as a path or a log line has them. */
const NAMES = [
  'API',
  'CSS',
  'GitHub',
  'HTML',
  'HTTP',
  'JSON',
  'JavaScript',
  'TypeScript',
  'URL',
  'YouTube',
]

const BY_LETTERS = new Map(NAMES.map((name) => [name.toLowerCase(), name]))

/** The same words, with each name as people write it, such as `GitHub` for `github`. */
export const withProperNames = (words: string): string =>
  words.replaceAll(/[a-z]+/gi, (word) => BY_LETTERS.get(word.toLowerCase()) ?? word)
