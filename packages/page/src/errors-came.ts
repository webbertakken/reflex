import type { ErrorsOf, HappenedPage } from '@reflex/handover'
import { many } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

const repairedOf = (project: string, { number, now, says, pages }: ErrorsOf): Html =>
  html`<li>
    <a href="/${project}/${number}">${Sentence.plain(says)}</a>
    ${now === 1 ? 'Once' : `${many(now)} times`}${pages.length > 0 && html`, on ${pages.join(' and ')}`}
  </li>`

/** All errors in one line, under what went wrong. What is repaired by now is over, so it folds away. */
export const errorsOf = ({ project, errors }: HappenedPage): Html | false =>
  errors !== null &&
  html`<div class="errors-came">
    <p>${Sentence.plain(errors.said)}</p>
    ${
      errors.repaired.length > 0 &&
      html`<details class="fold">
        <summary>What is repaired by now</summary>
        <ul>
          ${errors.repaired.map((one) => repairedOf(project, one))}
        </ul>
      </details>`
    }
  </div>`
