import { type Choice, type ProblemPage, type State, type Thing } from '@reflex/handover'
import { formsOf, saidOf, type Forms } from './choices.ts'
import { html, type Html } from './html.ts'
import { linesOfIcon, type Icon } from './icons.ts'
import { thirdsOf } from './mark.ts'
import { Sentence } from './sentence.ts'

/** What a ring says: it waits for this person, it is not settled yet, or it is. */
type Ring = 'dotted' | 'hollow' | 'solid'

type Look = {
  /** The colour of the ground, by what it means: this person, nobody, or that it went well. */
  readonly ground: 'asks' | 'calm' | 'well'
  readonly ring: Ring
  readonly icon: Icon
}

const asks = (icon: Icon): Look => ({ ground: 'asks', ring: 'dotted', icon })
const calm = (ring: Ring, icon: Icon): Look => ({ ground: 'calm', ring, icon })

const LOOKS: Readonly<Record<State, Look>> = {
  new: asks('go'),
  stopped: calm('dotted', 'tick'),
  asking: asks('question'),
  back: asks('back'),
  waiting: calm('hollow', 'hourglass'),
  'in hand': calm('hollow', 'spanner'),
  repaired: calm('hollow', 'tick'),
  'being proven': calm('hollow', 'tick'),
  proven: { ground: 'well', ring: 'solid', icon: 'tick' },
  'only counted': calm('solid', 'tally'),
  closed: calm('solid', 'tick'),
  'of its user': calm('solid', 'person'),
}

/** One that is being proven fills by thirds, from the first of them on. */
const emblemOf = ({ ring, icon }: Look, mark: Thing['mark']): Html => {
  const thirds = thirdsOf(mark)
  return html`<svg class="emblem ${ring}" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="52" />
    ${
      thirds
        ? html`<g class="thirds" transform="translate(16 16) scale(5.5)">${thirds}</g>`
        : html`<g transform="translate(24 24) scale(3)">${linesOfIcon(icon)}</g>`
    }
  </svg>`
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
  const look = rest.ground === 'asks' && !presses ? calm('dotted', icon) : { ...rest, icon }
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
