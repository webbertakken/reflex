import { html, type Html } from './html.ts'

/** A text in which the words that somebody looked for are marked. */
export const marked = (text: string, words: readonly string[]): Html => {
  const each = words.map((word) => RegExp.escape(word))
  if (each.length === 0) return html`${text}`
  return html`${text
    .split(new RegExp(`(${each.join('|')})`, 'i'))
    .map((part, nth) => (nth % 2 === 0 ? part : html`<mark>${part}</mark>`))}`
}
