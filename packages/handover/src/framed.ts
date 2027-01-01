/** Longer than any row of its kind in the words, so that nothing in there can end it. */
const fenceFor = (words: string): string => {
  const longest = Math.max(0, ...[...words.matchAll(/~+/g)].map(([row]) => row.length))
  return '~'.repeat(Math.max(4, longest + 1))
}

/** What somebody else wrote, in a frame that says whose it is. */
export const framed = (whose: string, words: string): readonly string[] => {
  const fence = fenceFor(words)
  return [`${fence}text ${whose}`, words, fence]
}
