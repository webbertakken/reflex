/** Longer words than this are more than a sentence can quote. */
const MOST_LETTERS = 100

const cut = (words: string): string => {
  if (words.length <= MOST_LETTERS) return words
  const room = words.slice(0, MOST_LETTERS)
  return `${room.replace(/\s+\S*$/, '').replace(/[\s,:;(]+$/, '')}…`
}

/** The first sentence of what a line says, or as much of it as a sentence can quote. */
export const saidShort = (words: string): string => {
  const [first = words] = /^.+?[.!?](?=\s)/.exec(words) ?? []
  return cut(first).replace(/\.$/, '')
}
