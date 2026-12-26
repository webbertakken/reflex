import type { FactName, Wording, WordingPart } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** Where the page says how a fact is counted. */
export const howOf = (fact: FactName): string => `how-${fact.replaceAll(' ', '-')}`

/** Words in which each blank is a box that says what kind of word stood there. */
export const withBlanks = (words: string): Html =>
  html`${words
    .split(/(\[[^\]]+\])/)
    .map((part, at) =>
      at % 2 === 0
        ? part
        : html`<span class="blank"><span class="vh">blank, </span>${part.slice(1, -1)}</span>`,
    )}`

const inHtml = (part: WordingPart, canBePressed: boolean): Html | string => {
  if (part.is === 'you') return html`<span class="you">${part.text}</span>`
  if (part.is === 'version') return html`<code>${part.text}</code>`
  if (part.is === 'words') return withBlanks(part.text)

  return canBePressed
    ? html`<button type="button" class="fact" popovertarget="${howOf(part.fact)}">
        ${part.text}
      </button>`
    : html`<b>${part.text}</b>`
}

export const Sentence = {
  /** A sentence of which each number can be pressed. */
  of: (wording: Wording): Html => html`${wording.map((part) => inHtml(part, true))}`,

  /** The same sentence inside of something that is pressed as a whole. */
  plain: (wording: Wording): Html => html`${wording.map((part) => inHtml(part, false))}`,
} as const
