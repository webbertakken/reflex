import {
  Wording,
  type FactPage,
  type FirstPage,
  type Part,
  type Thing,
  type Usage,
} from '@reflex/handover'
import { formsOf, markedOf, saidOf } from './choices.ts'
import { dots } from './dots.ts'
import { factOf } from './fact.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { Sentence, withBlanks } from './sentence.ts'
import { shell, type Setting } from './shell.ts'

const DAY = 86_400_000

const EARLIER = [
  ['a day ago', DAY],
  ['a week ago', 7 * DAY],
  ['a month ago', 30 * DAY],
] as const

/** The same page, but asked for otherwise. */
const address = (asked: Setting['asked'], otherwise: Record<string, string>): string =>
  `/?${new URLSearchParams({ ...asked, ...otherwise })}`

/** Since when the page tells, and how to set that back. */
const sinceOf = ({ since, now }: FirstPage, asked: Setting['asked']): Html => {
  const earlier = EARLIER.map(([says, ago]) => {
    const from = new Date(now - ago).toISOString()
    return html`<li><a class="bar" href="${address(asked, { since: from })}">Since ${says}</a></li>`
  })

  return html`<details class="since">
    <summary class="bar box">${Wording.text(since).replace(/\.$/, '')}</summary>
    <ul>
      ${earlier}
      <li class="narrow">
        <a class="bar" href="${address(asked, { as: 'text' })}">As an agent reads it</a>
      </li>
    </ul>
  </details>`
}

/** What a thing is called by within its product: a problem, a fact, or trust in a kind of repair. */
const withinOf = ({ number, fact }: Thing): string => fact ?? String(number ?? 'trust')

const nameOf = (thing: Thing): string =>
  [thing.product, thing.kind ?? withinOf(thing)].join('-').replaceAll(/[^\da-z]+/gi, '-')

/** Where the facts of a thing are, as in `/harbour/51`. */
const factsOf = (thing: Thing): string => `/${thing.product}/${withinOf(thing).replace(/\/.*/, '')}`

const whoOf = ({ product, number }: Thing): Html =>
  html`<div class="who">
    ${product} ${number !== undefined && html`<span class="id">${number}</span>`}
  </div>`

const wordsOf = (words: string): Html => html`<p class="words">${withBlanks(words)}</p>`

const choicesOf = (thing: Thing, first: 'first' | '', next: string): Html | undefined =>
  thing.choices &&
  formsOf(thing.choices, { to: `/${thing.product}/${withinOf(thing)}`, first, next })

/** What a thing shows for it: its errors, or the repairs that held. */
const evidenceOf = ({ chart, held }: Thing, away: number): Html | null => {
  if (held !== undefined) {
    const marks = Array.from({ length: Math.min(held, 9) }, () => markOf('proven'))
    return html`<span class="held">${marks}${markOf('needs a person')}</span>`
  }
  return chart === undefined ? null : dots(chart, 'small', away)
}

type Place = { readonly away: number; readonly isOpen: boolean; readonly next: string }

/** What needs a person: one sentence with its evidence, which opens. */
const thingOf = (thing: Thing, { away, isOpen, next }: Place): Html => {
  const { mark, says, about, stands, words, counted, chart, said, withoutYou } = thing
  const whose = factsOf(thing)
  return html`<li class="thing" id="${nameOf(thing)}">
    <details${isOpen && html` open`}>
      <summary>
        ${whoOf(thing)}
        <div class="says">
          <h3>${mark === 'failed' && markOf(mark)}${Sentence.plain(says)}</h3>
          ${about && html`<p class="quiet">${Sentence.plain(about)}</p>`}
          ${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
          ${said && markedOf(said)}
        </div>
        <div class="evidence">${evidenceOf(thing, away)}</div>
      </summary>
      <div class="body">
        ${words !== undefined && wordsOf(words)}
        ${counted && html`<p class="quiet">${Sentence.of(counted, whose)}</p>`}
        ${chart && html`<div class="chart">${dots(chart, 'large', away)}</div>`}
        ${withoutYou && html`<p class="quiet"><b>Without you:</b> ${Sentence.of(withoutYou, whose)}</p>`}
        ${choicesOf(thing, 'first', next)}
      </div>
    </details>
  </li>`
}

/** What goes on without anybody. */
const rowOf = (thing: Thing, away: number): Html => {
  const { product, number, fact, mark, says, about, stands, said, chart } = thing
  const whose = factsOf(thing)
  return html`<li class="row${fact !== undefined && ' why'}" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3>${fact === undefined ? Sentence.plain(says) : Sentence.of(says, whose)}</h3>
      <p>
        ${product}${number !== undefined && html` <span class="id">${number}</span>`}.
        ${about && Sentence.plain(about)} ${stands && Sentence.of(stands, whose)}
      </p>
      ${said && html`<p>${saidOf(said)}</p>`} ${choicesOf(thing, '', 'usage')}
    </div>
    ${chart && dots(chart, 'tiny', away)}
  </li>`
}

const partOf = ({ name, more }: Part, drawn: readonly Html[]): Html =>
  html`<section aria-labelledby="${name}">
    <h2 id="${name}">${name}</h2>
    <ul>
      ${drawn}
    </ul>
    ${more && html`<p class="more">${Wording.text(more)}</p>`}
  </section>`

/** A number and what it counts, of which a phone has room for the first alone. */
const countOf = (by: Wording, whose: string): Html =>
  html`${by.map((part) =>
    part.is === 'words' && by.length > 1
      ? html`<span class="of">${part.text}</span>`
      : Sentence.of([part], whose),
  )}`

const usageIn = ({ month, monthAt, usage }: FirstPage): Html => {
  const usageOf = ({ product, by, cameBack, threeMonths }: Usage): Html => {
    const whose = `/${product}/${monthAt}`
    return html`<tr>
      <th scope="row">${product}</th>
      <td>${countOf(by, whose)}</td>
      <td>${Sentence.of(cameBack, whose)}</td>
      <td>${Sentence.of(threeMonths, whose)}</td>
    </tr>`
  }

  return html`<section aria-labelledby="usage">
    <h2 id="usage">Who uses it</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">${month}</th>
          <th scope="col">Used by</th>
          <th scope="col">Came back</th>
          <th scope="col">Three months in a row</th>
        </tr>
      </thead>
      <tbody>
        ${usage.map(usageOf)}
      </tbody>
    </table>
  </section>`
}

/** The first page as a person reads it, whole: docs/specs/004-interface-design/pages.md. */
export const PageHtml = {
  of: (page: FirstPage, setting: Setting): string => {
    const { headline, below, silent, parts } = page
    const look = parts.filter(({ name }) => name === 'Look')
    const toDo = parts.filter(({ name }) => name !== 'Look')
    // Later leads to the next thing, whichever part that is in, and after the last to who uses it.
    const inOrder = [...toDo.flatMap(({ things }) => things.map(nameOf)), 'usage']
    const placeOf = (thing: Thing): Place => {
      const at = inOrder.indexOf(nameOf(thing))
      return { away: page.away, isOpen: at === 0, next: String(inOrder[at + 1]) }
    }

    const main = html`<h1>${Sentence.plain(headline)}</h1>
      <p class="below">${Sentence.of(below)}</p>
      ${silent.map((says) => html`<p class="silent">${Wording.text(says)}</p>`)}${toDo.map((part) =>
        partOf(
          part,
          part.things.map((thing) => thingOf(thing, placeOf(thing))),
        ),
      )}
      <div class="side">
        ${look.map((part) =>
          partOf(
            part,
            part.things.map((thing) => rowOf(thing, page.away)),
          ),
        )}${usageIn(page)}
      </div>`
    return shell(
      {
        title: `${Wording.text(headline)} Reflex`,
        asText: address(setting.asked, { as: 'text' }),
        bar: sinceOf(page, setting.asked),
        main,
      },
      setting,
    )
  },

  /** A fact at its own address, for whoever has no script, or was sent there. */
  ofFact: (page: FactPage, setting: Setting): string => {
    const { product, number, says, about } = page
    const main = html`<h1>${Sentence.plain(says)}</h1>
      <p class="below">
        ${product}${number !== undefined && html` <span class="id">${number}</span>`}.
        ${Sentence.plain(about)}
      </p>
      ${factOf(page)}`
    const asText = `/${page.address}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`
    return shell({ title: `${Wording.text(says)}, ${product}. Reflex`, asText, main }, setting)
  },
} as const
