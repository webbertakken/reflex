import type { ByDoers, Doing, DoerOf, Doings, DoingsInGroup } from '@reflex/handover'
import { many } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

const WHO: Readonly<Record<DoerOf, string>> = {
  person: 'people',
  agent: 'agents',
  pipeline: 'automatic',
}

const swatch = (doer: DoerOf): Html =>
  html`<svg viewBox="0 0 12 12" aria-hidden="true">
    <rect class="by-${doer}" width="12" height="12" />
  </svg>`

/** A bar as long as its count, in pieces by who did it. */
const barOf = (by: ByDoers, most: number, doers: readonly DoerOf[]): Html => {
  const each = doers.length === 0 ? (['agent'] as const) : doers
  const count = by.person + by.agent + by.pipeline
  const wide = (part: number) => (100 * part) / most
  const pieces = each.map((doer, nth) => ({
    doer,
    from: each.slice(0, nth).reduce((sum, one) => sum + by[one], 0),
    part: doers.length === 0 ? count : by[doer],
  }))
  return html`<svg class="share" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
    ${pieces
      .filter(({ part }) => part > 0)
      .map(
        ({ doer, from, part }) =>
          html`<rect
            class="by-${doer}"
            x="${wide(from).toFixed(1)}"
            width="${Math.max(0.8, wide(part)).toFixed(1)}"
            height="10"
          />`,
      )}
  </svg>`
}

/** Aloud, who did how much of it. */
const saysWho = (by: ByDoers, doers: readonly DoerOf[]): Html | false =>
  doers.length > 0 &&
  html`<span class="vh"
    >:
    ${doers
      .filter((doer) => by[doer] > 0)
      .map((doer) => `${many(by[doer])} ${WHO[doer]}`)
      .join(', ')}</span
  >`

const rowOf = (one: Doing, most: number, doers: readonly DoerOf[]): Html =>
  html`<li class="seen">
    <span class="what">${one.name}</span
    >${barOf(one.by, most, doers)}<b>${many(one.count)}</b>${saysWho(one.by, doers)}
  </li>`

/** How many came to the last step of those at the first, as in `10 of 42`. */
const throughOf = (steps: readonly Doing[]): string => {
  const [first, last] = [steps[0], steps.at(-1)].map((step) => Number(step?.count))
  return `${many(Number(last))} of ${many(Number(first))}`
}

const groupOf = (all: string, group: DoingsInGroup, doers: readonly DoerOf[]): Html => {
  const { name, means, count, holds, isInOrder, others } = group
  const most = Math.max(...holds.map((one) => one.count))
  const rows = holds.map((one) => rowOf(one, most, doers))
  return html`<section class="doing">
    <h3>
      <a href="${all}/${encodeURIComponent(name)}?days=7">${Sentence.capital(name)}</a>
      <b>${isInOrder ? throughOf(holds) : many(count)}</b>
    </h3>
    ${means !== null && html`<p>${means}</p>`}
    ${
      isInOrder
        ? html`<ol>
            ${rows}
          </ol>`
        : html`<ul>
            ${rows}
          </ul>`
    }
    ${others > 0 && html`<p class="others">${many(others)} more</p>`}
  </section>`
}

/** What is done in a project: docs/specs/004-interface-design/parts.md, "What is done". */
export const doingsOf = (project: string, { groups, others, doers, unused }: Doings): Html => {
  const all = `/${project}/happened`
  return html`<section class="doings" aria-labelledby="doings">
    <h2 id="doings">What is done here <span>in 7 days</span></h2>
    ${
      doers.length > 0 &&
      html`<p class="doers">
        ${doers.map((doer) => html`<span>${swatch(doer)}${WHO[doer]}</span>`)}
      </p>`
    }
    <div>${groups.map((group) => groupOf(all, group, doers))}</div>
    <p class="more">
      <a href="${all}">All that happens here</a
      >${others.length > 0 && html`<span>With ${others.join(', ')} as well.</span>`}
    </p>
    ${
      unused !== null &&
      html`<details class="unused">
        <summary>${many(unused.names.length + unused.others)} things that nobody ever did</summary>
        <p>
          ${unused.names.join(', ')}${unused.others > 0 && html` and ${many(unused.others)} more`}.
        </p>
      </details>`
    }
  </section>`
}
