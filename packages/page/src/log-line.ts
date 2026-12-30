import type { LinePage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'
import { lineReadOf } from './line-read.ts'
import { linesAroundOf } from './lines-around.ts'
import { aroundLines } from './lines-head.ts'

/** One line in the place of the list: docs/specs/004-interface-design/pages.md, "A line". */
export const linePageOf = (page: LinePage): Html =>
  aroundLines(
    page,
    html`<section class="of-fault ${page.read.level}">
      <p><a class="back" href="${page.back}">‹ Lines</a></p>
      <section id="line" class="one-line">
        <header>
          <h1>
            <span class="level">${LevelSign.of(page.read.level)}</span>
            ${LevelSign.called(page.read.level)} <time>${page.read.at}</time>
          </h1>
          ${
            page.around === null &&
            html`<a class="to-around" href="${page.toAround}">Lines around it</a>`
          }
        </header>
        ${lineReadOf(page.read)}
      </section>
      ${
        page.fault !== null &&
        html`<p class="is-problem">
          <b>${page.fault.state}</b>
          <a href="${page.fault.to}"
            >${page.fault.says.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</a
          >
        </p>`
      }
      ${page.around !== null && linesAroundOf(page.around)}
    </section>`,
  )
