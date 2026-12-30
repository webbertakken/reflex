import type { LineRow, LinesNote, LinesPage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { levelOf } from './level.ts'
import { aroundLines, howNowOf, tabsOf } from './lines-head.ts'

const lineOf = (row: LineRow): Html => {
  const { sign, word } = levelOf(row.level)
  return html`<li class="row-of-line ${row.level}">
    <time>${row.at}</time>${sign}<span class="source"
      >${row.project !== null && html`<b>${row.project}</b> `}${row.from}</span
    ><a class="text" href="${row.to}"
      >${word}<i>${row.part}</i>${row.said}${row.fields.map(
        ({ name, value }) => html` <i>${name}</i> <span>${value}</span>`,
      )}${
        row.more > 0 && html` <i class="more">+${row.more} ${row.more === 1 ? 'row' : 'rows'}</i>`
      }</a
    >${row.times > 1 && html`<b class="again"><span class="vh">came </span>× ${row.times}</b>`}
  </li>`
}

const rowOf = (row: LineRow | LinesNote): Html =>
  row.is === 'line'
    ? lineOf(row)
    : html`<li class="${row.is === 'day' ? 'new-day' : 'not-kept'}">${row.says}</li>`

/** Whether lines still come, and then the lines, the newest at the bottom: pages.md, "The page of lines". */
export const linesPageOf = (page: LinesPage): Html =>
  aroundLines(
    page,
    html`<section class="list">
      <div class="tabs">
        ${tabsOf(page, 'Lines')}
        ${
          (page.reach !== null || page.loudest !== null) &&
          html`<p class="reach">
            <span class="so-far">${page.reach}</span>
            ${
              page.loudest !== null &&
              html`${page.loudest.says} <a href="${page.loudest.to}">Without them</a>`
            }
          </p>`
        }
      </div>
      <div class="stream">
        <div>
          ${page.older !== null && html`<p class="edge"><a href="${page.older}">Older lines</a></p>`}
          ${
            page.longer !== null &&
            html`<p class="none"><a href="${page.longer.to}">${page.longer.says}</a></p>`
          }
          <ol>
            ${page.rows.map(rowOf)}
          </ol>
          ${page.newer !== null && html`<p class="edge"><a href="${page.newer}">Newer lines</a></p>`}
        </div>
      </div>
    </section>`,
    howNowOf(page.now),
  )
