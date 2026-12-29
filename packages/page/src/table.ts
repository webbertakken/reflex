import { html, type Html } from './html.ts'

export type Row = { readonly name: Html | string; readonly cells: readonly (Html | string)[] }

/** What had any has a bar that can be seen. */
const widthOf = (share: number): number => (share > 0 ? Math.max(3, Math.round(100 * share)) : 0)

/** A number of errors, behind a bar that shows how much of all errors that is. */
export const shareOf = (errors: string, share: number): Html =>
  html`<span class="share"
    ><svg aria-hidden="true">
      <rect class="all" width="100%" height="8" rx="4" />
      <rect width="${widthOf(share)}%" height="8" rx="4" /></svg
    >${errors}</span
  >`

/** A table of counts, each row by its name. */
export const table = (heads: readonly string[], rows: readonly Row[]): Html =>
  html`<table>
    <thead>
      <tr>
        ${heads.map((head) => (head === '' ? html`<td></td>` : html`<th scope="col">${head}</th>`))}
      </tr>
    </thead>
    <tbody>
      ${rows.map(
        ({ name, cells }) =>
          html`<tr>
            <th scope="row">${name}</th>
            ${cells.map((cell) => html`<td>${cell}</td>`)}
          </tr>`,
      )}
    </tbody>
  </table>`

/** A part of a page under a heading of its own. */
export const section = (id: string, name: string, within: Html): Html =>
  html`<section aria-labelledby="${id}">
    <h2 id="${id}">${name}</h2>
    ${within}
  </section>`
