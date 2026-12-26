import { html, type Html } from './html.ts'

export type Row = { readonly name: Html | string; readonly cells: readonly (Html | string)[] }

/** A table of counts, each row by its name. */
export const table = (heads: readonly string[], rows: readonly Row[]): Html =>
  html`<table>
    <thead>
      <tr>
        ${heads.map((head) => html`<th scope="col">${head}</th>`)}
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
