/** Several words that a program writes as one, as in `beforeRoundSix` and `FourInARow`. */
const JOINED = /^[a-z\d]*(?:[A-Z][a-z\d]+|[AI](?=[A-Z][a-z]))+$/

/** Where the next of them begins. */
const NEXT = /(?<=[a-z\d])(?=[A-Z])|(?<=[AI])(?=[A-Z][a-z])/g

/** What is written so, and is one word. */
const NAMES = new Set([
  'DuckDuckGo',
  'GitHub',
  'JavaScript',
  'LinkedIn',
  'TikTok',
  'TypeScript',
  'WhatsApp',
  'YouTube',
])

export const JoinedWords = {
  /** As in `before round six` for `BeforeRoundSix`, and any other word as it is. */
  apart: (word: string): string =>
    JOINED.test(word) && word.search(NEXT) > 0 && !NAMES.has(word)
      ? word.replaceAll(NEXT, ' ').toLowerCase()
      : word,
} as const
