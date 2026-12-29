import type { Beat, FirstPage, Health, Lane, VitalTold } from '@reflex/handover'
import { Wording } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

const RING = html`<circle cx="8" cy="8" r="6" class="open" />`

/** A shape of its own for each, for whoever does not see its colour. */
const SHAPES: Readonly<Record<Health, Html>> = {
  'no answer': RING,
  failing: html`<path d="M8 1l7.5 14H.5z" />`,
  'had errors': html`<path d="M8 .5L15.5 8 8 15.5.5 8z" />`,
  silent: RING,
  'in repair': html`<path d="M8 1a7 7 0 1 0 7 7h-3.4A3.6 3.6 0 1 1 8 4.4z" />`,
  'over budget': html`<rect x="1.5" y="1.5" width="13" height="13" rx="2" />`,
  well: html`<circle cx="8" cy="8" r="7" />`,
}

/** The word for how a project is, with its shape. */
export const healthOf = ({ health, word }: Lane): Html =>
  html`<span class="health is-${health.replaceAll(' ', '-')}"
    ><svg viewBox="0 0 16 16" aria-hidden="true">${SHAPES[health]}</svg>${word}</span
  >`

/** Two letters at most, by which a name is known before it is read. */
export const faceOf = (project: string): Html => {
  const [first = '', second = ''] = project
    .slice(project.indexOf('/') + 1)
    .split(/[^\p{L}\d]+/u)
    .map((word) => word.slice(0, 1))
  return html`<span class="face" aria-hidden="true">${first.toUpperCase()}${second}</span>`
}

const ARROWS = { up: 'M2 11L8 4l6 7z', down: 'M2 5l6 7 6-7z' }

export const vitalOf = ({ count, of, before, to }: VitalTold): Html =>
  html`<p class="vital">
    <b>${count}</b> <span>${of}</span>
    <small
      >${to && html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ARROWS[to]}" /></svg>`}${before}</small
    >
  </p>`

const HOUR = 10
const TALL = 32

/** A column for each of these hours, as far up as its count goes. A quiet hour among busy ones is still seen. */
export const columns = (counts: readonly number[], heightOf: (hour: number) => number): string =>
  counts
    .map((count, hour) =>
      count === 0
        ? ''
        : `M${hour * HOUR + HOUR / 2} ${TALL}v-${Math.max(3, Math.round(heightOf(hour) * TALL))}`,
    )
    .join('')

/** How much there was in each of the last 24 hours, red where something went wrong. */
export const beatOf = ({ ran, errors, says }: Beat): Html => {
  const most = Math.max(1, ...ran)
  const heightOf = (hour: number): number => Math.sqrt((ran[hour] ?? 0) / most)
  return html`<svg
    class="beat"
    role="img"
    aria-label="${Wording.text(says)}"
    viewBox="0 0 ${24 * HOUR} ${TALL}"
    preserveAspectRatio="none"
  >
    <path class="floor" d="M0 ${TALL}H${24 * HOUR}" />
    <path d="${columns(ran, heightOf)}" />
    <path class="wrong" d="${columns(errors, (hour) => Math.max(0.3, heightOf(hour)))}" />
  </svg>`
}

const laneOf = (lane: Lane): Html => {
  const { project, says, vital, beat } = lane
  return html`<li class="lane">
    ${faceOf(project)}
    <div class="named">
      <h3><a href="/${project}">${Sentence.name(project)}</a></h3>
      ${healthOf(lane)}
    </div>
    ${vital && vitalOf(vital)} ${beat && beatOf(beat)}
    <p class="why">${Sentence.plain(says)}</p>
  </li>`
}

/** Every project with how it is: docs/specs/004-interface-design/pages.md, "The lanes". */
export const lanesOf = ({ lanes }: FirstPage): Html | false =>
  lanes.length > 0 &&
  html`<section class="lanes" aria-labelledby="projects">
    <h2 id="projects">
      Projects<span class="hours" aria-hidden="true"
        ><span>24 hours ago</span><span>now</span></span
      >
    </h2>
    <ul>
      ${lanes.map(laneOf)}
    </ul>
  </section>`
