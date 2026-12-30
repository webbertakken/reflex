import { html, type Html } from './html.ts'

/** A problem by its number, which alone would read as a count of problems. */
export const numbered = (number: string | number | undefined): Html | false =>
  number !== undefined && html`<span class="id">problem ${number}</span>`
