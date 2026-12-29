import type { FactPage } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'
import { storyOf } from './story.ts'

/** What came of asking an agent, and what a person can do about that. */
export const askedOf = ({ address, stands, said, choices, done }: FactPage): Html => {
  const isAsking = choices.some(({ isPick }) => isPick)
  return html`${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
  ${said && markedOf(said)}
  ${
    choices.length > 0 &&
    formsOf(choices, { to: `/${address}`, first: isAsking ? 'first' : '', next: '' })
  }
  ${
    done.length > 0 &&
    html`<details>
      <summary>What was done</summary>
      ${storyOf(done)}
    </details>`
  }`
}

/** What a fact says for itself, on a page of its own or in place on another. */
export const factOf = (page: FactPage): Html =>
  html`<article>
    <p>${page.how}</p>
    ${askedOf(page)}
  </article>`
