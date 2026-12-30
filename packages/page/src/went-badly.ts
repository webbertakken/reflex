import type { BadHours, VersionOut, Waited, WentBadly } from '@reflex/handover'
import { many } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { columns } from './lanes.ts'
import { versionOf } from './to-the-letter.ts'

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

/** For how long, where the top of the page does not say it. */
const waitedOf = ({ longest, half, timed }: Waited): Html =>
  html` The longest took
  ${longest}${half !== null && `, and ${half}`}${timed !== null && `, by ${many(timed)} that were timed`}.`

const rowOf = (project: string, row: BadHours): Html => {
  const { name, means, count, beside, madeOf, waited, at, ask, became, stands } = row
  return html`<li class="by-hour">
    <div>
      <h3>${at === null ? name : html`<a href="/${project}/happened/${at}">${name}</a>`}</h3>
      <p>
        ${madeOf === null ? means : `${madeOf}.`}${waited !== null && waitedOf(waited)}${
          became !== null && html` <span class="became">${became}</span>`
        }${stands !== null && ` ${stands}`}${ask !== null && html` <a class="ask" href="/${project}/${ask}">Find out why</a>`}
      </p>
    </div>
    <p class="often"><b>${many(count)}</b> ${beside !== null && html`<small>${beside}</small>`}</p>
    ${hoursOf(row)}
  </li>`
}

/** Each version where it came out on the clock. */
const versionsOf = (versions: readonly VersionOut[]): Html =>
  html`<li class="by-hour out">
    <div>
      <h3>New versions</h3>
      <p>
        ${versions.map(({ name, at }, nth) => html`${nth > 0 && ', '}${versionOf(name)} at ${at}`)}
      </p>
    </div>
    <b>${many(versions.length)}</b>
    <svg aria-hidden="true" height="16">
      ${versions.map(
        ({ place }) =>
          html`<svg x="${(100 * place).toFixed(2)}%" overflow="visible">
            <path d="M0 1l7 7-7 7-7-7z" />
          </svg>`,
      )}
    </svg>
  </li>`

/** What should not have happened, on one clock with what came out: docs/specs/004-interface-design/parts.md, "The clock". */
export const badlyOf = (project: string, badly: WentBadly): Html => {
  const { heldKnownFrom, rows, more, versions, marks } = badly
  return html`<section class="badly" aria-labelledby="badly">
    <h2 id="badly">What went badly <span>in 24 hours</span></h2>
    <ul>
      ${rows.map((row) => rowOf(project, row))} ${versions.length > 0 && versionsOf(versions)}
    </ul>
    ${
      rows.length > 0 &&
      html`<p class="marks" aria-hidden="true">
        ${marks.map((mark) => html`<span>${mark}</span>`)}<span>now</span>
      </p>`
    }
    ${more !== null && html`<p class="quiet">${more}</p>`}
    ${heldKnownFrom !== null && html`<p class="quiet">${heldKnownFrom}</p>`}
  </section>`
}
