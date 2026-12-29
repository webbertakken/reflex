import type { Column, LinesHead, Tick } from '@reflex/handover'
import type { Level } from '@reflex/lines'
import { html, type Html } from './html.ts'

/** A level in as few letters as stand in a row. */
export const SHORT = {
  error: 'ERR',
  warn: 'WRN',
  info: 'INF',
  debug: 'DBG',
} as const satisfies Record<Level, string>
const CALLED = { error: 'Error', warn: 'Warning', info: 'Info', debug: 'Debug' } as const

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
        <rect class="rest" x="${nth + 0.14}" y="${STRIP - pale}" width=".72" height="${pale}" />
        <rect class="warn" x="${nth + 0.14}" y="${STRIP - yellow}" width=".72" height="${yellow}" />
        <rect
          class="error"
          x="${nth + 0.14}"
          y="${STRIP - yellow - red}"
          width=".72"
          height="${red}"
      /></a>`
    })}
  </svg>`
}

const tickOf = ({ name, says, came, isOn, to }: Tick, called = says, tone = ''): Html =>
  html`<li>
    <a class="tick ${isOn && 'on'} ${tone}" href="${to}"
      ><i></i><span class="vh">${isOn ? 'Leave out' : 'Show'} </span
      ><span class="name" title="${name}">${called}</span> <b>${DIGITS.format(came)}</b></a
    >
  </li>`

const besideOf = ({ levels, sources, passing, quieter }: LinesHead): Html =>
  html`<aside aria-label="Which lines">
    <h2>Level</h2>
    <ul>
      ${levels.map((level) => tickOf(level, CALLED[level.name], level.name))}
    </ul>
    ${
      sources.length > 0 &&
      html`<h2>Sources</h2>
        <ul>
          ${sources.map((source) => tickOf(source))}
        </ul>`
    }
    ${
      passing.length > 0 &&
      html`<details ${passing.some(({ isOn }) => isOn) && html`open`}>
        <summary>${passing.length} passing</summary>
        <ul>
          ${passing.map((source) => tickOf(source))}
        </ul>
      </details>`
    }
    ${quieter !== null && html`<p class="note">${quieter}</p>`}
  </aside>`

/** What stands above and beside a list, or what is shown in its place. */
export const aroundLines = (head: LinesHead, within: Html): Html =>
  html`<div class="lines">
    <div class="tools">
      <nav class="times" aria-label="Which time">
        ${head.times.map(
          ({ name, isOn, to }) =>
            html`<a href="${to}" ${isOn && html`aria-current="true"`}>${name}</a>`,
        )}
      </nav>
      ${head.chips.map(
        ({ says, to }) =>
          html`<a class="chip" href="${to}"><span class="vh">Leave out </span>${says}<i>×</i></a>`,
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
      ${barsOf(head.columns)}
      <p class="edges" aria-hidden="true">
        ${head.edges.map((edge) => html`<span>${edge}</span>`)}
      </p>
    </div>
    <div class="both">${besideOf(head)} ${within}</div>
  </div>`
