import type { ErrorsOf, HappenedPage } from '@reflex/handover'
import { smallColumns } from './columns.ts'
import { many, turnOf } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

const TRIANGLE = html`<svg viewBox="0 0 16 16" aria-hidden="true">
  <path d="M8 1l7.5 14H.5z" />
</svg>`

const problemOf = (project: string, { number, now, says, pages, isMended }: ErrorsOf): Html =>
  html`<li>
    <a href="/${project}/${number}">${Sentence.plain(says)}</a>
    <span
      >${now === 1 ? 'Once' : `${many(now)} times`}${pages.length > 0 && html`, on ${pages.join(' and ')}`}</span
    >${isMended && html`<span class="mended">Repaired by now</span>`}
  </li>`

/** How many errors came, what went wrong and on which page: docs/specs/004-interface-design/pages.md. */
export const errorsOf = ({ project, errors, span }: HappenedPage): Html | false => {
  if (errors === null || errors.now === 0) return false
  // What is repaired by now was bad, and is over.
  const isOpen = errors.problems.some(({ isMended }) => !isMended)
  return html`<section class="errors-came ${isOpen && 'are-open'}">
    <h2>
      ${TRIANGLE}${many(errors.now)} ${errors.now === 1 ? 'error' : 'errors'} ${turnOf(errors.turn)}
    </h2>
    ${smallColumns({ each: errors.each, span, ...(isOpen && { story: { verdict: 'worse', beganAgo: errors.each.length - 1 } }) })}
    ${errors.often !== null && html`<p>${Sentence.plain(errors.often)}</p>`}
    <ul>
      ${errors.problems.map((one) => problemOf(project, one))}
    </ul>
  </section>`
}
