import { Wording, type FactPage } from '@reflex/handover'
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
  ${choices.map(({ brings }) => brings !== undefined && html`<p class="quiet">${brings}</p>`)}
  ${
    done.length > 0 &&
    html`<details>
      <summary>What was done</summary>
      ${storyOf(done)}
    </details>`
  }`
}

/** The number of a fact stands large, wherever it is in its words. */
export const saidLarge = ({ says }: FactPage): Html => {
  const [before, number, ...after] = Wording.text(says).split(/(\d[\d,.½]*)/)
  return html`<h1 class="said-large">${before}<b>${number}</b>${after}</h1>`
}

/** What a fact says for itself, on a page of its own or in place on another. */
export const factOf = (page: FactPage): Html =>
  html`<article>
    <p>${page.how}</p>
    ${askedOf(page)}
  </article>`
