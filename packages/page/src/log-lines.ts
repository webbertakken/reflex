import type { LineRow, LinesNote, LinesPage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { aroundLines, SHORT, tabsOf } from './lines-head.ts'

const lineOf = (row: LineRow): Html =>
  html`<li class="row-of-line ${row.level}">
    <time>${row.at}</time><span class="level">${SHORT[row.level]}</span
    ><span class="source">${row.project !== null && html`<b>${row.project}</b> `}${row.from}</span
    ><a class="text" href="${row.to}"
      ><i>${row.part}</i>${row.said}<i>${row.fields}</i>${
        row.more > 0 && html`<i class="more">+${row.more} ${row.more === 1 ? 'row' : 'rows'}</i>`
      }</a
    >${row.times > 1 && html`<b class="again"><span class="vh">came </span>× ${row.times}</b>`}
  </li>`

const rowOf = (row: LineRow | LinesNote): Html =>
  row.is === 'line'
    ? lineOf(row)
    : html`<li class="${row.is === 'day' ? 'new-day' : 'not-kept'}">${row.says}</li>`

/** The log lines, the newest at the bottom: docs/specs/004-interface-design/pages.md, "The page of lines". */
export const linesPageOf = (page: LinesPage): Html =>
  aroundLines(
    page,
    html`<section class="list">
      <h1 class="vh">Lines of ${page.whose}, ${page.time}</h1>
      <div class="tabs">
        ${tabsOf(page, 'Lines')} ${page.quiet !== null && html`<p class="note">${page.quiet}</p>`}
      </div>
      ${page.none !== null && html`<p class="none">${page.none}</p>`}
      <div class="stream">
        <div>
          ${page.older !== null && html`<p class="edge"><a href="${page.older}">Older lines</a></p>`}
          <ol>
            ${page.rows.map(rowOf)}
          </ol>
          ${page.newer !== null && html`<p class="edge"><a href="${page.newer}">Newer lines</a></p>`}
        </div>
      </div>
    </section>`,
  )
