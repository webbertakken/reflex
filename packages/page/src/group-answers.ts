import { capital, type GroupAnswer, type HappenedPage, type PartOfAnswer } from '@reflex/handover'
import { smallColumns } from './columns.ts'
import { behind, groupAt, many, markedBy, shapeOf, turnOf } from './happened-parts.ts'
import { html, type Html } from './html.ts'

/** So many answers stand whole, and of more groups the others are a list of names with their numbers. */
const WHOLE = 8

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
  const { name, question, often, turn, changed, each, isInOrder } = one
  const isInBar = areParts(one)
  return html`<li>
    <div class="asked">
      <h3>
        <a href="${groupAt(page, name)}">${capital(name)}</a>${changed.slice(0, 1).map(shapeOf)}
      </h3>
      ${question !== null && html`<p>${question}</p>`}
    </div>
    <p class="says"><b>${often}</b>${turnOf(turn)}</p>
    ${isInOrder ? stepsOf(page, one) : html`${isInBar ? '' : smallColumns({ each, span: page.span })}${madeOf(page, one)}`}
  </li>`
}

const listOf = (page: Within, all: readonly GroupAnswer[]): Html =>
  html`<ul class="briefly">
    ${all.map(
      ({ name, often, turn, changed }) =>
        html`<li>
          <a href="${groupAt(page, name)}"
            ><span>${capital(name)}${changed.slice(0, 1).map(shapeOf)}</span
            ><b>${often}</b>${turnOf(turn)}</a
          >
        </li>`,
    )}
  </ul>`

/** What each group of the makers says to its question: docs/specs/004-interface-design/parts.md, "The answers". */
export const answersOf = (page: HappenedPage): Html | false => {
  const [came, quiet] = [
    page.answers.filter(({ isQuiet }) => !isQuiet),
    page.answers.filter(({ isQuiet }) => isQuiet),
  ]
  // Of many groups those with a change come first, and otherwise all stand as their makers wrote them.
  const isAll = came.length <= WHOLE + 1
  const inOrder = isAll
    ? came
    : came.toSorted(
        (one, other) => Number(other.changed.length > 0) - Number(one.changed.length > 0),
      )
  const [whole, others] = isAll ? [came, []] : [inOrder.slice(0, WHOLE), inOrder.slice(WHOLE)]
  return (
    page.answers.length > 0 &&
    html`<section class="answers">
      <h2>${page.isAsked ? 'Your questions' : 'What people did'}</h2>
      <ul class="whole">
        ${whole.map((one) => answerOf(page, one))}
      </ul>
      ${others.length > 0 && listOf(page, others)}${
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
