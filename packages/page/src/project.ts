import type { ProjectPage, Table } from '@reflex/handover'
import { doingsOf } from './doings.ts'
import { many, markedBy } from './happened-parts.ts'
import { fastOf } from './how-fast.ts'
import { html, type Html } from './html.ts'
import { measuredOf } from './measured-short.ts'
import { months } from './months.ts'
import { topOf } from './project-top.ts'
import { rankingOf } from './ranking.ts'
import { idOf, Sentence } from './sentence.ts'
import { section, table } from './table.ts'
import { badlyOf } from './went-badly.ts'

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

/** What changed lately, as far as it has room here. */
const newsOf = (project: string, { says, events }: NonNullable<ProjectPage['changed']>): Html => {
  const all = `/${project}/happened`
  return section(
    'what-changed',
    'What changed',
    html`<p>${Sentence.plain(says)}</p>
      ${
        events.length > 0 &&
        table(
          ['', '7 days', 'Before'],
          events.map(({ name, at, verdict, counts }) => ({
            name: html`${markedBy(verdict)}<a href="${all}/${at}?days=7">${name}</a>`,
            cells: [counts.now, Number(counts.was)].map((count) => html`<b>${many(count)}</b>`),
          })),
        )
      }`,
  )
}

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
  const pages = cameFor && rankingOf(project, cameFor)
  const done = doings && doingsOf(project, doings)
  const main = [
    changed && newsOf(project, changed),
    ...(page.isForItsPages ? [pages, done] : [done, pages]),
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
  const comesFirst = badly !== null || fast !== null
  return html`${topOf(page)}${comesFirst && yours}${badly && badlyOf(project, badly)}${fast && fastOf(project, fast)}
    <div class="board">
      ${!comesFirst && yours}
      <div class="lively">${main}</div>
      ${goesOn.length > 0 && html`<div class="care">${goesOn}</div>`}
    </div>
    <div id="usage">${numbersOf(page)}</div>
    <footer class="foot">${foot.map((one) => html`<p>${Sentence.plain(one)}</p>`)}</footer>`
}
