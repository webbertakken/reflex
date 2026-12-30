import { Wording, type Beginning, type BeginningStep } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

/** Words that somebody takes along as they are. */
export const toCopy = (words: string, what: string): Html =>
  html`<div class="copy">
    <pre tabindex="0" aria-label="${what}">${words}</pre>
  </div>`

type Within = {
  /** What stands in the first step: the button that makes a key, or the key that was made. */
  readonly key?: Html | false
  /** What somebody hands to an agent, so that agents do the repairs. */
  readonly repairs?: string
}

/** What the words are called that set up agents, wherever they stand. */
export const SETS_UP = 'The words that set up agents'

const CHECK = html`<svg class="glass" viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>`

const STANDS = { done: 'Done: ', now: 'Now: ', later: 'Later: ' } as const

const withinOf = (
  { is, stands, there }: BeginningStep,
  beginning: Beginning,
  { key = false, repairs }: Within,
) => {
  if (is === 'key') {
    return html`${
      there &&
      html`<div class="there">
        <p>${there.says}</p>
        ${toCopy(there.words, 'The address to open there')}
      </div>`
    }${key}`
  }
  if (stands !== 'now') return false
  if (is === 'repairs') return repairs !== undefined && toCopy(repairs, SETS_UP)
  if (is === 'agent') return toCopy(beginning.words, 'The words for an agent')
  return (
    beginning.missed !== null &&
    html`<details class="another">
      <summary>Nothing comes?</summary>
      <p>Paste this to the agent that set it up.</p>
      ${toCopy(beginning.missed, 'The words for an agent where nothing comes')}
    </details>`
  )
}

/** The way to the first message, of which one step is to be done now. */
export const stepsOf = (beginning: Beginning, within: Within = {}): Html =>
  html`<ol class="way">
    ${beginning.steps.map(
      (step, nth) =>
        html`<li
          class="${step.stands === 'later' ? 'yet' : step.stands}"
          data-step="${step.is}"
          ${step.stands === 'now' && html` aria-current="step"`}
        >
          <span class="disc" aria-hidden="true"
            >${step.stands === 'done' ? CHECK : step.is === 'repairs' ? '+' : nth + 1}</span
          >
          <div>
            <h3><span class="vh">${STANDS[step.stands]}</span>${Sentence.plain(step.name)}</h3>
            <p>${Wording.text(step.says)}</p>
            ${withinOf(step, beginning, within)}
          </div>
        </li>`,
    )}
  </ol>`

/**
 * The same at the top of a page, which its script keeps up with what comes. It asks for it at this
 * address, and takes the headline, the way on and each step from there.
 */
export const beginningOf = (beginning: Beginning, at: string, within: Within = {}): Html =>
  html`<section
    class="begins"
    aria-labelledby="begin"
    data-stands="${beginning.stands}"
    data-at="${at}"
  >
    <h2 class="vh" id="begin">The way to the first message</h2>
    <div class="choices" id="begun">
      ${
        beginning.stands === 'told' &&
        beginning.project !== null &&
        html`<a class="choice first" href="/${beginning.project}"
          >Open the page of ${Sentence.name(beginning.project)}</a
        >`
      }
    </div>
    ${stepsOf(beginning, within)}
  </section>`
