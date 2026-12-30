import { Count, type Part } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { idOf, Sentence } from './sentence.ts'

/** A part that is there for whoever asks. Its line says whether it is worth opening. */
export const foldOf = (id: string, title: string, says: string, within: Html): Html =>
  html`<section aria-labelledby="${id}">
    <details class="folded">
      <summary>
        <h2 id="${id}">${title}</h2>
        <p>${says}</p>
      </summary>
      ${within}
    </details>
  </section>`

/** What nobody is asked to repair. */
export const foldedOf = ({ name, things, more }: Part, drawn: readonly Html[]): Html =>
  foldOf(
    idOf(name),
    name,
    `${Sentence.capital(Count.inWords(things.length))}${more === null ? '' : ' and more'} that nobody is asked to repair.`,
    html`<ul>
        ${drawn}
      </ul>
      ${more && html`<p class="more">${Sentence.of(more)}</p>`}`,
  )

export const inPart = ({ name, more, works }: Part, title: string, drawn: Html | false): Html =>
  html`<section aria-labelledby="${idOf(name)}">
    <h2 id="${idOf(name)}">${title}</h2>
    ${works !== null && html`<p class="works">${works}</p>`} ${drawn}
    ${more && html`<p class="more">${Sentence.of(more)}</p>`}
  </section>`

export const partOf = (part: Part, drawn: readonly Html[]): Html =>
  inPart(
    part,
    part.name,
    html`<ul>
      ${drawn}
    </ul>`,
  )
