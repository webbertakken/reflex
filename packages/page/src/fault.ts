import type {
  CourseOfFault,
  Divided,
  FactPage,
  FaultPage,
  LineOfFault,
  ProblemOfFault,
} from '@reflex/handover'
import { fullFormsOf } from './choices.ts'
import { askedOf } from './fact.ts'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'
import { whatItCarriesOf } from './line-read.ts'
import { linesAroundOf } from './lines-around.ts'
import { DIGITS, edgesOf, isLong, timesOf } from './lines-head.ts'

const HIGH = 40

/** The least that is seen of a column: one time beside many. */
const LOWEST = 3

/** How often it came in each stretch of the time. Each column leads to that time alone. */
const stripOf = ({ columns }: CourseOfFault): Html => {
  const most = Math.max(...columns.map(({ came }) => came))
  return html`<svg
      class="strip"
      viewBox="0 0 ${columns.length} ${HIGH}"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      ${columns.map(({ came, says, to }, nth) => {
        const high = Math.max(LOWEST, Math.round((came / most) * HIGH))
        return html`<a href="${to}" tabindex="-1">
          <title>${says}</title>
          <rect class="hit" x="${nth}" y="0" width="1" height="${HIGH}" />
          ${
            came > 0 &&
            html`<rect
              class="came"
              x="${nth}.14"
              y="${HIGH - high}"
              width=".72"
              height="${high}"
            />`
          }</a
        >`
      })}
    </svg>
    <ul class="vh" aria-label="When it came">
      ${columns.filter(({ came }) => came > 0).map(({ says }) => html`<li>${says}</li>`)}
    </ul>`
}

const courseOf = (course: CourseOfFault): Html =>
  html`<section class="its-course" aria-label="When it came">
    <div>
      ${timesOf(course)} ${course.most !== null && html`<p class="note">${course.most}</p>`}
    </div>
    ${course.columns.length > 0 && html`${stripOf(course)} ${edgesOf(course)}`}
  </section>`

const investigationOf = (page: FactPage): Html =>
  html`<section class="investigation" aria-label="Its investigation">${askedOf(page)}</section>`

const problemOf = ({ number, says, to }: ProblemOfFault): Html =>
  html`<p class="is-problem">It is problem ${number}: <a href="${to}">${says}</a></p>`

const lineOf = ({ says, said, steps, read }: LineOfFault): Html =>
  html`<section id="line" class="one-line">
    <header>
      <h2>${says}</h2>
      <time>${read.at}</time>
      ${
        steps.length > 0 &&
        html`<nav aria-label="Which line">
          ${steps.map(({ says: step, to }) =>
            to === null
              ? html`<span aria-disabled="true">${step}</span>`
              : html`<a href="${to}">${step}</a>`,
          )}
        </nav>`
      }
    </header>
    ${said !== null && html`<p class="its-words">${said}</p>`} ${whatItCarriesOf(read)}
  </section>`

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

/** One fault by itself: docs/specs/004-interface-design/pages.md, "The page of a fault". */
export const faultPageOf = (page: FaultPage): Html => {
  const { level, state, said, source, arose, came, problem, investigation, course, choices } = page
  const { line, around, divided } = page
  return html`<div class="lines">
    <header
      class="how-now one-fault ${level} ${isLong(said.map(({ text }) => text).join('')) && 'long'}"
    >
      <div>
        <p class="stands">
          <a class="back" href="${page.back}">‹ Errors</a>
          <span class="level">${LevelSign.of(level)}</span>
          <b>${LevelSign.called(level)}, ${state.toLowerCase()}</b>
          <span>from ${source}</span>
          ${arose !== null && html`<span>${arose}</span>`}
        </p>
        <h1>${said.map(({ text, isBlank }) => (isBlank ? html`<i>${text}</i>` : text))}</h1>
        <p>${came}</p>
        ${problem !== null && problemOf(problem)}
        ${investigation !== null && investigationOf(investigation)}
        ${course !== null && courseOf(course)}
      </div>
      ${
        choices.length > 0 &&
        html`<section class="acts" aria-label="What to do with it">
          ${fullFormsOf(choices, { to: page.address, first: '', next: '' })}
        </section>`
      }
    </header>
    <div class="one-seen">
      <div>
        ${
          line === null
            ? html`<p id="line" class="none">That line is not kept any more.</p>`
            : lineOf(line)
        }
        ${
          divided.length > 0 &&
          html`<section class="divided" aria-label="How it divides">
            ${divided.map(dividedOf)}
          </section>`
        }
      </div>
      ${around !== null && linesAroundOf(around)}
    </div>
  </div>`
}
