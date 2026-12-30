import { editorLink, LineRead, type LineValue } from '@reflex/handover'
import type { CodeRow, PlaceWithCode, Section, StackRun } from '@reflex/lines'
import { html, type Html } from './html.ts'
import { painted } from './painted.ts'

/** What the pieces of a line are drawn with: where its code lies, and which place shows that at once. */
type Drawn = Pick<LineRead, 'tail' | 'home'> & { readonly open: PlaceWithCode | undefined }

/** The rows as they were written, the fields at the end of the first one fainter, for they stand below as well. */
const rowsOf = (rows: readonly string[], tail: string | null): Html => {
  const [first = '', ...others] = rows
  const after = others.map((row) => `\n${row}`).join('')
  return tail !== null && first.endsWith(tail)
    ? html`<pre>${first.slice(0, -tail.length)}<i>${tail}</i>${after}</pre>`
    : html`<pre>${rows.join('\n')}</pre>`
}

const codeOf = (rows: readonly CodeRow[], file = ''): Html =>
  html`<ol class="code" tabindex="0" aria-label="Rows of code">
    ${rows.map(
      ({ number, text, isMarked }) =>
        html`<li ${isMarked && html`class="marked"`}>
          <i>${number}</i><code>${painted(file, text)}</code>
        </li>`,
    )}
  </ol>`

const placeOf = (place: PlaceWithCode, { home, open }: Drawn): Html => {
  const { in: within, file, line, code } = place
  const [at, to] = [`${file}:${line}`, editorLink(home, place)]
  return html`<li>
    <span class="names-place"
      >${within !== null && html`<b>${within}</b> `}${to === null ? html`<span>${at}</span>` : html`<a href="${to}">${at}</a>`}</span
    >
    ${place === open && codeOf(code, file)}
    ${
      place !== open &&
      code.length > 0 &&
      html`<details>
        <summary aria-label="The code at ${at}">Code</summary>
        ${codeOf(code, file)}
      </details>`
    }
  </li>`
}

const runOf = (run: StackRun, drawn: Drawn): Html =>
  run.isOwn
    ? html`<ul class="places">
        ${run.places.map((place) => placeOf(place, drawn))}
      </ul>`
    : html`<details>
        <summary>
          ${run.rows.length} ${run.rows.length === 1 ? 'place' : 'places'} in the runtime
        </summary>
        <pre>${run.rows.join('\n')}</pre>
      </details>`

const sectionOf = (section: Section, drawn: Drawn): Html => {
  if (section.is === 'said') return rowsOf(section.rows, drawn.tail)
  if (section.is === 'stack') return html`${section.runs.map((run) => runOf(run, drawn))}`
  if (section.is === 'code') return codeOf(section.rows)
  if (section.is === 'steps') {
    return html`<ol class="steps">
      ${section.steps.map((step) => html`<li>${step}</li>`)}
    </ol>`
  }
  return html`<pre>${section.said}</pre>
    ${crashedOf(section)}`
}

const crashedOf = (section: Extract<Section, { readonly is: 'crash' }>): Html =>
  html`<p class="crashed">${section.version} on ${section.platform}</p>
    <details>
      <summary>${section.rest.length} more rows of the report</summary>
      <pre>${section.rest.join('\n')}</pre>
    </details>`

/** What a line says of itself, with the way to those that say it too and to those that do not. */
export const valueOf = ({ name, value, only, without }: LineValue): Html =>
  html`<div class="value">
    <dt>${name}</dt>
    <dd>
      <span>${value}</span><a href="${only}" aria-label="Only ${name} ${value}">Only</a
      ><a href="${without}" aria-label="Without ${name} ${value}">Without</a>
    </dd>
  </div>`

export const valuesOf = ({ from, part, fields }: LineRead): Html =>
  html`<dl class="values">${[from, ...(part === null ? [] : [part]), ...fields].map(valueOf)}</dl>`

const drawnOf = ({ tail, home, sections }: LineRead): Drawn => ({
  tail,
  home,
  open: LineRead.placesWithCode(sections)[0],
})

/** A line read as what it is: docs/specs/004-interface-design/pages.md, "A line". */
export const lineReadOf = (read: LineRead): Html => {
  const drawn = drawnOf(read)
  return html`<div class="said-there">
      ${read.sections.map((section) => sectionOf(section, drawn))}
    </div>
    ${valuesOf(read)}`
}

/** The same without what its page says above it: the first row, or what broke in a report of a crash. */
const withoutItsWords = (first: Section, drawn: Drawn): readonly Html[] => {
  if (first.is === 'crash') return [crashedOf(first)]
  if (first.is !== 'said') return [sectionOf(first, drawn)]
  return first.rows.length > 1 ? [rowsOf(first.rows.slice(1), null)] : []
}

/** What is left of a line below what it says. Of one row that is nothing. */
export const lineBelowOf = (read: LineRead): Html | false => {
  const drawn = drawnOf(read)
  const all = read.sections.flatMap((section, nth) =>
    nth === 0 ? withoutItsWords(section, drawn) : [sectionOf(section, drawn)],
  )
  return all.length > 0 && html`<div class="said-there">${all}</div>`
}
