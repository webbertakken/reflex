/** Whether each of these words is somewhere in a text, in any order and however it is written. */
export const hasAll = (text: string, words: readonly string[]): boolean => {
  const within = text.toLowerCase()
  return words.every((word) => within.includes(word.toLowerCase()))
}
