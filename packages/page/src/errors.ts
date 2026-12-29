import type { ErrorsPage, FaultRow } from '@reflex/handover'
import { courseOf } from './course.ts'
import { html, type Html } from './html.ts'
import { aroundLines, DIGITS, SHORT } from './lines-head.ts'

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
        ${STATES[fault.state] !== null && html`<b class="flag">${STATES[fault.state]}</b> `}<a
          class="text"
          href="${fault.to}"
          >${fault.words.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</a
        >
      </p>
      <p class="arose">${fault.project !== null && html`<b>${fault.project}</b> `}${fault.arose}</p>
    </div>
    <span class="source">${fault.source}</span>
    <span class="came">${DIGITS.format(fault.times)}<span class="vh"> times</span></span>
    ${courseOf(fault.course)}
    <p class="seen">
      <span class="vh">last </span>${fault.last}
      <span class="since"><span class="vh">first </span>${fault.first}</span>
    </p>
  </li>`

/** What goes wrong in a project, one row for each fault: docs/specs/004-interface-design/pages.md. */
export const errorsPageOf = (page: ErrorsPage): Html =>
  aroundLines(
    page,
    html`<section class="list">
      <h1 class="vh">Errors in ${page.whose}, ${page.time}</h1>
      <div class="tabs">
        <p class="tab"><b>Errors</b> ${DIGITS.format(page.open)}</p>
        <nav aria-label="In which order">
          ${page.orders.map(
            ({ says, isOn, to }) =>
              html`<a href="${to}" ${isOn && html`aria-current="true"`}>${says}</a>`,
          )}
        </nav>
        <a class="tick ${page.all.isOn && 'on'}" href="${page.all.to}"
          ><i></i>${page.all.isOn && html`<span class="vh">Leave out </span>`}Resolved and
          ignored</a
        >
      </div>
      ${page.none !== null && html`<p class="none">${page.none}</p>`}
      <ol>
        ${page.faults.map(rowOf)}
      </ol>
      ${page.more !== null && html`<p class="none">${page.more}</p>`}
    </section>`,
  )
