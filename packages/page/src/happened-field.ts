import type {
  Changed,
  HappenedEverywherePage,
  HappenedGroup,
  HappenedPage,
  HeldAgainst,
} from '@reflex/handover'
import {
  behind,
  headOf,
  many,
  mostFirst,
  nameOf,
  partOf,
  rowAt,
  shapeOf,
  turnOf,
  viewsOf,
} from './happened-parts.ts'
import { groupsOf, restOf, restOfAll } from './happened.ts'
import { html, type Html } from './html.ts'
import { toneOf } from './line.ts'

/** Of fewer than so many in both together a place would say more than anybody knows. */
const FEWEST = 10

/** So many groups have a row of their own. */
const ROWS = 18

/** So many changes stand at their place by name, and the others are counted in their group. */
const OUT = 12

/** Eight times as often and an eighth are as far as the field goes, each so many percent from its middle. */
const [DOUBLINGS, REACH] = [3, 46]

/** The sizes of a dot, each up to so many times. */
const SIZES = [
  [10, 3],
  [60, 6],
  [250, 10],
  [900, 15],
  [Infinity, 22],
] as const

/** Where something lies between less often and more often, in tenths of a percent. */
const placeOf = (now: number, was: number): number => {
  const doublings = Math.log2((now + 0.5) / (was + 0.5))
  const within = Math.min(Math.max(doublings, -DOUBLINGS), DOUBLINGS)
  return Math.round(500 + (within / DOUBLINGS) * 10 * REACH)
}

const isKnown = <One extends HeldAgainst>(one: One): one is One & { readonly was: number } =>
  one.was !== null

const AXIS = html`<div class="axis" aria-hidden="true">
  <span>less often</span>
  <p>
    <i>an eighth</i><i>a quarter</i><i>half</i><i>as often</i><i>twice</i><i>four times</i
    ><i>eight times</i>
  </p>
  <span>more often</span>
</div>`

/** What the field is of: the groups of a project, or all projects. */
type Field = HappenedPage | HappenedEverywherePage

/** Whether something that changed belongs into this row. */
const isIn =
  (page: Field, group: HappenedGroup) =>
  ({ project, at }: Changed): boolean =>
    page.project === null ? project === group.name : group.events.includes(at)

/** What stayed within its usual swing, each a dot, and a stroke for the group as a whole. */
const dotsOf = (group: HappenedGroup, changes: readonly Changed[]): Html => {
  const changed = new Set(changes.map(({ at }) => at))
  const dots = group.holds
    .filter(isKnown)
    .filter(({ at, now, was }) => was > 0 && now + was >= FEWEST && !changed.has(String(at)))
  return html`<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
    ${SIZES.map(([upTo, size], nth) => {
      const from = SIZES[nth - 1]?.[0] ?? 0
      const its = dots.filter(({ now }) => now >= from && now < upTo)
      const at = its.map(({ now, was }) => `M${placeOf(now, was)} 50h0`).join('')
      return its.length > 0 && html`<path class="dot" stroke-width="${size}" d="${at}" />`
    })}${
      isKnown(group) &&
      group.was > 0 &&
      html`<path class="whole" d="M${placeOf(group.now, group.was)} 12V88" />`
    }
  </svg>`
}

/** What changed, at its place and with its name on the side of the middle, where there is room. */
const outOf = ({ span }: Field, one: Changed): Html => {
  const { now, was } = one.counts
  const place = placeOf(now, Number(was)) / 10
  const isMore = place > 50
  const says = html`<span
    >${one.name} <small><b>${many(now)}</b>, was ${many(Number(was))}</small></span
  >`
  // The rules for what a page may do forbid a style in a tag, so an empty picture keeps the distance.
  const free = html`<svg width="${(isMore ? 100 - place : place).toFixed(1)}%" height="1"></svg>`
  const line = html`<svg class="from-middle" aria-hidden="true">
    <line x1="50%" x2="${place}%" y1="50%" y2="50%" />
  </svg>`
  const shape = shapeOf(one.verdict)
  return html`<a
    class="out ${toneOf(one.verdict)} ${isMore ? 'more-often' : 'less-often'}"
    href="${behind({ project: one.project, span }, one.at)}"
    >${line}${isMore ? [says, shape, free] : [free, shape, says]}</a
  >`
}

const rowOf = (page: Field, group: HappenedGroup): Html => {
  const its = isIn(page, group)
  const left = page.changed.slice(OUT).filter(its).length
  const to = rowAt(page, group.name)
  return html`<li>
    <a class="nm" href="${to}"><b>${nameOf(page, group.name)}</b></a>
    <div class="places">
      ${dotsOf(group, page.changed.filter(its))}${page.changed
        .slice(0, OUT)
        .filter(its)
        .map((one) => outOf(page, one))}
      ${left > 0 && html`<a class="left" href="${to}">${many(left)} more changed</a>`}
    </div>
    <b class="no">${many(group.now)}</b>${turnOf(group.turn)}
  </li>`
}

const keyOf = (whole: string): Html =>
  html`<ul class="key">
    <li>${shapeOf('worse')}got worse</li>
    <li>${shapeOf('better')}got better</li>
    <li>${shapeOf('neither')}changed, neither good nor bad</li>
    <li><i class="steady"></i>stayed within its usual swing, larger when it comes more often</li>
    <li><i class="stroke"></i>the ${whole} as a whole</li>
  </ul>`

/** The other look at the page of what happens: every event by how much it changed. */
export const fieldPageOf = (page: Field): Html => {
  const { groups, times } = page
  const isCompared =
    page.project === null
      ? groups.some(({ was }) => was !== null)
      : times.some(({ span, was }) => span === page.span && was !== null)
  const [here, rest] =
    page.project === null
      ? (['Every project', restOfAll(page)] as const)
      : (['What happens here', restOf(page)] as const)
  const head = headOf(page, { under: groups.length > 0 && viewsOf(page, 'field') })
  if (groups.length === 0) return head
  if (!isCompared)
    return html`${head}
      <p class="below">
        ${page.span === 365 ? 'In fewer days' : 'From then on'} every event stands here by how much
        more or less often it comes.
      </p>
      <div class="pair">
        ${partOf(here, groupsOf(page))}
        <div>${rest}</div>
      </div>`

  const { shown, named } = mostFirst(page, ROWS)
  return html`${head}
    <section aria-label="Every event, by how much more or less often it came">
      ${AXIS}
      <ul class="field">
        ${shown.map((group) => rowOf(page, group))}
      </ul>
      ${named}${keyOf(page.project === null ? 'project' : 'group')}
    </section>
    <div class="pair">${rest}</div>`
}
