import type { Divided, FactPage, FaultPage, LineOfFault } from '@reflex/handover'
import { courseOf } from './course.ts'
import { askedOf } from './fact.ts'
import { html, type Html } from './html.ts'
import { lineReadOf } from './line-read.ts'
import { linesAroundOf } from './lines-around.ts'
import { aroundLines, DIGITS } from './lines-head.ts'
import { signOf } from './sign.ts'

const lineOf = ({ says, steps, read, toAround, around }: LineOfFault): Html =>
  html`<section id="line" class="one-line">
      <header>
        <h2>${says}</h2>
        <time>${read.at}</time>
        <nav aria-label="Which line">
          ${steps.map(({ says: step, to }) =>
            to === null
              ? html`<span aria-disabled="true">${step}</span>`
              : html`<a href="${to}">${step}</a>`,
          )}
        </nav>
        ${around === null && html`<a class="to-around" href="${toAround}">Lines around it</a>`}
      </header>
      ${lineReadOf(read)}
    </section>
    ${around !== null && linesAroundOf(around, true)}`

const investigationOf = (page: FactPage): Html =>
  html`<section class="investigation" aria-label="Its investigation">${askedOf(page)}</section>`

const dividedOf = ({ called, between }: Divided): Html =>
  html`<h2>${called}</h2>
    <ul>
      ${between.map(
        ({ name, came, share }) =>
          html`<li title="${name}">
            <span class="name">${name}</span> <b>${DIGITS.format(came)}</b>
            <svg viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true">
              <rect width="100" height="2" />
              <rect class="share" width="${Math.round(share * 10) / 10}" height="2" />
            </svg>
          </li>`,
      )}
    </ul>`

/** One fault in the place of the list: docs/specs/004-interface-design/pages.md, "The page of a fault". */
export const faultPageOf = (page: FaultPage): Html =>
  aroundLines(
    page,
    html`<section class="of-fault ${page.level}">
        ${page.investigation !== null && investigationOf(page.investigation)}
        ${courseOf(page.course, 600, 40)}
        ${
          page.line === null
            ? html`<p class="none">That line is not kept any more.</p>`
            : lineOf(page.line)
        }
      </section>
      <aside class="divided" aria-label="How it divides">${page.divided.map(dividedOf)}</aside>`,
    html`<header class="how-now one-fault ${page.level}">
      <p class="stands">
        <a class="back" href="${page.back}">‹ Errors</a>
        <span class="level">${signOf(page.level === 'error' ? 'over' : 'over once')}</span>
        <b>${page.level === 'error' ? 'Error' : 'Warning'}, ${page.state.toLowerCase()}</b>
        <span>${page.arose}</span>
      </p>
      <h1>${page.said.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</h1>
      <p>${page.came}</p>
      ${
        page.problem !== null &&
        html`<p class="is-problem">
          It is problem ${page.problem.number}:
          <a href="${page.problem.to}">${page.problem.says}</a>
        </p>`
      }
      ${
        page.choices.length > 0 &&
        html`<div class="acts">
          ${page.choices.map(
            ({ says, name, follows }) =>
              html`<form method="post" action="${page.list}/${page.number}">
                <button name="does" value="${name}">${says}</button>
                <span>${follows}</span>
              </form>`,
          )}
        </div>`
      }
    </header>`,
  )
