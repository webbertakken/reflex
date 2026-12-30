import type { ProjectPage, Table } from '@reflex/handover'
import { doingsOf } from './doings.ts'
import { fastOf } from './how-fast.ts'
import { html, type Html } from './html.ts'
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
  { toDo, goesOn }: { readonly toDo: readonly Html[]; readonly goesOn: readonly Html[] },
): Html => {
  const { project, badly, fast, cameFor, doings, changed, measured, months: back, foot } = page
  const pages = cameFor && rankingOf(project, cameFor, page.isForItsPages)
  const done = doings && doingsOf(project, doings)
  const main = [
    pages,
    back &&
      section(
        'comes-back',
        'Who comes back',
        html`<p>${Sentence.of(back.says, `/${project}`)}</p>
          ${back.chart.length > 0 && months(back.chart)}`,
      ),
    measuredOf(project, measured),
  ].filter((part) => part !== null)
  const yours = toDo.length > 0 && html`<div class="yours" id="yours">${toDo}</div>`
  // Beside the clock is no room for it, and under that it would come too late.
  const comesFirst = badly !== null || fast !== null || changed !== null
  // It is as wide as the page, so that no column beside it ends halfway.

  return html`${topOf(page)}${comesFirst && yours}${badly && badlyOf(project, badly)}${changed && changedOf(project, changed)}${fast && fastOf(project, fast)}${!page.isForItsPages && done}
    <div class="board">
      ${!comesFirst && yours}
      <div class="lively">${main}</div>
      ${goesOn.length > 0 && html`<div class="care">${goesOn}</div>`}
    </div>
    ${page.isForItsPages && done}
    <div id="usage">${numbersOf(page)}</div>
    <footer class="foot">${foot.map((one) => html`<p>${Sentence.plain(one)}</p>`)}</footer>`
}
