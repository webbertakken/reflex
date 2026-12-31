import { capital, type GroupAnswer, type HappenedPage, type PartOfAnswer } from '@reflex/handover'
import { smallColumns } from './columns.ts'
import { behind, groupAt, judgedTurnOf, many, markedBy, shapeOf } from './happened-parts.ts'
import { html, type Html } from './html.ts'

/** So many answers stand whole, the first of its makers. The others are behind a press, each with its number. */
const WHOLE = 4

/** So many of those are named before that press. */
const NAMED = 3

type Within = Pick<HappenedPage, 'project' | 'span'>

const PERCENT = 1000

/** One bar for the whole, in which each part has as much as its share. */
const barOf = (parts: readonly PartOfAnswer[]): Html => {
  const widths = parts.map(({ share }) => Math.round(PERCENT * Number(share)) / 10)
  return html`<svg class="parts" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
    <rect class="rest" width="100" height="8" />
    ${widths.map((width, nth) => {
      const from = widths.slice(0, nth).reduce((sum, one) => sum + one, 0)
      return html`<rect
        class="p${nth}"
        x="${from.toFixed(1)}"
        width="${Math.max(0.5, width - 0.4).toFixed(1)}"
        height="8"
      />`
    })}
  </svg>`
}

const partOf = (page: Within, one: PartOfAnswer, isInBar: boolean, nth: number): Html => {
  const { name, path, at, says, verdict } = one
  const its = html`${isInBar && html`<i class="p${nth}"></i>`}${markedBy(verdict)}<span
      >${name}</span
    ><b>${says}</b>`
  return html`<li ${path !== null && html`title="${path}"`}>
    ${at === null ? html`<span>${its}</span>` : html`<a href="${behind(page, at)}">${its}</a>`}
  </li>`
}

const areParts = ({ most }: GroupAnswer): boolean =>
  most.length > 0 && most.every(({ share }) => share !== null)

/** What a number is made of: one bar, and under it the largest parts by name. */
const madeOf = (page: Within, answer: GroupAnswer): Html | false => {
  const { most, others } = answer
  const isInBar = areParts(answer)
  return (
    most.length > 0 &&
    html`${isInBar && barOf(most)}
      <ul class="made-of">
        ${most.map((part, nth) => partOf(page, part, isInBar, nth))}${
          others > 0 && html`<li><span>and ${many(others)} more</span></li>`
        }
      </ul>`
  )
}

/** Steps that follow on each other, each with a bar as long as many came to it. */
const stepsOf = (page: Within, { most }: GroupAnswer): Html =>
  html`<ol class="its-steps">
    ${most.map(
      ({ name, at, now, share, verdict }) =>
        html`<li class="seen">
          <span class="what"
            >${markedBy(verdict)}${at === null ? name : html`<a href="${behind(page, at)}">${name}</a>`}</span
          ><svg class="share" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
            <rect width="${(100 * Number(share)).toFixed(1)}" height="8" /></svg
          ><b>${many(now)}</b>
        </li>`,
    )}
  </ol>`

/** What a group says to its question: the number, how it went, and what it is made of. */
const answerOf = (page: Within, one: GroupAnswer): Html => {
  const { name, question, often, turn, judged, changed, each, isInOrder, of, byFew } = one
  const isInBar = areParts(one)
  return html`<li>
    <div class="asked">
      <h3>
        <a href="${groupAt(page, name)}">${capital(name)}</a>${changed.slice(0, 1).map(shapeOf)}
      </h3>
      ${question !== null && html`<p>${question.replace(/(?<=[.?!])\s.*$/s, '')}</p>`}
    </div>
    <p class="says">
      <b>${often}</b
      >${of !== null && html`<span class="of">${of}</span>`}${judgedTurnOf(turn, judged)}
    </p>
    ${isInOrder ? stepsOf(page, one) : html`${isInBar ? '' : smallColumns({ each, span: page.span })}${madeOf(page, one)}`}${byFew !== null && html`<p class="by-few">${byFew}</p>`}
  </li>`
}

const listOf = (page: Within, all: readonly GroupAnswer[]): Html =>
  html`<ul class="briefly">
    ${all.map(
      ({ name, now, often, of, turn, judged, changed }) =>
        html`<li>
          <a href="${groupAt(page, name)}"
            ><span>${capital(name)}${changed.slice(0, 1).map(shapeOf)}</span
            ><b>${often}</b
            >${now === 0 && of !== null && html` <small>${of}</small>`}${judgedTurnOf(turn, judged)}</a
          >
        </li>`,
    )}
  </ul>`

/** What each group of the makers says to its question: docs/specs/004-interface-design/parts.md, "The answers". */
export const answersOf = (page: HappenedPage): Html | false => {
  // Where nobody named a group none of them has a question, and then what is there says it all the same.
  const isAnyTelling = page.answers.some(({ isTelling }) => isTelling)
  const whole = page.answers
    .filter(({ isTelling, isQuiet }) => (isAnyTelling ? isTelling : !isQuiet))
    .slice(0, WHOLE)
  const others = page.answers.filter((one) => !whole.includes(one) && !one.isQuiet)
  const quiet = page.answers.filter(({ isQuiet }) => isQuiet)
  const more = others.slice(0, NAMED).map(({ name }) => capital(name))
  return (
    page.answers.length > 0 &&
    html`<section class="answers">
      <h2>How it is used</h2>
      <ul class="whole">
        ${whole.map((one) => answerOf(page, one))}
      </ul>
      ${
        others.length > 0 &&
        html`<details class="fold">
          <summary>
            ${others.length > NAMED ? `${many(others.length)} more, such as` : 'Also counted:'}
            ${more.join(', ')}
          </summary>
          ${listOf(page, others)}
        </details>`
      }${
        quiet.length > 0 &&
        html`<details class="fold">
          <summary>
            ${quiet.length === 1 ? 'One of which nothing came' : `${many(quiet.length)} of which nothing came`}
          </summary>
          ${quiet.map(
            ({ name }, nth) => html`${nth > 0 && ', '}<a href="${groupAt(page, name)}">${name}</a>`,
          )}
        </details>`
      }
    </section>`
  )
}
