import {
  Fact,
  Wording,
  type Asked,
  type FirstPage,
  type Part,
  type Thing,
  type Usage,
} from '@reflex/handover'
import { dots } from './dots.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { howOf, Sentence } from './sentence.ts'
import { styleWith, type Faces } from './style.ts'

/** What a page needs besides what it tells. */
export type Setting = {
  readonly files: Faces & { readonly script: string }
  /** What was asked for in its address. */
  readonly asked: Readonly<Record<string, string>>
}

const DAY = 86_400_000

const LOGO = html`<svg viewBox="0 0 34 16" aria-hidden="true">
  <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2.4" />
  <circle cx="25" cy="8" r="7.2" fill="currentColor" />
</svg>`

const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="#0f1a1f"/><circle cx="10" cy="17" r="5" fill="none" stroke="#eef4f3" stroke-width="2.4"/><circle cx="24" cy="17" r="6.2" fill="#eef4f3"/></svg>')}`

const EARLIER = [
  ['a day ago', DAY],
  ['a week ago', 7 * DAY],
  ['a month ago', 30 * DAY],
] as const

/** The same page, but asked for otherwise. */
const address = (asked: Setting['asked'], otherwise: Record<string, string>): string =>
  `/?${new URLSearchParams({ ...asked, ...otherwise })}`

const barOf = ({ since, now }: FirstPage, { asked }: Setting): Html => {
  const asText = address(asked, { as: 'text' })
  const earlier = EARLIER.map(([says, ago]) => {
    const from = new Date(now - ago).toISOString()
    return html`<li><a class="bar" href="${address(asked, { since: from })}">Since ${says}</a></li>`
  })

  return html`<header class="top">
    <a class="logo" href="/">${LOGO}Reflex</a>
    <nav aria-label="This page">
      <details class="since">
        <summary class="bar box">${Wording.text(since).replace(/\.$/, '')}</summary>
        <ul>
          ${earlier}
          <li class="narrow"><a class="bar" href="${asText}">As an agent reads it</a></li>
        </ul>
      </details>
      <a class="bar wide" id="as-text" href="${asText}">As an agent reads it <kbd>T</kbd></a>
    </nav>
  </header>`
}

const nameOf = ({ product, number, kind }: Thing): string =>
  number === undefined
    ? `${product}-${kind}`.replaceAll(/[^\da-z]+/gi, '-')
    : `${product}-${number}`

const whoOf = ({ product, number }: Thing): Html =>
  html`<div class="who">
    ${product} ${number !== undefined && html`<span class="id">${number}</span>`}
  </div>`

/** Known words, in which a blank is a box that says what kind of word stood there. */
const wordsOf = (words: string): Html =>
  html`<p class="words">
    ${words
      .split(/(\[[^\]]+\])/)
      .map((part, at) =>
        at % 2 === 0
          ? part
          : html`<span class="blank"><span class="vh">blank, </span>${part.slice(1, -1)}</span>`,
      )}
  </p>`

const saidOf = ({ words, by, at }: NonNullable<Thing['said']>): Html =>
  html`<p class="said">
    ${markOf('said')}<span><q>${words}</q> <span class="faint">said by ${by}, ${at}</span></span>
  </p>`

const fieldsOf = (asks: Asked): Html[] =>
  Object.entries(asks).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}" />`,
  )

/** What can be done about a thing, each a form that works without a script as well. */
const choicesOf = (thing: Thing, first: 'first' | '', next: string): Html | null => {
  if (thing.choices === undefined) return null

  const to = `/${thing.product}/${thing.number ?? 'trust'}`
  const drawn = thing.choices.map((choice, nth) => {
    if (choice.asks === null) return html`<a class="later" href="#${next}">${choice.says}</a>`

    const look = nth === 0 ? `choice ${first}`.trim() : 'choice'
    const pick = choice.isPick && html`<span class="pick">what the agent would do</span>`
    return html`<form method="post" action="${to}">
      ${fieldsOf(choice.asks)}<button class="${look}">${choice.says}</button>${pick}
    </form>`
  })
  return html`<div class="choices">${drawn}</div>`
}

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
  const { mark, says, stands, words, counted, chart, said, withoutYou } = thing
  return html`<li class="thing" id="${nameOf(thing)}">
    <details${isOpen && html` open`}>
      <summary>
        ${whoOf(thing)}
        <div class="says">
          <h3>${mark === 'failed' && markOf(mark)}${Sentence.plain(says)}</h3>
          ${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
          ${said && saidOf(said)}
        </div>
        <div class="evidence">${evidenceOf(thing, away)}</div>
      </summary>
      <div class="body">
        ${words !== undefined && wordsOf(words)}
        ${counted && html`<p class="quiet">${Sentence.of(counted)}</p>`}
        ${chart && html`<div class="chart">${dots(chart, 'large', away)}</div>`}
        ${withoutYou && html`<p class="quiet"><b>Without you:</b> ${Sentence.of(withoutYou)}</p>`}
        ${choicesOf(thing, 'first', next)}
      </div>
    </details>
  </li>`
}

/** What goes on without anybody. */
const rowOf = (thing: Thing, away: number): Html => {
  const { product, number, mark, says, stands, chart } = thing
  return html`<li class="row" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3>${Sentence.plain(says)}</h3>
      <p>${product} <span class="id">${number}</span>. ${stands && Sentence.of(stands)}</p>
      ${choicesOf(thing, '', 'usage')}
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
const countOf = (by: Wording): Html =>
  html`${by.map((part) =>
    part.is === 'words' && by.length > 1
      ? html`<span class="of">${part.text}</span>`
      : Sentence.of([part]),
  )}`

const usageIn = (month: string, usage: readonly Usage[]): Html =>
  html`<section aria-labelledby="usage">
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
        ${usage.map(
          ({ product, by, cameBack, threeMonths }) =>
            html`<tr>
              <th scope="row">${product}</th>
              <td>${countOf(by)}</td>
              <td>${Sentence.of(cameBack)}</td>
              <td>${Sentence.of(threeMonths)}</td>
            </tr>`,
        )}
      </tbody>
    </table>
  </section>`

const HOW = Fact.names.map(
  (name) => html`<p class="how" id="${howOf(name)}" popover>${Fact.how(name)}</p>`,
)

/** The first page as a person reads it, whole: docs/specs/004-interface-design/pages.md. */
export const PageHtml = {
  of: (page: FirstPage, setting: Setting): string => {
    const { headline, below, silent, parts, month, usage } = page
    const { files } = setting
    const look = parts.filter(({ name }) => name === 'Look')
    const toDo = parts.filter(({ name }) => name !== 'Look')
    // Later leads to the next thing, whichever part that is in, and after the last to who uses it.
    const inOrder = [...toDo.flatMap(({ things }) => things.map(nameOf)), 'usage']
    const placeOf = (thing: Thing): Place => {
      const at = inOrder.indexOf(nameOf(thing))
      return { away: page.away, isOpen: at === 0, next: String(inOrder[at + 1]) }
    }

    return html`<!doctype html>
      <html lang="en-GB">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>${Wording.text(headline)} Reflex</title>
          <link rel="icon" href="${ICON}" />
          <link rel="preload" href="${files.sentences}" as="font" type="font/woff2" crossorigin />
          <style>${{ html: styleWith(files) }}</style>
          <script type="module" src="${files.script}"></script>
        </head>
        <body>
          ${barOf(page, setting)}
          <main tabindex="-1">
            <h1>${Sentence.plain(headline)}</h1>
            <p class="below">${Sentence.of(below)}</p>
            ${silent.map((says) => html`<p class="silent">${Wording.text(says)}</p>`)}${toDo.map(
              (part) =>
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
              )}${usageIn(month, usage)}
            </div>
          </main>
          ${HOW}
        </body>
      </html>`.html
  },
} as const
