import type { Column, ErrorsPage, FaultRow, LinesHead, Tick } from '@reflex/handover'
import type { Level } from '@reflex/lines'
import { html, type Html } from './html.ts'

const SHORT = { error: 'ERR', warn: 'WRN', info: 'INF', debug: 'DBG' } as const satisfies Record<
  Level,
  string
>
const CALLED = { error: 'Error', warn: 'Warning', info: 'Info', debug: 'Debug' } as const

const DIGITS = new Intl.NumberFormat('en-GB')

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

const tickOf = ({ name, came, isOn, to }: Tick, says = name, tone = ''): Html =>
  html`<li>
    <a class="tick ${isOn && 'on'} ${tone}" href="${to}"
      ><i></i><span class="vh">${isOn ? 'Leave out' : 'Show'} </span
      ><span class="name">${says}</span> <b>${DIGITS.format(came)}</b></a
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

/** What stands above and beside both lists, with the list within it. */
const aroundList = (head: LinesHead, tabs: Html, list: Html): Html =>
  html`<div class="lines">
    <h1 class="vh">Errors in ${head.project}, ${head.time}</h1>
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
      <form>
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
    <div class="both">
      ${besideOf(head)}
      <section class="list">${tabs}${list}</section>
    </div>
  </div>`

const WIDE = 96
const HIGH = 22

/** How often it came in each part of the time, as a line without an axis. */
const courseOf = (course: readonly number[]): Html => {
  const most = Math.max(1, ...course)
  const points = course.map((came, nth) => {
    const x = Math.round((nth / (course.length - 1)) * WIDE * 10) / 10
    return `${x},${Math.round((HIGH - 1 - (came / most) * (HIGH - 2)) * 10) / 10}`
  })
  return html`<svg class="course" viewBox="0 0 ${WIDE} ${HIGH}" aria-hidden="true">
    <polyline points="${points.join(' ')}" />
  </svg>`
}

const STATES = {
  new: 'New',
  ongoing: null,
  resolved: 'Resolved',
  ignored: 'Ignored',
  'came back': 'Came back',
} as const

const rowOf = (fault: FaultRow): Html =>
  html`<li class="fault ${fault.level}">
    <span class="level">${SHORT[fault.level]}</span>
    <div class="what">
      <p>
        ${STATES[fault.state] !== null && html`<b class="flag">${STATES[fault.state]}</b> `}<span
          class="text"
          >${fault.words.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</span
        >
      </p>
      <p class="arose">${fault.arose}</p>
    </div>
    <span class="source">${fault.source}</span>
    <span class="came">${fault.times}<span class="vh"> times</span></span>
    ${courseOf(fault.course)}
    <p class="seen">
      <span class="vh">last </span>${fault.last}
      <span class="since"><span class="vh">first </span>${fault.first}</span>
    </p>
  </li>`

/** What goes wrong in a project, one row for each fault: docs/specs/004-interface-design/pages.md. */
export const errorsPageOf = (page: ErrorsPage): Html =>
  aroundList(
    page,
    html`<div class="tabs">
      <p class="tab"><b>Errors</b> ${DIGITS.format(page.open)}</p>
      <nav aria-label="In which order">
        ${page.orders.map(
          ({ says, isOn, to }) =>
            html`<a href="${to}" ${isOn && html`aria-current="true"`}>${says}</a>`,
        )}
      </nav>
      <a class="tick ${page.all.isOn && 'on'}" href="${page.all.to}"
        ><i></i>${page.all.isOn && html`<span class="vh">Leave out </span>`}Resolved and ignored</a
      >
    </div>`,
    html`${page.none !== null && html`<p class="none">${page.none}</p>`}
      <ol>
        ${page.faults.map(rowOf)}
      </ol>
      ${page.more !== null && html`<p class="none">${page.more}</p>`}`,
  )
