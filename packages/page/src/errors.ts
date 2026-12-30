import type { ErrorsPage, FaultRow } from '@reflex/handover'
import { courseOf } from './course.ts'
import { html, type Html } from './html.ts'
import { aroundLines, DIGITS, tabsOf } from './lines-head.ts'
import { Sentence } from './sentence.ts'
import { signOf } from './sign.ts'

const rowOf = (fault: FaultRow): Html =>
  html`<li class="fault ${fault.level}">
    <span class="level"
      >${signOf(fault.level === 'error' ? 'over' : 'over once')}<span class="vh"
        >${fault.level}</span
      ></span
    >
    <div class="what">
      <p>
        ${!fault.isUsual && html`<b class="flag${fault.isYours && ' yours-to'}">${fault.state}</b> `}${
          fault.problem !== null && html`<b class="number">problem ${fault.problem.number}</b> `
        }<a class="text" href="${fault.to}"
          >${fault.words.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</a
        >
      </p>
      <p class="arose">${fault.project !== null && html`<b>${fault.project}</b> `}${fault.arose}</p>
    </div>
    <span class="source">${fault.source}</span>
    <span class="came">${DIGITS.format(fault.times)}<span class="vh"> times</span></span>
    ${courseOf(fault.course)}
    <p class="seen">${fault.last}<span class="since">first ${fault.first}</span></p>
  </li>`

/** What goes wrong in a project, one row for each fault: docs/specs/004-interface-design/pages.md. */
export const errorsPageOf = (page: ErrorsPage): Html =>
  aroundLines(
    page,
    html`<section class="list">
      <div class="tabs">
        ${tabsOf(page, 'Errors')}
        <nav class="order" aria-label="In which order">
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
    html`<header class="how-now">
      <h1>${Sentence.plain(page.now.says)}</h1>
      <p>${page.now.below}</p>
    </header>`,
  )
