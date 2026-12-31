import { type Choice, type ProblemPage, type State } from '@reflex/handover'
import { formsOf, saidOf, type Forms } from './choices.ts'
import { emblemOf, Look } from './emblem.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

const LOOKS: Readonly<Record<State, Look>> = {
  new: Look.asks('go'),
  stopped: Look.calm('dotted', 'tick'),
  asking: Look.asks('question'),
  back: Look.asks('back'),
  waiting: Look.calm('hollow', 'hourglass'),
  'in hand': Look.calm('hollow', 'spanner'),
  repaired: Look.calm('hollow', 'tick'),
  'being proven': Look.calm('hollow', 'tick'),
  proven: Look.well,
  'only counted': Look.calm('solid', 'tally'),
  closed: Look.calm('solid', 'tick'),
  'of its user': Look.calm('solid', 'person'),
}

/** What can be done, each beside what comes of it. */
const doesOf = (choices: readonly Choice[], how: Forms): Html =>
  html`<ul class="does">
    ${choices.map(
      (choice, nth) =>
        html`<li>
          ${formsOf([choice], { ...how, first: nth === 0 ? how.first : '' })}
          <p>${choice.brings}</p>
        </li>`,
    )}
  </ul>`

/** What a problem asks or tells before anything is read: docs/specs/004-interface-design/parts.md, "The state". */
export const stateOf = ({ thing, state, word, presses, felt, doubt }: ProblemPage): Html => {
  const { icon, ...rest } = LOOKS[state]
  const look = rest.ground === 'asks' && !presses ? Look.calm('dotted', icon) : { ...rest, icon }
  const address = `/${thing.project}/${thing.number}`
  const choices = thing.choices?.filter(({ asks: does }) => does !== null) ?? []
  // The word itself says that it waits for this person.
  const stands = state === 'new' || state === 'stopped' ? undefined : thing.stands
  const how = {
    to: address,
    first: look.ground === 'asks' || state === 'stopped' || state === 'new' ? 'first' : '',
    next: '',
  } as const
  const drawn = choices.some(({ brings }) => brings !== undefined) ? doesOf : formsOf
  return html`<div class="state ${look.ground}">
    ${emblemOf(look, thing.mark)}
    <p class="word">${word}</p>
    <h1>${Sentence.plain(thing.says)}</h1>
    ${felt && html`<p class="felt">${Sentence.plain(felt)}</p>`}
    ${stands && html`<p>${Sentence.of(stands, address)}</p>`}
    ${doubt && html`<p>${Sentence.plain(doubt)}</p>`}
    ${thing.said && html`<p>${saidOf(thing.said)}</p>`}
    ${
      thing.withoutYou && html`<p><b>Without you:</b> ${Sentence.of(thing.withoutYou, address)}</p>`
    }
    ${choices.length > 0 && drawn(choices, how)}
  </div>`
}
