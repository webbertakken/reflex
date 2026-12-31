import type { ProjectPage, Table } from '@reflex/handover'
import { autofixOf } from './autofix.ts'
import { doingsOf } from './doings.ts'
import { fastOf } from './how-fast.ts'
import { html, type Html } from './html.ts'
import { leftOutOf } from './left-out.ts'
import { measuredOf } from './measured-short.ts'
import { months } from './months.ts'
import { topOf } from './project-top.ts'
import { rankingOf } from './ranking.ts'
import { idOf, Sentence } from './sentence.ts'
import { section, table } from './table.ts'
import { badlyOf } from './went-badly.ts'
import { changedOf } from './what-changed.ts'

const tableOf = (project: string, { name, heads, rows }: Table): Html =>
  section(
    idOf(name),
    name,
    table(
      ['', ...heads.map((head) => head.name)],
      rows.map((row) => ({
        name: row.name,
        cells: row.counts.map((count, nth) =>
          Sentence.of(count, `/${project}/${row.at ?? heads[nth]?.at}`),
        ),
      })),
    ),
  )

/** Each number by itself, for whoever asks after one. */
const numbersOf = ({ project, tables }: ProjectPage): Html | false =>
  tables.length > 0 &&
  html`<details class="numbers">
    <summary>Every number by its day, week and month</summary>
    <div>${tables.map((one) => tableOf(project, one))}</div>
  </details>`

/** A project on a page of its own: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const projectOf = (
  page: ProjectPage,
  { decide, canWait, goesOn }: Readonly<Record<'decide' | 'canWait' | 'goesOn', readonly Html[]>>,
): Html => {
  const { project, badly, fast, cameFor, doings, changed, measured, months: back, foot } = page
  const { isForItsPages } = page
  const pages = cameFor && rankingOf(project, cameFor, isForItsPages)
  const done = doings && doingsOf(project, doings)
  const more = html`${
    back &&
    section(
      'comes-back',
      'Who comes back',
      html`<p>${Sentence.of(back.says, `/${project}`)}</p>
        ${back.chart.length > 0 && months(back.chart)}`,
    )
  }${measuredOf(project, measured)}`
  const asks =
    decide.length + canWait.length > 0 &&
    html`<div class="asks">
      ${decide.length > 0 && html`<div class="yours" id="yours">${decide}</div>`}${canWait.length > 0 && html`<div class="can-wait">${canWait}</div>`}
    </div>`
  const howFast = fast && fastOf(project, fast)
  // With nothing that is worth a look it is folded, among what is there for whoever asks.
  const [slow, calm] = fast?.first.length === 0 ? [null, howFast] : [howFast, null]
  const wentBadly = badly && badlyOf(project, badly)
  const howItRan = html`${changed && changedOf(project, changed)}${slow}`
  // Whoever has a site asks who came, whether it did for them what they came for, and what that was.
  // Whoever runs a tool asks what held it up.
  const main = isForItsPages
    ? html`<div class="visited">
          ${wentBadly}${done}
          <div class="what-for">${pages}${more}</div>
          ${goesOn.length > 0 && html`<div class="care">${goesOn}</div>`}
        </div>
        ${howItRan}
        <div class="folds">${calm}</div>`
    : html`${wentBadly}${howItRan}${done}
        <div class="folds">${calm}${pages}${goesOn}${more}</div>`
  return html`${topOf(page)}${autofixOf(project, page.autofix)}${page.leftOut && leftOutOf(page.leftOut)}${asks}${
      page.reported !== null &&
      html`<p class="autofix-at"><a href="/${project}/reports">${page.reported}</a></p>`
    }${main}
    <div id="usage">${numbersOf(page)}</div>
    <footer class="foot">${foot.map((one) => html`<p>${Sentence.plain(one)}</p>`)}</footer>`
}
