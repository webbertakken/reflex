import type { Beat, FirstPage, Health, Lane, VitalTold } from '@reflex/handover'
import { Wording } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { Sentence } from './sentence.ts'

const RING = html`<circle cx="8" cy="8" r="6" class="open" />`

const DIAMOND = html`<path d="M8 .5L15.5 8 8 15.5.5 8z" />`

/** A shape of its own for each, for whoever does not see its colour. */
const SHAPES: Readonly<Record<Health, Html>> = {
  'no answer': RING,
  failing: html`<path d="M8 1l7.5 14H.5z" />`,
  'has errors': DIAMOND,
  'had errors': html`<path d="M8 .5L15.5 8 8 15.5.5 8z" class="open" />`,
  silent: RING,
  'in repair': html`<path d="M8 1a7 7 0 1 0 7 7h-3.4A3.6 3.6 0 1 1 8 4.4z" />`,
  'being renewed': RING,
  'over budget': html`<rect x="1.5" y="1.5" width="13" height="13" rx="2" />`,
  well: html`<circle cx="8" cy="8" r="7" />`,
}

/** The word for how a project is, with its shape. */
export const healthOf = ({ health, word }: Lane): Html =>
  html`<span class="health is-${health.replaceAll(' ', '-')}"
    ><svg viewBox="0 0 16 16" aria-hidden="true">${SHAPES[health]}</svg>${word}</span
  >`

const ARROWS = { up: 'M2 11L8 4l6 7z', down: 'M2 5l6 7 6-7z' }

/** Among the lanes the heading says of which hours it is, and nowhere else. */
export const vitalOf = (
  { count, isAbout, of, when, before, to }: VitalTold,
  { isAmongLanes }: { readonly isAmongLanes: boolean },
): Html =>
  html`<p class="vital">
    <b>${isAbout && html`<i>about</i> `}${count}</b>
    <span
      >${of}${isAmongLanes && when === 'in 24 hours' ? html`<span class="vh"> in 24 hours</span>` : ` ${when}`}</span
    >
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
export const beatOf = ({ ran, errors, mended, says }: Beat): Html => {
  const most = Math.max(1, ...ran)
  const heightOf = (hour: number): number => Math.sqrt((ran[hour] ?? 0) / most)
  /** An error in an hour of which little else is known is still seen. */
  const seen = (hour: number): number => Math.max(0.3, heightOf(hour))
  return html`<svg
    class="beat"
    role="img"
    aria-label="${Wording.text(says)}"
    viewBox="0 0 ${24 * HOUR} ${TALL}"
    preserveAspectRatio="none"
  >
    <path class="floor" d="M0 ${TALL}H${24 * HOUR}" />
    <path d="${columns(ran, heightOf)}" />
    <path class="mended" d="${columns(mended, seen)}" />
    <path class="wrong" d="${columns(errors, seen)}" />
  </svg>`
}

const MARKS = {
  wrong: 'an error came',
  mended: 'an error that is repaired by now',
  now: 'the last one, until now',
} as const

/** What the colours of the first columns of a page mean, in one line: those that are there. */
export const legendOf = (marks: readonly (keyof typeof MARKS)[]): Html | false =>
  marks.length > 0 &&
  html`<p class="legend">
    ${marks.map(
      (mark) =>
        html`<span
          ><svg class="beat" viewBox="0 0 10 12" aria-hidden="true">
            <path class="${mark}" d="M5 12V0" /></svg
          >${MARKS[mark]}</span
        >`,
    )}
  </p>`

/** Of all these lanes together. */
export const marksIn = (lanes: readonly Lane[]): readonly ('wrong' | 'mended')[] => {
  const has = (which: 'errors' | 'mended'): boolean =>
    lanes.some(({ beat }) => beat?.[which].some((count) => count > 0))
  return [
    ...(has('errors') ? ['wrong' as const] : []),
    ...(has('mended') ? ['mended' as const] : []),
  ]
}

/** Why it is as it is, where each reason leads to all of it. */
export const whyOf = ({ project, reasons, says }: Lane): Html =>
  html`${reasons.map(
    (one) =>
      html`<span class="reason-of"
        ><a href="/${project}/${one.at}">${Sentence.plain(one.about)}</a
        >${Sentence.plain(one.says)}${
          one.ask !== null && html` <a class="ask" href="/${project}/${one.ask}">Find out why</a>`
        }</span
      > `,
  )}${says && Sentence.plain(says)}`

const laneOf = (lane: Lane): Html => {
  const { project, vital, beat } = lane
  return html`<li class="lane">
    ${KnownBy.face(project)}
    <div class="named">
      <h3><a href="/${project}">${Sentence.name(project)}</a></h3>
      ${healthOf(lane)}
    </div>
    ${vital && vitalOf(vital, { isAmongLanes: true })} ${beat && beatOf(beat)}
    <p class="why">${whyOf(lane)}</p>
  </li>`
}

/** Every project with how it is: docs/specs/004-interface-design/pages.md, "The lanes". */
export const lanesOf = ({ lanes }: FirstPage): Html | false =>
  lanes.length > 0 &&
  html`<section class="lanes" aria-labelledby="projects">
    <h2 id="projects">Projects <small>in the last 24 hours, each column an hour</small></h2>
    ${legendOf(marksIn(lanes))}
    <ul>
      ${lanes.map(laneOf)}
    </ul>
  </section>`
