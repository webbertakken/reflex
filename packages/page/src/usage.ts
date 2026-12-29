import { Wording, type FirstPage, type Usage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'
import { section, table } from './table.ts'

/** A number and what it counts, of which a phone has room for the first alone. */
const countOf = (by: Wording, whose: string): Html =>
  html`${by.map((part) =>
    part.is === 'words' && by.length > 1
      ? html`<span class="of">${part.text}</span>`
      : Sentence.of([part], whose),
  )}`

const isMeasured = (usage: readonly Usage[]): boolean =>
  usage.some(({ measured }) => measured !== null)

const measuredBy = ({ project, measured }: Usage): Html | string =>
  measured === null ? '' : html`<a href="/${project}/measured">${measured}</a>`

/** Every project with when it last told anything, for as long as nobody knows who used it. */
const soFarIn = (early: Wording, usage: readonly Usage[]): Html =>
  section(
    'usage',
    'Who uses it',
    html`<p class="quiet">${Wording.text(early)}</p>
      ${table(
        ['Project', 'Last message', ...(isMeasured(usage) ? ['Measured'] : [])],
        usage.map((one) => ({
          name: html`<a href="/${one.project}">${Sentence.name(one.project)}</a>`,
          cells: [one.last ?? 'none yet', ...(isMeasured(usage) ? [measuredBy(one)] : [])],
        })),
      )}`,
  )

/** Every project with who used it, where there is one. */
export const usageIn = ({ month, monthAt, usage, early }: FirstPage): Html | false => {
  if (usage.length === 0) return false
  if (early !== null) return soFarIn(early, usage)

  const usageOf = (one: Usage): Html => {
    const { project, by, cameBack, threeMonths } = one
    const whose = `/${project}/${monthAt}`
    return html`<tr>
      <th scope="row"><a href="/${project}">${Sentence.name(project)}</a></th>
      <td>${countOf(by, whose)}</td>
      <td>${Sentence.of(cameBack, whose)}</td>
      <td>${Sentence.of(threeMonths, whose)}</td>
      ${isMeasured(usage) && html`<td>${measuredBy(one)}</td>`}
    </tr>`
  }

  return html`<section aria-labelledby="usage">
    <h2 id="usage">Who uses it</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">${month}</th>
          <th scope="col">Used by</th>
          <th scope="col">Came back</th>
          <th scope="col">Three months in a row</th>
          ${isMeasured(usage) && html`<th scope="col">Measured</th>`}
        </tr>
      </thead>
      <tbody>
        ${usage.map(usageOf)}
      </tbody>
    </table>
  </section>`
}
