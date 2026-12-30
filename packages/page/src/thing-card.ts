import { Wording, type Choice, type Thing } from '@reflex/handover'
import { formOf, formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { markOf } from './mark.ts'
import { numbered } from './numbered.ts'
import { largeRoundsOf } from './rounds-line.ts'
import { Sentence, withBlanks } from './sentence.ts'

/** What a thing is called by within its project: a problem, a fact, or trust in a kind of repair. */
const withinOf = ({ number, fact }: Thing): string => fact ?? String(number ?? 'trust')

const doorOf = (thing: Thing): string => `/${thing.project}/${withinOf(thing)}`

/** As many marks as repairs of its kind held, and the one that waits. */
const heldOf = (held: number): Html =>
  html`<p class="held">
    ${Array.from({ length: Math.min(held, 9) }, () => markOf('proven'))}${markOf('needs a person')}
  </p>`

/** How bad it is, and that its repair did not hold. */
const howOf = (thing: Thing): Html | false =>
  (thing.harm !== undefined || thing.stands !== undefined) &&
  html`<p class="how">
    ${Sentence.of(thing.harm?.says, ThingCard.factsOf(thing))}
    ${thing.mark === 'failed' && markOf('failed')}${Sentence.plain(thing.stands)}
  </p>`

/** What comes of a choice, and of the best one why it is that. */
const comesOf = ({ says, brings, because }: Choice, id: string): Html | false =>
  (brings !== undefined || because !== undefined) &&
  html`<p id="${id}" ${because !== undefined && html` class="best"`}>
    ${because !== undefined && html`<b>Best: ${Sentence.small(says)}, for ${because}.</b>`}
    ${brings}
  </p>`

/** Each choice as a button that says what comes of it, for the thing that stands in full. */
const fullChoicesOf = (thing: Thing, choices: readonly Choice[], next: string): Html =>
  html`<div class="choices in-full">
    ${choices.map((choice, nth) => {
      const { says, brings, brief, because, isPick } = choice
      const best =
        because === undefined ? isPick && 'What the agent would do.' : `Best, for ${because}.`
      const comes =
        (best !== false || brings !== undefined) && html` <span>${best} ${brings}</span>`
      const isFirst = nth === 0 && thing.presses === true
      return formOf(choice, {
        to: doorOf(thing),
        first: isFirst ? 'first' : '',
        next,
        inFull: html`<b>${says}</b
          >${isFirst || brief === undefined ? comes : html` <span>${brief}</span>`}`,
      })
    })}
  </div>`

/**
 * The choices in one row, where several things stand under each other. What comes of one is there for
 * whoever is about to press it, hears it, or opened the thing.
 */
const choicesOf = (thing: Thing, choices: readonly Choice[], { looks, next }: Place): Html => {
  if (looks === 'in full') return fullChoicesOf(thing, choices, next)
  return html`<div class="choices choose">
    ${choices.map((choice, nth) => {
      const id = `${ThingCard.nameOf(thing)}-${nth}`
      const comes = comesOf(choice, id)
      return html`<div>
        ${formOf(choice, { to: doorOf(thing), first: '', next, toldBy: comes && id })}${comes}
      </div>`
    })}
  </div>`
}

/** A kind of repair has no page of its own. */
const moreOf = (thing: Thing): Html | false =>
  (thing.number !== undefined || thing.fact !== undefined) &&
  html`<a class="more-of" href="${ThingCard.wholeOf(thing)}">More about it</a>`

/** Why it can wait, in a word that is read before it is opened. */
const WAITS: Readonly<Record<NonNullable<Thing['harm']>['is'], string>> = {
  'goes on': 'Goes on',
  'now and then': 'Came more than once',
  once: 'Came once',
  stopped: 'Stopped',
  'over budget': 'Over budget',
}

export type Place = {
  /** The first to decide says all that is needed, the others their name and harm, and what can wait its name. */
  readonly looks: 'in full' | 'small' | 'one line'
  /** What Later leads to. */
  readonly next: string
  /** Whether it stands on the page of its project, which says already whose it is. */
  readonly isAtHome: boolean
}

/** A thing on a page of several, with what somebody can do about it: docs/specs/004-interface-design/parts.md, "A thing to decide". */
export const ThingCard = {
  /** Its name on the page. */
  nameOf: (thing: Thing): string =>
    [thing.project, thing.kind ?? withinOf(thing)].join('-').replaceAll(/[^\da-z]+/gi, '-'),

  /** Where the facts of a thing are, as in `/harbour/51`. */
  factsOf: (thing: Thing): string => `/${thing.project}/${withinOf(thing).replace(/\/.*/, '')}`,

  /** All of it, which a problem has at its number and a fact at its own address. */
  wholeOf: (thing: Thing): string =>
    thing.number === undefined ? doorOf(thing) : ThingCard.factsOf(thing),

  /** Whether its sentence names the page of a site on which it came. */
  isPlaced: ({ says, on = '' }: Thing): boolean => Wording.text(says).includes(on),

  /** The choices of a thing in a row of its own, small. */
  smallChoicesOf: (thing: Thing): Html | undefined =>
    thing.choices && formsOf(thing.choices, { to: doorOf(thing), first: '', next: 'usage' }),

  whoOf: ({ project, number, on }: Thing): Html =>
    html`<div class="who">
      ${on === undefined && KnownBy.smallFace(project)}<span
        >${on === undefined ? Sentence.name(project) : `On ${on}`} ${numbered(number)}</span
      >
    </div>`,

  /** What needs a person: one sentence with how bad it is, which opens, and what can be done. */
  of: (thing: Thing, place: Place): Html => {
    const { says, about, words, line, held, said } = thing
    const isWaiting = place.looks === 'one line'
    const more = html`${howOf(thing)}${said && markedOf(said)}`
    const choices = thing.choices && choicesOf(thing, thing.choices, place)
    return html`<li
      class="thing is-${place.looks.replace(' ', '-')}"
      id="${ThingCard.nameOf(thing)}"
    >
      <details>
        <summary>
          ${!(place.isAtHome && ThingCard.isPlaced(thing)) && ThingCard.whoOf(thing)}
          ${isWaiting && thing.harm && html`<span class="waits">${WAITS[thing.harm.is]}</span>`}
          <div class="says">
            <h3>${Sentence.plain(says)}</h3>
            ${about && html`<p class="quiet">${Sentence.plain(about)}</p>`}
            ${isWaiting && thing.harm?.brief && html`<p class="quiet brief">${Sentence.plain(thing.harm.brief)}</p>`}
          </div>
        </summary>
        <div class="body">
          ${isWaiting && more}
          ${place.looks === 'in full' && thing.withoutYou && html`<p class="quiet"><b>Without you:</b> ${Sentence.plain(thing.withoutYou)}</p>`}
          ${words !== undefined && html`<p class="words">${withBlanks(words)}</p>`}
          ${line && largeRoundsOf(line)} ${held !== undefined && heldOf(held)}
          ${isWaiting && html`${choices}${moreOf(thing)}`}
        </div>
      </details>
      ${!isWaiting && (place.isAtHome ? html`${more}${choices}${moreOf(thing)}` : html`${moreOf(thing)}${more}${choices}`)}
    </li>`
  },
} as const
