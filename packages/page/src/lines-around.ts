import type { AroundOne, LineInRow } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { SHORT } from './lines-head.ts'

const rowOf = ({ at, level, from, first, more, isThis, to }: LineInRow): Html =>
  html`<li class="row-of-line ${level}" ${isThis && html`aria-current="true"`}>
    <time>${at}</time><span class="level">${SHORT[level]}</span><span class="source">${from}</span
    ><a class="text" href="${to}"
      >${first}${more > 0 && html` <i>+${more} ${more === 1 ? 'row' : 'rows'}</i>`}</a
    >
  </li>`

const edgeOf = (to: string | null, says: string): Html | false =>
  to !== null && html`<p class="edge"><a href="${to}">${says}</a></p>`

/** The lines before and after one, with that one marked. */
export const linesAroundOf = (around: AroundOne): Html =>
  html`<section id="around" class="around">
    <header>
      <h2>Around it, ${around.isWide ? 'every source' : 'the same source'}</h2>
      <a href="${around.other}">${around.isWide ? 'Only the same source' : 'Every source'}</a>
      <a href="${around.close}">Close</a>
    </header>
    ${edgeOf(around.earlier, 'Earlier lines')}
    <ol>
      ${around.lines.map(rowOf)}
    </ol>
    <div id="later">${edgeOf(around.later, 'Later lines')}</div>
  </section>`
