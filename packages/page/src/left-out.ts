import { Wording, type LeftOutTold } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { foldOf } from './in-part.ts'

/** What was left out of its messages, folded: docs/specs/004-interface-design/parts.md, "Left out". */
export const leftOutOf = ({ says, below, rows, more }: LeftOutTold): Html =>
  html`<div class="left-out">
    ${foldOf(
      'left-out',
      'Left out',
      Wording.text(says),
      html`<ul>
          ${rows.map(
            ({ name, often }) =>
              html`<li>
                <b>${name}</b>
                <span>${often}</span>
              </li>`,
          )}
          ${more && html`<li>${Wording.text(more)}</li>`}
        </ul>
        <p>${Wording.text(below)}</p>`,
    )}
  </div>`
