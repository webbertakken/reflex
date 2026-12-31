import type { Mark, ReportsPage, ReportStanding } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { Sentence } from './sentence.ts'

const MARKS: Readonly<Record<ReportStanding, Mark>> = {
  received: 'needs a person',
  wished: 'needs a person',
  asking: 'needs a person',
  back: 'needs a person',
  waiting: 'waiting',
  'in hand': 'in hand',
  joined: 'in hand',
  left: 'closed',
  'not out': 'in hand',
  answered: 'said',
  declined: 'closed',
  settled: 'proven',
}

/** All that people reported: docs/specs/016-reports/reports.md, "The list". */
export const reportsOf = ({ project, says, words, rows, older }: ReportsPage): Html => {
  const at = `/${project}/reports`
  return html`<h1>${Sentence.plain(says)}</h1>
    <form class="seek" role="search" action="${at}">
      <label class="vh" for="seek">Find a report by its words, its number or who sent it</label>
      <input
        id="seek"
        type="search"
        name="find"
        value="${words}"
        placeholder="Its words, its number or who sent it"
        maxlength="200"
      />
      <button class="choice">Find</button>
    </form>
    <ul class="reports">
      ${rows.map(
        ({ number, title, from, standing, stands }) =>
          html`<li class="row" id="report-${number}" data-state="${standing}">
            ${markOf(MARKS[standing])}
            <div>
              <h2>
                <a href="${at}/${number}"><q>${title}</q></a>
              </h2>
              <p>${from}</p>
            </div>
            <p class="stands">${stands}</p>
          </li>`,
      )}
    </ul>
    ${older !== null && html`<p class="older"><a href="${older}">Older ones</a></p>`}`
}
