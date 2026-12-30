import type { FieldOfHours, HappenedHead, InField } from '@reflex/handover'
import { behind, groupAt, many, nameOf, rowAt } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { endsOf } from './line.ts'

/** A page of the field: of one project, or of all of them, which is null. */
type Page = Pick<HappenedHead, 'span' | 'ends'> & { readonly project: string | null }

/** An hour that brought so many times what they do on average is not like the others. */
const UNLIKE = 2

/** How dark an hour is, by how much of the busiest one of its row it brought. */
const STEPS = [0.15, 0.4, 0.75, 1]

const PLACE = 10

/** One place for each hour, filled the more the busier it was. Each row goes by its own busiest hour. */
const stripOf = (each: readonly number[], places: number): Html => {
  const most = Math.max(...each, 1)
  const isUneven = most * each.length >= UNLIKE * each.reduce((sum, count) => sum + count, 0)
  const first = places - each.length
  return html`<svg
    class="strip${isUneven && ' uneven'}"
    viewBox="0 0 ${places * PLACE} 10"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path class="s0" d="M${first * PLACE} 5H${places * PLACE}" />
    ${STEPS.map((upTo, step) => {
      const from = STEPS[step - 1] ?? 0
      const its = each.flatMap((count, nth) => {
        const share = count / most
        return share > from && share <= upTo
          ? [`M${(first + nth) * PLACE + 0.6} 5h${PLACE - 1.2}`]
          : []
      })
      return its.length > 0 && html`<path class="s${step + 1}" d="${its.join('')}" />`
    })}
  </svg>`
}

const thingOf = (one: InField, places: number, to: string | null): Html => {
  const its = html`<span class="nm">${one.name}</span>${stripOf(one.each, places)}<b
      >${many(one.now)}</b
    >`
  return html`<li>${to === null ? html`<div>${its}</div>` : html`<a href="${to}">${its}</a>`}</li>`
}

/** Everything that happened by the hour in which it came: docs/specs/004-interface-design/pages.md, "The field". */
export const fieldOfHours = (page: Page, { rows, places }: FieldOfHours): Html =>
  html`<section class="hours-of" aria-label="Everything, by when it came">
    <div class="over" aria-hidden="true">${endsOf(page.ends)}</div>
    <ul>
      ${rows.map(({ whole, things, others }) => {
        const to = rowAt(page, whole.name)
        return html`<li>
          <h2 class="whole-row">
            <a href="${to}"
              ><span class="nm">${nameOf(page, whole.name)}</span>${stripOf(whole.each, places)}<b
                >${many(whole.now)}</b
              ></a
            >
          </h2>
          <ul>
            ${things.map((one) => {
              const project = page.project ?? whole.name
              if (page.project === null)
                return thingOf(one, places, groupAt({ project, span: page.span }, one.name))
              return thingOf(one, places, one.at && behind({ project, span: page.span }, one.at))
            })}
          </ul>
          ${others > 0 && html`<p class="rest"><a href="${to}">${many(others)} more</a></p>`}
        </li>`
      })}
    </ul>
  </section>`
