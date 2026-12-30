import type { Stage, Stages } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { proofBar } from './proof-bar.ts'
import { Sentence } from './sentence.ts'

/** A shape of its own for each, for whoever does not see its colour. */
const SHAPES: Readonly<Record<Stage['is'], Html>> = {
  done: html`<circle cx="12" cy="12" r="10" /> <path d="M7.5 12.4l3 3 6-6.800" />`,
  alive: html`<path d="M12 3a9 9 0 1 1-9 9" />`,
  ahead: html`<circle cx="12" cy="12" r="8" />`,
  failed: html`<path d="M12 2l11 19H1z" /> <path d="M12 9v5.500M12 17.500v.01" />`,
}

/** For who does not see the shape. What is ahead or alive says so in its words too, and what is done has its time. */
const ALOUD = { done: 'done', alive: 'now', ahead: 'to come', failed: 'failed' } as const

const stageOf = ({ name, is, at, says, found, leads, share }: Stage): Html =>
  html`<li
    class="is-${is}${name === 'Proven' && ' proves'}"
    ${is === 'alive' && html` aria-current="step"`}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[is]}</svg>
    <div>
      <p>
        <b>${name}</b
        ><span class="vh">, ${ALOUD[is]}</span
        >${at !== null && html` <span class="when">${at}</span>`}
      </p>
      ${says.length > 0 && html`<p class="quiet">${Sentence.plain(says)}</p>`}
      ${found !== undefined && html`<p class="found">What was wrong: <q>${found}</q></p>`}
      ${leads !== undefined && html`<p><a href="${leads.to}" rel="noreferrer">${leads.says}</a></p>`}
      ${share !== undefined && proofBar(share)}
    </div>
  </li>`

/** From the go to the proof: docs/specs/004-interface-design/parts.md, "The way of a repair". */
export const stagesOf = ({ name, all }: Stages, id = 'way'): Html =>
  html`<section class="way" aria-labelledby="${id}">
    <h2 id="${id}">${name}</h2>
    <ol>
      ${all.map(stageOf)}
    </ol>
  </section>`
