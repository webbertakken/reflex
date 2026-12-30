import type { BadHours, HeldUp, WentBadly } from '@reflex/handover'
import { many } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { columns } from './lanes.ts'

const WIDE = 240
const TALL = 32

const hoursOf = ({ hours, when }: BadHours): Html => {
  const most = Math.max(...hours)
  return html`<svg
    class="beat"
    role="img"
    aria-label="${when}"
    viewBox="0 0 ${WIDE} ${TALL}"
    preserveAspectRatio="none"
  >
    <path class="floor" d="M0 ${TALL}H${WIDE}" />
    <path class="held" d="${columns(hours, (nth) => Number(hours[nth]) / most)}" />
  </svg>`
}

const rowOf = (project: string, row: BadHours): Html => {
  const { name, means, count, lasted, at } = row
  return html`<li class="by-hour">
    <div>
      <h3>${at === null ? name : html`<a href="/${project}/happened/${at}">${name}</a>`}</h3>
      <p>${means}</p>
    </div>
    ${
      lasted === null
        ? html`<b>${many(count)}</b>`
        : html`<p class="lasted"><b>${lasted.replace('about ', '')}</b> ${many(count)} times</p>`
    }${hoursOf(row)}
  </li>`
}

/** Each version where it came out on the clock. */
const versionsOf = ({ versions, lastVersion }: WentBadly): Html =>
  html`<li class="by-hour out">
    <h3>New versions</h3>
    <b>${many(versions.length)}</b>
    <svg role="img" aria-label="${lastVersion}" height="16">
      ${versions.map(
        (at) =>
          html`<svg x="${(100 * at).toFixed(2)}%" overflow="visible">
            <path d="M0 1l7 7-7 7-7-7z" />
          </svg>`,
      )}
    </svg>
  </li>`

/** For how long people and agents were held up, which no number of times says. */
const heldOf = ({ lasted, most, when }: HeldUp): Html =>
  html`<p class="held-up">
    <b>${lasted}</b>
    <span>
      held up, all who waited added up.
      ${most !== null && html`<b>${most.name}</b> took ${most.lasted} of it.`}
      ${when !== null && `${when}.`}
    </span>
  </p>`

/** What should not have happened, on one clock with what came out: docs/specs/004-interface-design/parts.md, "The clock". */
export const badlyOf = (project: string, badly: WentBadly): Html => {
  const { held, rows, more, spared, versions, marks } = badly
  return html`<section class="badly" aria-labelledby="badly">
    <h2 id="badly">What went badly <span>in 24 hours</span></h2>
    ${held && heldOf(held)}
    <ul>
      ${rows.map((row) => rowOf(project, row))} ${versions.length > 0 && versionsOf(badly)}
    </ul>
    ${
      rows.length > 0 &&
      html`<p class="marks" aria-hidden="true">
        ${marks.map((mark) => html`<span>${mark}</span>`)}<span>now</span>
      </p>`
    }
    ${more !== null && html`<p class="quiet">${more}</p>`}
    ${spared !== null && html`<p class="spared">Nothing of ${spared}.</p>`}
  </section>`
}
