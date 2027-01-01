import { html, type Html } from './html.ts'

/** Code between backticks, what is bold between stars, and the address of a page. */
const MORE_THAN_WORDS = /(`[^`\n]+`|\*\*[^*\n]+\*\*|https?:\/\/[^\s<>"'`)\]]*[^\s<>"'`)\].,;:!?])/

const drawn = (part: string): Html | string => {
  if (part.startsWith('`')) return html`<code>${part.slice(1, -1)}</code>`
  if (part.startsWith('**')) return html`<b>${part.slice(2, -2)}</b>`
  return html`<a href="${part}" rel="noreferrer nofollow">${part.replace(/^https?:\/\//, '')}</a>`
}

/** The words of a note as they were written: docs/specs/017-daybook/daybook.md, "A note". */
export const noteWords = (says: string): Html =>
  html`${says
    .split(/\n{2,}/)
    .map(
      (one) =>
        html`<p>
          ${one.split(MORE_THAN_WORDS).map((part, nth) => (nth % 2 === 0 ? part : drawn(part)))}
        </p>`,
    )}`
