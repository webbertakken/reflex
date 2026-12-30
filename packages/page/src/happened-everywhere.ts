import type { HappenedAt, HappenedEverywherePage, Story } from '@reflex/handover'
import { Wording } from '@reflex/handover'
import { smallColumns } from './columns.ts'
import { behind, cameOf, headOf, many, rowAt, turnOf, unbroken, viewsOf } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { endsOf } from './line.ts'
import { Sentence } from './sentence.ts'

/** So many other stories of a project stand under its first one, and the others are counted. */
const ALSO = 2

const storyAt = (page: HappenedEverywherePage, one: Story): string =>
  behind({ project: one.project, span: page.span }, one.at)

const saysOf = (one: Story): string => unbroken(Wording.text(one.says))

const alsoOf = (
  page: HappenedEverywherePage,
  its: HappenedAt,
  also: readonly Story[],
): Html | false => {
  const others = also.length - ALSO
  return (
    also.length > 0 &&
    html`<ul class="and-also">
      ${also
        .slice(0, ALSO)
        .map(
          (one) => html`<li>${cameOf(one)}<a href="${storyAt(page, one)}">${saysOf(one)}</a></li>`,
        )}${
        others > 0 && html`<li><a href="${rowAt(page, its.project)}">${many(others)} more</a></li>`
      }
    </ul>`
  )
}

/** What there is to tell of one project: its story with when that was, or that it was as ever. */
const talesOf = (
  page: HappenedEverywherePage,
  its: HappenedAt,
  first: Story | undefined,
  others: readonly Story[],
): Html =>
  html`<div class="tells">
    ${
      first === undefined
        ? html`<p>${Sentence.plain(its.calm)}</p>`
        : html`${cameOf(first)}
            <p class="tale-of"><a href="${storyAt(page, first)}">${saysOf(first)}</a></p>
            ${first.began.length > 0 && html`<p>${Sentence.plain(first.began)}</p>`}`
    }${alsoOf(page, its, others)}${
      its.errors !== null &&
      its.errors.now > 0 &&
      html`<p>
        ${many(its.errors.now)}
        ${its.errors.now === 1 ? 'error' : 'errors'}.${its.errors.often !== null && html` ${Wording.text(its.errors.often)}`}
      </p>`
    }
  </div>`

const rowOf = (page: HappenedEverywherePage, its: HappenedAt): Html => {
  const { project, lead, also, vital } = its
  const [first, ...others] = lead === null ? also : [lead, ...also]
  // Its story shows when that was. Without one the hours are those of what it is there for.
  const shown =
    first === undefined
      ? { each: vital.each, before: vital.before }
      : { each: first.each, before: first.before, story: first }
  return html`<li>
    ${KnownBy.face(project)}
    <div class="named">
      <h2><a href="${rowAt(page, project)}">${Sentence.name(project)}</a></h2>
      <p class="vital">
        ${vital.isAbout && 'about '}<b>${many(vital.now)}</b>
        <span>${vital.of}</span> ${turnOf(vital.counts.turn)}
      </p>
    </div>
    ${talesOf(page, its, first, others)}
    ${smallColumns({ ...shown, span: page.span, places: page.places }) ?? html`<i></i>`}
  </li>`
}

/** What happens in all projects: docs/specs/004-interface-design/pages.md, "What happens in all projects". */
export const everywherePageOf = (page: HappenedEverywherePage): Html => {
  const { projects, ends } = page
  return html`${headOf(page, { under: projects.length > 0 && viewsOf(page, 'news') })}${
    projects.length > 0 &&
    html`<div class="over" aria-hidden="true">${endsOf(ends)}</div>
      <ul class="everywhere">
        ${projects.map((one) => rowOf(page, one))}
      </ul>`
  }`
}
