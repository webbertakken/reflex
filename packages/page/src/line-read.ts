import type { LineRead, LineValue } from '@reflex/handover'
import type { CodeRow, Section, StackPlace, StackRun } from '@reflex/lines'
import { html, type Html } from './html.ts'

const placeOf = ({ in: within, file, line }: StackPlace): Html =>
  html`<li>${within !== null && html`<b>${within}</b> `}<span>${file}:${line}</span></li>`

/** The rows as they were written, the fields at the end of the first one fainter, for they stand below as well. */
const rowsOf = (rows: readonly string[], tail: string | null): Html => {
  const [first = '', ...others] = rows
  const after = others.map((row) => `\n${row}`).join('')
  return tail !== null && first.endsWith(tail)
    ? html`<pre>${first.slice(0, -tail.length)}<i>${tail}</i>${after}</pre>`
    : html`<pre>${rows.join('\n')}</pre>`
}

const runOf = (run: StackRun): Html =>
  run.isOwn
    ? html`<ul class="places">
        ${run.places.map(placeOf)}
      </ul>`
    : html`<details>
        <summary>
          ${run.rows.length} ${run.rows.length === 1 ? 'place' : 'places'} in the runtime
        </summary>
        <pre>${run.rows.join('\n')}</pre>
      </details>`

const codeOf = (rows: readonly CodeRow[]): Html =>
  html`<ol class="code">
    ${rows.map(
      ({ number, text, isMarked }) =>
        html`<li ${isMarked && html`class="marked"`}><i>${number}</i><code>${text}</code></li>`,
    )}
  </ol>`

const sectionOf = (section: Section, tail: string | null): Html => {
  if (section.is === 'said') return rowsOf(section.rows, tail)
  if (section.is === 'stack') return html`${section.runs.map(runOf)}`
  if (section.is === 'code') return codeOf(section.rows)
  if (section.is === 'steps') {
    return html`<ol class="steps">
      ${section.steps.map((step) => html`<li>${step}</li>`)}
    </ol>`
  }
  return html`<pre>${section.said}</pre>
    <p class="crashed">${section.version} on ${section.platform}</p>
    <details>
      <summary>${section.rest.length} more rows of the report</summary>
      <pre>${section.rest.join('\n')}</pre>
    </details>`
}

/** What a line says of itself, with the way to those that say it too and to those that do not. */
export const valueOf = ({ name, value, only, without }: LineValue): Html =>
  html`<div class="value">
    <dt>${name}</dt>
    <dd>
      <span>${value}</span><a href="${only}" aria-label="Only ${name} ${value}">+</a
      ><a href="${without}" aria-label="Without ${name} ${value}">−</a>
    </dd>
  </div>`

/** A line read as what it is: docs/specs/004-interface-design/pages.md, "A line". */
export const lineReadOf = ({ from, part, fields, sections, tail }: LineRead): Html =>
  html`<div class="said-there">${sections.map((section) => sectionOf(section, tail))}</div>
    <dl class="values">${[from, ...(part === null ? [] : [part]), ...fields].map(valueOf)}</dl>`
