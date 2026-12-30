import type { LinePage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'
import { lineBelowOf, valuesOf } from './line-read.ts'
import { linesAroundOf } from './lines-around.ts'

/** Words that are longer than this stand in smaller letters, so that all of them can be read at once. */
const LONG = 120

/** What it says, what it carries, and what came around it: pages.md, "The page of a line". */
export const linePageOf = ({
  level,
  source,
  said,
  written,
  read,
  fault,
  around,
  back,
}: LinePage): Html =>
  html`<div class="lines">
    <header class="how-now one-fault ${level} ${said.length > LONG && 'long'}">
      <p class="stands">
        <a class="back" href="${back}">‹ Lines</a>
        <span class="level">${LevelSign.of(level)}</span>
        <b
          >${level === 'error' || level === 'warn' ? LevelSign.called(level) : 'Line'} from
          ${source}</b
        >
      </p>
      <h1>${said}</h1>
      <p>${written}</p>
      ${
        fault !== null &&
        html`<p class="is-problem">
          <b>${fault.state}</b> ${fault.says} <a href="${fault.to}">${fault.whole}</a>
        </p>`
      }
    </header>
    <div class="one-seen">
      <section id="line" class="one-line ${level}">
        ${lineBelowOf(read)} ${valuesOf(read)}
        <details class="as-written">
          <summary>As it was written</summary>
          <pre tabindex="0">${read.line}</pre>
        </details>
      </section>
      ${linesAroundOf(around, false)}
    </div>
  </div>`
