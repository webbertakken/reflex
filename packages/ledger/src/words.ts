/** Whether each of these words is somewhere in a text, in any order and however it is written. */
export const hasAll = (text: string, words: readonly string[]): boolean => {
  const within = text.toLowerCase()
  return words.every((word) => within.includes(word.toLowerCase()))
}

/** Where a word stands in a name: it is all of it, begins it, begins a word of it, is within, or is not in it. */
const placeOf = (name: string, word: string): number => {
  if (name === word) return 0
  const at = name.indexOf(word)
  if (at <= 0) return at === 0 ? 1 : 4
  return /[\p{L}\d]/u.test(name.charAt(at - 1)) ? 3 : 2
}

/** How far a name is from what these words mean, where 0 is that very name. */
export const farFrom = (name: string, words: readonly string[]): number =>
  Math.max(0, ...words.map((word) => placeOf(name.toLowerCase(), word.toLowerCase())))
