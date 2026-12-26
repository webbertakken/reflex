import type { ProblemPage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

/** What was done: docs/specs/004-interface-design/parts.md, "What was done". */
export const storyOf = (done: ProblemPage['done']): Html =>
  html`<ol class="story">
    ${done.map(
      ({ at, says, said }) =>
        html`<li>
          <span class="faint">${at}</span>
          <div>
            <p>${Sentence.plain(says)}</p>
            ${said !== undefined && html`<p class="quiet"><q>${said}</q></p>`}
          </div>
        </li>`,
    )}
  </ol>`
