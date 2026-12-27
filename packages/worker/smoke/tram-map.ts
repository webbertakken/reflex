/** Raises an error that nothing catches, in another file than that of the page. */
export const breakOnTheMap = (words: string): void => {
  queueMicrotask(() => {
    throw new Error(words)
  })
}
