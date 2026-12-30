import type { ProjectPage, Table } from '@reflex/handover'
import { many, markedBy } from './happened-parts.ts'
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

/** What else happened lately, as far as it has room here, and the way to all of it. */
const newsOf = (project: string, { says, events }: NonNullable<ProjectPage['happened']>): Html => {
  const isCompared = events.some(({ counts }) => counts.was !== null)
  const all = `/${project}/happened`
  return section(
    'what-happened',
    'What happened',
    html`${says && html`<p>${Sentence.plain(says)}</p>`}
      ${table(
        ['', '7 days', ...(isCompared ? ['Before'] : [])],
        events.map(({ name, at, verdict, counts }) => ({
          name: html`${markedBy(verdict)}<a href="${all}/${at}">${name}</a>`,
          cells: [counts.now, ...(isCompared ? [Number(counts.was)] : [])].map(
            (count) => html`<b>${many(count)}</b>`,
          ),
        })),
      )}
      <p class="more"><a href="${all}">All that happens here</a></p>`,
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
  const { project, badly, cameFor, happened, measured, months: back, foot } = page
  const main = [
    cameFor && rankingOf(project, cameFor),
    back &&
      section(
        'comes-back',
        'Who comes back',
        html`<p>${Sentence.of(back.says, `/${project}`)}</p>
          ${back.chart.length > 0 && months(back.chart)}`,
      ),
    happened && newsOf(project, happened),
    measuredOf(project, measured),
  ].filter((part) => part !== null)
  return html`${topOf(page)} ${badly && badlyOf(project, badly)}
    <div class="board">
      ${toDo.length > 0 && html`<div class="yours" id="yours">${toDo}</div>`}
      <div class="lively">${main}</div>
      ${goesOn.length > 0 && html`<div class="care">${goesOn}</div>`}
    </div>
    <div id="usage">${numbersOf(page)}</div>
    <footer class="foot">${foot.map((one) => html`<p>${Sentence.plain(one)}</p>`)}</footer>`
}
