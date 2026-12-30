import { Wording, type FactPage, type Said } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { Sentence } from './sentence.ts'
import { storyOf } from './story.ts'

/** What can be done, with what comes of each beside it. */
const choicesOf = ({ address, choices }: FactPage): Html | false =>
  choices.length > 0 &&
  html`${formsOf(choices, {
    to: `/${address}`,
    first: choices.some(({ isPick }) => isPick) ? 'first' : '',
    next: '',
  })}
  ${choices.map(({ brings }) => brings !== undefined && html`<p class="quiet">${brings}</p>`)}`

/** What came of asking an agent, and what a person can do about that. */
export const askedOf = (page: FactPage): Html => {
  const { stands, said, done } = page
  return html`${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
  ${said && markedOf(said)} ${choicesOf(page)}
  ${
    done.length > 0 &&
    html`<details>
      <summary>What was done</summary>
      ${storyOf(done)}
    </details>`
  }`
}

/** The number of a fact stands large, wherever it is in its words, or in the question about it. */
export const saidLarge = ({ asks, says }: FactPage): Html => {
  const [before, number, ...after] = Wording.text(asks ?? says).split(/(\d[\d,.½]*)/)
  return html`<h1 class="said-large">${before}<b>${number}</b>${after}</h1>`
}

/** So long a first sentence is still read at a glance, in letters. */
const GLANCE = 200

/** The first sentence of an answer stands large, for whoever asked wants that first. */
const answerOf = ({ words, by, at }: Said): Html => {
  const [, first = '', rest = ''] = /^(.+?[.!?])(?:\s+(.*))?$/s.exec(words) ?? []
  const isShort = first !== '' && first.length <= GLANCE
  return html`<blockquote class="answer">
      ${isShort && html`<p class="gist"><q>${first}</q></p>`}
      ${(!isShort || rest !== '') && html`<p><q>${isShort ? rest : words}</q></p>`}
    </blockquote>
    <p class="said">${markOf('said')}<span class="faint">said by ${by}, ${at}</span></p>`
}

const partOf = (name: string, within: Html): Html =>
  html`<section>
    <h2>${name}</h2>
    ${within}
  </section>`

/** What a fact says for itself, on a page of its own or in place on another. An answer comes first. */
export const factOf = (page: FactPage): Html => {
  const { asks, stands, said, how, done } = page
  const isAsked = asks !== undefined
  const beside = [
    ...(done.length > 0 ? [partOf('What was done', storyOf(done))] : []),
    ...(isAsked ? [partOf('How it is counted', html`<p class="quiet">${how}</p>`)] : []),
  ]
  return html`<article class="of-fact">
    <div>
      ${isAsked ? said && answerOf(said) : html`<p>${how}</p>`}
      ${stands && html`<p class="${said ? 'quiet' : 'gist'}">${Sentence.plain(stands)}</p>`}
      ${choicesOf(page)}
    </div>
    ${beside.length > 0 && html`<div class="beside">${beside}</div>`}
  </article>`
}
