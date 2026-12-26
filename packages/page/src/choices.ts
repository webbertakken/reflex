import type { Asked, Choice, Said } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'

/** Words that Reflex did not count, with who said them. */
export const saidOf = ({ words, by, at }: Said): Html =>
  html`<q>${words}</q> <span class="faint">said by ${by}, ${at}</span>`

/** The same with its mark, where nothing else says how it is known. */
export const markedOf = (said: Said): Html =>
  html`<p class="said">${markOf('said')}<span>${saidOf(said)}</span></p>`

const fieldsOf = (asks: Asked): Html[] =>
  Object.entries(asks).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}" />`,
  )

/** What can be done, each a form that works without a script as well. */
export const formsOf = (
  choices: readonly Choice[],
  {
    to,
    first,
    next,
    more,
  }: {
    readonly to: string
    readonly first: 'first' | ''
    readonly next: string
    /** What stands beside them. */
    readonly more?: Html | false
  },
): Html => {
  const drawn = choices.map((choice, nth) => {
    if (choice.asks === null) return html`<a class="later" href="#${next}">${choice.says}</a>`

    const look = nth === 0 ? `choice ${first}`.trim() : 'choice'
    const pick = choice.isPick && html`<span class="pick">what the agent would do</span>`
    return html`<form method="post" action="${to}">
      ${fieldsOf(choice.asks)}<button class="${look}">${choice.says}</button>${pick}
    </form>`
  })
  return html`<div class="choices">${drawn}${more}</div>`
}
