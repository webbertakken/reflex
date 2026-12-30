import type { Column, LinesHead, LinesNow, LinesWhen, SourceGroup, Tick } from '@reflex/handover'
import { awaitedOf } from './awaited.ts'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'
import { Sentence } from './sentence.ts'

/** Words that are longer than this stand in smaller letters, so that all of them can be read at once. */
const LONG = 120

export const isLong = (words: string): boolean => words.length > LONG

export const DIGITS = new Intl.NumberFormat('en-GB')

const STRIP = 40

/** The columns of a time, the errors on top. What came besides them is measured on its own, or it would hide them. */
const barsOf = (columns: readonly Column[]): Html => {
  const most = Math.max(1, ...columns.map(({ error, warn }) => error + warn))
  const mostRest = Math.max(1, ...columns.map(({ rest }) => rest))
  const high = (came: number, of: number): number =>
    came === 0 ? 0 : Math.max(1.5, Math.round((came / of) * STRIP * 10) / 10)
  return html`<svg
    class="strip"
    viewBox="0 0 ${columns.length} ${STRIP}"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    ${columns.map(({ error, warn, rest, says, to }, nth) => {
      const [red, yellow] = [high(error, most), high(warn, most)]
      const pale = Math.round(high(rest, mostRest) * 4) / 10
      return html`<a href="${to}" tabindex="-1">
        <title>${says}</title>
        <rect class="hit" x="${nth}" y="0" width="1" height="${STRIP}" />
        <rect class="rest" x="${nth}.14" y="${STRIP - pale}" width=".72" height="${pale}" />
        <rect class="warn" x="${nth}.14" y="${STRIP - yellow}" width=".72" height="${yellow}" />
        <rect class="error" x="${nth}.14" y="${STRIP - yellow - red}" width=".72" height="${red}"
      /></a>`
    })}
  </svg>`
}

/** The columns in which something went wrong, for whoever cannot see them. */
const readOut = (columns: readonly Column[]): Html | false => {
  const wrong = columns.filter(({ error, warn }) => error + warn > 0)
  return (
    wrong.length > 0 &&
    html`<ul class="vh" aria-label="When errors and warnings came">
      ${wrong.map(({ says }) => html`<li>${says}</li>`)}
    </ul>`
  )
}

const tickOf = (
  { name, says, came, isOn, silent, to }: Tick,
  called: Html | string = says,
  tone = '',
): Html =>
  html`<li>
    <a class="tick ${isOn && 'on'} ${tone}" href="${to}"
      ><i></i><span class="vh">${isOn ? 'Leave out' : 'Show'} </span
      ><span class="name" title="${name}">${called}</span>
      <b>${DIGITS.format(came)}</b>${silent !== undefined && html`<em>${silent}</em>`}</a
    >
  </li>`

const groupOf = ({ called, folds, ticks }: SourceGroup): Html => {
  const list = html`<ul>
    ${ticks.map((source) => tickOf(source))}
  </ul>`
  return folds
    ? html`<details ${ticks.some(({ isOn }) => isOn) && html`open`}>
        <summary>${called}</summary>
        ${list}
      </details>`
    : html`<h2>${called}</h2>
        ${list}`
}

const besideOf = ({ levels, sources, quieter, silent }: LinesHead): Html =>
  html`<aside aria-label="Which lines">
    <h2>Levels</h2>
    <ul>
      ${levels.map((level) =>
        tickOf(
          level,
          html`${LevelSign.called(level.name)}
            <span class="level">${LevelSign.of(level.name)}</span>`,
          level.name,
        ),
      )}
    </ul>
    ${sources.map(groupOf)} ${quieter !== null && html`<p class="note">${quieter}</p>`}
    ${silent !== null && html`<p class="note">${silent}</p>`}
  </aside>`

/** Which project is read, with the way to the others. It opens without a script. */
const scopeOf = ({ project, scopes }: LinesHead): Html | false =>
  scopes.length > 0 &&
  html`<details class="scopes">
    <summary><span class="vh">What is read: </span>${project ?? 'All projects'}</summary>
    <ul>
      ${scopes.map(
        ({ says, open, isOn, to }) =>
          html`<li>
            <a href="${to}" ${isOn && html`aria-current="true"`}
              ><span class="name">${says}</span>
              <b>${open === null ? 'no answer' : DIGITS.format(open)}</b></a
            >
          </li>`,
      )}
    </ul>
  </details>`

/** The names of both lists, which lead to each other. */
export const tabsOf = ({ otherList }: LinesHead, on: 'Errors' | 'Lines'): Html =>
  html`<nav class="tab" aria-label="Errors or lines">
    ${(['Errors', 'Lines'] as const).map((name) =>
      name === on ? html`<b>${name}</b>` : html`<a href="${otherList}">${name}</a>`,
    )}
  </nav>`

/** What a list answers before it shows anything. */
export const howNowOf = ({ says, below, awaits }: LinesNow): Html =>
  html`<header class="how-now">
    <h1>${Sentence.plain(says)}</h1>
    <p>${below}</p>
    ${awaits && awaitedOf(awaits)}
  </header>`

/** Which time is read, with the way to each other one. */
export const timesOf = ({ times }: LinesWhen): Html =>
  html`<nav class="times" aria-label="Which time">
    ${times.map(
      ({ name, isOn, to }) =>
        html`<a href="${to}" ${isOn && html`aria-current="true"`}>${name}</a>`,
    )}
  </nav>`

/** When each quarter of a strip begins, by the clock or by the day. */
export const edgesOf = ({ edges }: LinesWhen): Html =>
  html`<p class="edges ${edges.some((edge) => edge.includes(' ')) && 'of-days'}" aria-hidden="true">
    ${edges.map((edge) => html`<span>${edge}</span>`)}
  </p>`

/** What stands above and beside a list. */
export const aroundLines = (head: LinesHead, within: Html, first: Html): Html =>
  html`${first}
    <div class="lines">
      <div class="tools">
        ${scopeOf(head)} ${timesOf(head)}
        ${head.chips.map(
          ({ says, to }) =>
            html`<a class="chip" href="${to}"
              ><span class="vh">Leave out </span>${says}<i>×</i></a
            >`,
        )}
        <form action="${head.list}">
          ${head.rest.map(
            ([name, value]) => html`<input type="hidden" name="${name}" value="${value}" />`,
          )}
          <input
            type="search"
            name="words"
            minlength="3"
            value="${head.words}"
            placeholder="Look for words"
            aria-label="Look for words"
          />
        </form>
      </div>
      <div class="when">
        ${barsOf(head.columns)} ${readOut(head.columns)} ${edgesOf(head)}
        ${head.notes.map((note) => html`<p class="note">${note}</p>`)}
      </div>
      <div class="both">${besideOf(head)} ${within}</div>
    </div>`
