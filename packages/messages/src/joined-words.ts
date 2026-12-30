/** Several words that a program writes as one, as in `beforeRoundSix` and `FourInARow`. */
const JOINED = /^[a-z\d]*(?:[A-Z][a-z\d]+|[AI](?=[A-Z][a-z]))+$/

/** Where the next of them begins. */
const NEXT = /(?<=[a-z\d])(?=[A-Z])|(?<=[AI])(?=[A-Z][a-z])/g

/** What is written so, and is one word. */
const NAMES = new Set([
  'Base64',
  'DuckDuckGo',
  'GitHub',
  'JavaScript',
  'LinkedIn',
  'TikTok',
  'TypeScript',
  'WhatsApp',
  'YouTube',
])

/** A word with a number behind it, as in `Days1`. A shorter one is a name, as `H1` and `Mp3` are. */
const NUMBERED = /^([A-Z][a-z]{3,})(\d+)$/

export const JoinedWords = {
  /** As in `before round six` for `BeforeRoundSix`, `days 2 to 7` for `Days2To7`, and any other word as it is. */
  apart: (word: string): string => {
    if (NAMES.has(word)) return word
    if (!JOINED.test(word) || word.search(NEXT) <= 0) return word.replace(NUMBERED, '$1 $2')
    return word
      .replaceAll(NEXT, ' ')
      .replaceAll(/\b([A-Za-z]{4,}|To|By)(\d+)/g, '$1 $2')
      .toLowerCase()
  },
} as const
