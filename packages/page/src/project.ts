import { Wording, type ProjectPage, type Table } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { months } from './months.ts'
import { idOf, Sentence } from './sentence.ts'
import { section, table } from './table.ts'

const tableOf = (project: string, { name, heads, rows, more }: Table): Html =>
  section(
    idOf(name),
    name,
    html`${table(
      ['', ...heads.map((head) => head.name)],
      rows.map((row) => ({
        name: row.name,
        cells: row.counts.map((count, nth) =>
          Sentence.of(count, `/${project}/${row.at ?? heads[nth]?.at}`),
        ),
      })),
    )}${more && html`<p class="more">${Wording.text(more)}</p>`}`,
  )

/** A project on a page of its own: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const projectOf = (
  { project, says, below, needs, chart, parts, tables }: ProjectPage,
  { toDo, goesOn }: { readonly toDo: readonly Html[]; readonly goesOn: readonly Html[] },
): Html => {
  const half = tables.filter(({ name }) => name !== 'What happened' && name !== 'By the day').length
  const drawn = tables.map((one) => tableOf(project, one))
  return html`<h1>${Wording.text(says)}</h1>
    <p class="below">
      ${Sentence.name(project)}. ${Wording.text(below)}
      ${needs && html`<a href="#${idOf(String(parts[0]?.name))}">${Sentence.plain(needs)}</a>`}
    </p>
    ${chart.length > 0 && months(chart)} ${toDo}
    ${goesOn.length > 0 && html`<div class="side">${goesOn}</div>`}
    <div class="side" id="usage">
      <div>${drawn.slice(0, half)}</div>
      <div>${drawn.slice(half)}</div>
    </div>`
}
