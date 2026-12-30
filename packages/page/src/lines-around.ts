import type { AroundOne, LineInRow } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'
import { lineSaidOf } from './line-said.ts'

const rowOf = (row: LineInRow, isWide: boolean): Html =>
  html`${row.day !== null && html`<li class="new-day">${row.day}</li>`}
    <li class="row-of-line ${row.level}" ${row.isThis && html`aria-current="true"`}>
      <time>${row.at}</time
      ><span class="level">${LevelSign.of(row.level)}</span
      >${isWide && html`<span class="source">${row.from}</span>`}<a class="text" href="${row.to}"
        >${lineSaidOf(row)}</a
      >
    </li>`

const edgeOf = (to: string | null, says: string): Html | false =>
  to !== null && html`<p class="edge"><a href="${to}">${says}</a></p>`

/** The lines before and after one, with that one marked. On a page that is about more they can be closed. */
export const linesAroundOf = (around: AroundOne, canClose: boolean): Html =>
  html`<section id="around" class="around ${around.isWide && 'wide'}">
    <header>
      <h2>Before and after it, from ${around.isWide ? 'every source' : 'the same source'}</h2>
      <a href="${around.other}">${around.isWide ? 'Only the same source' : 'Every source'}</a>
      ${canClose && html`<a href="${around.close}">Close</a>`}
    </header>
    ${edgeOf(around.earlier, 'Earlier lines')}
    <ol>
      ${around.lines.map((row) => rowOf(row, around.isWide))}
    </ol>
    <div id="later">${edgeOf(around.later, 'Later lines')}</div>
  </section>`
