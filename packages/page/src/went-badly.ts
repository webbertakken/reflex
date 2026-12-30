import type { BadHours, VersionOut, WentBadly } from '@reflex/handover'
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

const rowOf = (project: string, row: BadHours, isSaid: boolean): Html => {
  const { name, means, count, before, madeOf, timed, at, ask, became } = row
  const lasted = isSaid ? null : row.lasted
  const beside = before !== null && html`<small>the day before ${many(before)}</small>`
  return html`<li class="by-hour">
    <div>
      <h3>${at === null ? name : html`<a href="/${project}/happened/${at}">${name}</a>`}</h3>
      <p>
        ${madeOf === null ? means : `${madeOf}.`}${became !== null && html` <span class="became">${became}</span>`}${
          ask !== null && html` <a class="ask" href="/${project}/${ask}">Find out why</a>`
        }
      </p>
    </div>
    ${
      lasted === null
        ? html`<p class="lasted"><b>${many(count)}</b> ${beside}</p>`
        : html`<p class="lasted">
            <b>${lasted.replace('about ', '')}</b> ${many(count)}
            times${timed !== null && html`, ${many(timed)} of them timed`} ${beside}
          </p>`
    }${hoursOf(row)}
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
  const { held, rows, more, versions, marks } = badly
  // Of one thing that held everybody up the top says for how long.
  const isSaid = held !== null && held.most === null
  return html`<section class="badly" aria-labelledby="badly">
    <h2 id="badly">What went badly <span>in 24 hours</span></h2>
    <ul>
      ${rows.map((row) => rowOf(project, row, isSaid))}
      ${versions.length > 0 && versionsOf(versions)}
    </ul>
    ${
      rows.length > 0 &&
      html`<p class="marks" aria-hidden="true">
        ${marks.map((mark) => html`<span>${mark}</span>`)}<span>now</span>
      </p>`
    }
    ${more !== null && html`<p class="quiet">${more}</p>`}
  </section>`
}
