import type { HeldUp, ProjectPage } from '@reflex/handover'
import { many } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { beatOf, columns, healthOf, legendOf, marksIn, vitalOf, whyOf } from './lanes.ts'
import { Sentence } from './sentence.ts'

const WIDE = 10
const TALL = 32

/** What each of the last days brought, of which the running one is not over. */
const daysOf = ({ days, saysDays, week }: ProjectPage['top']): Html => {
  const counts = days.map(({ count }) => count)
  const most = Math.max(1, ...counts)
  const heightOf = (nth: number): number => Number(counts[nth]) / most
  const last = days.length - 1
  const only = (isLast: boolean) =>
    counts.map((count, nth) => ((nth === last) === isLast ? count : 0))
  return html`<figure class="days">
    <svg
      class="beat"
      role="img"
      aria-label="${[saysDays, week].filter((one) => one !== null).join(', ')}"
      viewBox="0 0 ${days.length * WIDE} ${TALL}"
      preserveAspectRatio="none"
    >
      <path class="floor" d="M0 ${TALL}H${days.length * WIDE}" />
      <path d="${columns(only(false), heightOf)}" />
      <path class="today" d="${columns(only(true), heightOf)}" />
    </svg>
    <figcaption aria-hidden="true">
      <span>${days[0]?.name}</span>${week !== null && html`<span>${week}</span>`}<span>today</span>
    </figcaption>
  </figure>`
}

/** For how long people and agents were held up, which no number of times says. */
const heldOf = ({ name, longest, half, timed, before, whose }: HeldUp): Html =>
  html`<p class="held-up">
    <span class="longest">The longest wait was <b>${longest}.</b></span>
    <span class="for">
      <b>${name}</b
      >${half !== null && `: ${half}`}${timed !== null && `, by ${many(timed)} that were timed`}.
      ${before !== null && `${Sentence.capital(before)}.`}
      ${whose !== null && `${Sentence.capital(whose)}.`}
    </span>
  </p>`

/** The lane of the first page, grown: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const topOf = ({ project, top, badly, isForItsPages }: ProjectPage): Html => {
  const { lane, usual, days } = top
  // Its hours stand on one clock with those of what went badly.
  return html`<header class="grown${badly !== null && !isForItsPages && ' clocked'}">
    <div class="who">
      ${KnownBy.face(project)}
      <div>
        <h1>${Sentence.name(project)}</h1>
        ${healthOf(lane)}
      </div>
    </div>
    ${
      lane.vital &&
      html`<div class="much">
        ${vitalOf(lane.vital, { isAmongLanes: false })}${usual !== null && html`<p>${usual}</p>`}
      </div>`
    }
    <div class="lately">
      ${days.length > 0 && daysOf(top)}${
        lane.beat &&
        html`<figure>
          ${beatOf(lane.beat)}
          <figcaption aria-hidden="true"><span>24 hours ago</span><span>now</span></figcaption>
        </figure>`
      }
    </div>
    ${legendOf([...marksIn([lane]), ...(days.length > 0 ? (['now'] as const) : [])])}
    ${badly?.held && heldOf(badly.held)}
    ${(lane.reasons.length > 0 || lane.says !== null) && html`<p class="reason">${whyOf(lane)}</p>`}
  </header>`
}
