import {
  Wording,
  type FactPage,
  type FindPage,
  type FirstPage,
  type Part,
  type ProblemPage,
  type ProductPage,
  type Thing,
  type Usage,
} from '@reflex/handover'
import { formsOf, markedOf, saidOf } from './choices.ts'
import { dots } from './dots.ts'
import { factOf } from './fact.ts'
import { foundOf } from './found.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { problemOf } from './problem.ts'
import { productOf } from './product.ts'
import { idOf, Sentence, withBlanks } from './sentence.ts'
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

  const { since: chosen, ...rest } = asked
  const lastLook =
    chosen !== undefined &&
    html`<li><a class="bar" href="${address(rest, {})}">Since you last looked</a></li>`

  return html`<details class="since">
    <summary class="bar box">${Wording.text(since).replace(/\.$/, '')}</summary>
    <ul>
      ${lastLook}${earlier}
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

const choicesOf = (
  thing: Thing,
  first: 'first' | '',
  next: string,
  more: Html | false = false,
): Html | undefined =>
  thing.choices &&
  formsOf(thing.choices, { to: `/${thing.product}/${withinOf(thing)}`, first, next, more })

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
  const { number, mark, says, about, stands, words, counted, chart, said, withoutYou } = thing
  const whose = factsOf(thing)
  const more = number !== undefined && html`<a class="more-of" href="${whose}">More about it</a>`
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
        ${choicesOf(thing, 'first', next, more)}
      </div>
    </details>
  </li>`
}

/** What goes on without anybody. */
const rowOf = (thing: Thing, away: number): Html => {
  const { product, number, mark, says, stands, said, chart } = thing
  const whose = factsOf(thing)
  return html`<li class="row" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3><a href="${whose}">${Sentence.plain(says)}</a></h3>
      <p>${product} <span class="id">${number}</span>. ${Sentence.of(stands, whose)}</p>
      ${said && html`<p>${saidOf(said)}</p>`} ${choicesOf(thing, '', 'usage')}
    </div>
    ${chart && dots(chart, 'tiny', away)}
  </li>`
}

/** What somebody asked at a fact, on the page of its problem or on one that has to say whose it is. */
const whyOf = (thing: Thing, isAmongOthers: boolean): Html => {
  const { product, number, mark, says, about, stands, said } = thing
  const whose = factsOf(thing)
  const id = number !== undefined && html` <a class="id" href="${whose}">${number}</a>`
  return html`<li class="row why" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3>${Sentence.of(says, whose)}</h3>
      <p>
        ${isAmongOthers && html`${product}${id}. ${Sentence.plain(about)} `}${Sentence.plain(stands)}
      </p>
      ${said && html`<p>${saidOf(said)}</p>`} ${choicesOf(thing, '', 'usage')}
    </div>
  </li>`
}

const partOf = ({ name, more }: Part, drawn: readonly Html[]): Html =>
  html`<section aria-labelledby="${idOf(name)}">
    <h2 id="${idOf(name)}">${name}</h2>
    <ul>
      ${drawn}
    </ul>
    ${more && html`<p class="more">${Sentence.of(more)}</p>`}
  </section>`

const isToDo = ({ name }: Part): boolean => name === 'Decide' || name === 'Check'

/** What needs a person, each of which opens, and what goes on without one, each a row. */
const partsOf = (
  parts: readonly Part[],
  away: number,
  opens: 'the first is open' | 'all are closed',
): { readonly toDo: readonly Html[]; readonly goesOn: readonly Html[] } => {
  const toDo = parts.filter(isToDo)
  // Later leads to the next thing, whichever part that is in, and after the last to who uses it.
  const inOrder = [...toDo.flatMap(({ things }) => things.map(nameOf)), 'usage']
  const placeOf = (thing: Thing): Place => {
    const at = inOrder.indexOf(nameOf(thing))
    return {
      away,
      isOpen: at === 0 && opens === 'the first is open',
      next: String(inOrder[at + 1]),
    }
  }

  return {
    toDo: toDo.map((part) =>
      partOf(
        part,
        part.things.map((thing) => thingOf(thing, placeOf(thing))),
      ),
    ),
    goesOn: parts
      .filter((part) => !isToDo(part))
      .map((part) =>
        partOf(
          part,
          part.things.map((thing) =>
            thing.fact === undefined ? rowOf(thing, away) : whyOf(thing, true),
          ),
        ),
      ),
  }
}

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
      <th scope="row"><a href="/${product}">${product}</a></th>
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
    const { headline, below, silent } = page
    const { toDo, goesOn } = partsOf(page.parts, page.away, 'the first is open')

    const main = html`<h1>${Sentence.plain(headline)}</h1>
      <p class="below">${Sentence.of(below)}</p>
      ${silent.map((says) => html`<p class="silent">${Wording.text(says)}</p>`)}${toDo}
      <div class="side">${goesOn}${usageIn(page)}</div>`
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

  /** What was found by some words. */
  ofFound: (page: FindPage, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        asText: address(setting.asked, { as: 'text' }),
        main: foundOf(page, setting.asked, (problem) => rowOf(problem, Infinity)),
      },
      setting,
    ),

  /** Who used a product, and all that needs somebody or goes on in it. */
  ofProduct: (page: ProductPage, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} ${page.product}. Reflex`,
        asText: `/${page.product}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        // It tells of no time that somebody was away.
        main: productOf(page, partsOf(page.parts, Infinity, 'all are closed')),
      },
      setting,
    ),

  /** All that is known of one problem. */
  ofProblem: (page: ProblemPage, setting: Setting): string => {
    const { thing } = page
    const itsAddress = `/${thing.product}/${thing.number}`
    return shell(
      {
        title: `${Wording.text(thing.says)} ${thing.product} ${thing.number}. Reflex`,
        asText: `${itsAddress}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        whose: html`<a href="/${thing.product}">${thing.product}</a>
          <span class="id">${thing.number}</span>`,
        main: problemOf(page, (why) => whyOf(why, false)),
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
