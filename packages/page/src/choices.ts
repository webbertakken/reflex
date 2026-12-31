import type { Asked, Choice, Said } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'

/** Words that Reflex did not count, with who said them. */
export const saidOf = ({ words, by, at }: Said): Html =>
  html`<q>${words}</q> <span class="faint">said by ${by}, ${at}</span>`

/** The same with its mark, where nothing else says how it is known. */
export const markedOf = (said: Said): Html =>
  html`<p class="said">${markOf('said')}<span>${saidOf(said)}</span></p>`

const fieldsOf = (asks: Asked): Html[] =>
  Object.entries(asks).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}" />`,
  )

/** Where a form leads, and how the first of them looks. */
export type Forms = {
  readonly to: string
  readonly first: 'first' | ''
  /** The name of what Later leads to. */
  readonly next: string
  /** The element that tells what comes of it. */
  readonly toldBy?: string | false
  /** What stands on its button in the place of its name alone, for one that says there what comes of it. */
  readonly inFull?: Html
}

/** A choice as a form that works without a script as well, or Later as the way to the next thing. */
export const formOf = (
  choice: Choice,
  { to, first, next, toldBy = false, inFull }: Forms,
): Html => {
  const tells = toldBy !== false && html` aria-describedby="${toldBy}"`
  const holds = inFull ?? choice.says
  const full = inFull && 'full'
  if (choice.at !== undefined) {
    const looks = ['choice', full].filter(Boolean).join(' ')
    return html`<a class="${looks}" href="${choice.at}" ${tells}>${holds}</a>`
  }
  if (choice.asks === null)
    return html`<a class="${['later', full].filter(Boolean).join(' ')}" href="#${next}" ${tells}
      >${holds}</a
    >`

  const look = ['choice', first, full].filter(Boolean).join(' ')
  const pick =
    choice.isPick && inFull === undefined && html`<span class="pick">what the agent would do</span>`
  return html`<form method="post" action="${to}">
    ${fieldsOf(choice.asks)}<button class="${look}" ${tells}>${holds}</button>${pick}
  </form>`
}

/** Aloud a button says its choice, and then what comes of it: two sentences. */
const PAUSE = html`<span class="vh">.</span>`

/** The one that stands out, if any may: what the agent would do, or else the first. */
const brightIn = (choices: readonly Choice[]): number =>
  Math.max(
    0,
    choices.findIndex(({ isPick }) => isPick),
  )

/** Each choice as a button that says what comes of it, one under the other. Beside a bright one the others are brief. */
export const fullFormsOf = (choices: readonly Choice[], { to, first, next }: Forms): Html =>
  html`<div class="choices in-full">
    ${choices.map((choice, nth) => {
      const { says, brings, brief, because, isPick } = choice
      const best =
        because === undefined ? isPick && 'What the agent would do.' : `Best, for ${because}.`
      const comes =
        (best !== false || brings !== undefined) && html`${PAUSE} <span>${best} ${brings}</span>`
      const isFirst = nth === brightIn(choices) && first === 'first'
      const inFull = html`<b>${says}</b
        >${isFirst || brief === undefined ? comes : html`${PAUSE} <span>${brief}</span>`}`
      return formOf(choice, { to, first: isFirst ? 'first' : '', next, inFull })
    })}
  </div>`

/** What can be done, one choice beside the other. */
export const formsOf = (choices: readonly Choice[], { to, first, next }: Forms): Html =>
  html`<div class="choices">
    ${choices.map((choice, nth) =>
      formOf(choice, { to, first: nth === brightIn(choices) ? first : '', next }),
    )}
  </div>`
