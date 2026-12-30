import type { Part } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { idOf, Sentence } from './sentence.ts'

/** What nobody is asked to repair is there for whoever asks, and is folded until then. */
export const foldedOf = ({ name, more }: Part, drawn: readonly Html[]): Html =>
  html`<section aria-labelledby="${idOf(name)}">
    <details class="folded">
      <summary><h2 id="${idOf(name)}">${name}</h2></summary>
      <ul>
        ${drawn}
      </ul>
      ${more && html`<p class="more">${Sentence.of(more)}</p>`}
    </details>
  </section>`

export const inPart = ({ name, more }: Part, title: string, drawn: Html | false): Html =>
  html`<section aria-labelledby="${idOf(name)}">
    <h2 id="${idOf(name)}">${title}</h2>
    ${drawn} ${more && html`<p class="more">${Sentence.of(more)}</p>`}
  </section>`

export const partOf = (part: Part, drawn: readonly Html[]): Html =>
  inPart(
    part,
    part.name,
    html`<ul>
      ${drawn}
    </ul>`,
  )
