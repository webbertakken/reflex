export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** A name within a sentence, but for one in capitals such as `CI runs`. */
export const uncapital = (text: string): string =>
  text.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())
