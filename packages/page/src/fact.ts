import type { FactPage } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

/** What a fact says for itself, on a page of its own or in place on another. */
export const factOf = ({ address, how, stands, said, choices }: FactPage): Html => {
  const isAsking = choices.some(({ isPick }) => isPick)
  return html`<article>
    <p>${how}</p>
    ${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`} ${said && markedOf(said)}
    ${
      choices.length > 0 &&
      formsOf(choices, { to: `/${address}`, first: isAsking ? 'first' : '', next: '' })
    }
  </article>`
}
