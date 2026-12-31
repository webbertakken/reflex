import { Wording, type Choice, type Thing } from '@reflex/handover'
import { formOf, formsOf, fullFormsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { markOf } from './mark.ts'
import { numbered } from './numbered.ts'
import { reportedOf } from './report-card.ts'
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

/** How bad it is, that its repair did not hold, and how many people wrote about it. */
const howOf = (thing: Thing): Html | false =>
  (thing.harm !== undefined || thing.stands !== undefined || thing.wrote !== undefined) &&
  html`<p class="how">
    ${Sentence.of(thing.harm?.says, ThingCard.factsOf(thing))}
    ${thing.mark === 'failed' && markOf('failed')}${Sentence.plain(thing.stands)}
    ${thing.wrote && html` <b>${thing.wrote}</b>`}
  </p>`

/** What comes of a choice, and of the best one why it is that. */
const comesOf = ({ says, brings, because }: Choice, id: string): Html | false =>
  (brings !== undefined || because !== undefined) &&
  html`<p id="${id}" ${because !== undefined && html` class="best"`}>
    ${because !== undefined && html`<b>Best: ${Sentence.small(says)}, for ${because}.</b>`}
    ${brings}
  </p>`

/**
 * The choices in one row, where several things stand under each other. What comes of one is there for
 * whoever is about to press it, hears it, or opened the thing.
 */
const choicesOf = (thing: Thing, choices: readonly Choice[], { looks, next }: Place): Html => {
  // Only the first thing to decide stands in full, and that needs somebody now.
  if (looks === 'in full') return fullFormsOf(choices, { to: doorOf(thing), first: 'first', next })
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

/** Who looks into what can wait, and how bad it is, while it is not opened. */
const waitingOf = ({ agent, harm }: Thing): Html =>
  html`${agent !== undefined && html`<p class="quiet">${agent} looks into it.</p>`}${
    harm?.brief && html`<p class="quiet brief">${Sentence.plain(harm.brief)}</p>`
  }`

/** A kind of repair has no page of its own. */
const moreOf = (thing: Thing): Html | false =>
  (thing.number !== undefined || thing.fact !== undefined) &&
  html`<a class="more-of" href="${ThingCard.wholeOf(thing)}">More about it</a>`

/** Why it can wait, in a word that is read before it is opened. */
const WAITS: Readonly<Record<NonNullable<Thing['harm']>['is'], string>> = {
  // What goes on for more than a very few is never among what can wait.
  'goes on': 'Hits very few',
  'comes and goes': 'Comes and goes',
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
const waitsOf = ({ harm }: Thing): Html | undefined =>
  harm && html`<span class="waits">${WAITS[harm.is]}</span>`

export const ThingCard = {
  /** Its name on the page. */
  nameOf: (thing: Thing): string =>
    [thing.project, thing.kind ?? withinOf(thing)].join('-').replaceAll(/[^\da-z]+/gi, '-'),

  /** Where the facts of a thing are, as in `/harbour/51`. */
  factsOf: (thing: Thing): string =>
    thing.report ? doorOf(thing) : `/${thing.project}/${withinOf(thing).replace(/\/.*/, '')}`,

  /** All of it, which a problem has at its number and a fact at its own address. */
  wholeOf: (thing: Thing): string =>
    thing.number === undefined ? doorOf(thing) : ThingCard.factsOf(thing),

  /** Whether its sentence names the page of a site on which it came. */
  isPlaced: ({ says, on = '' }: Thing): boolean => Wording.text(says).includes(on),

  /** The choices of a thing in a row of its own, small. */
  smallChoicesOf: (thing: Thing): Html | undefined =>
    thing.choices && formsOf(thing.choices, { to: doorOf(thing), first: '', next: 'usage' }),

  whoOf: ({ project, number, on, report }: Thing, isAtHome = false): Html =>
    html`<div class="who${isAtHome && ' at-home'}">
      ${on === undefined && !(isAtHome && report) && KnownBy.smallFace(project)}<span
        >${
          report
            ? html`${!isAtHome && Sentence.name(project)}<span class="id">${report.from}</span>`
            : html`${on === undefined ? Sentence.name(project) : `On ${on}`} ${numbered(number)}`
        }</span
      >
    </div>`,

  /** What it is called: a sentence of Reflex, or what somebody wrote, letter for letter. */
  headOf: ({ says, report }: Thing): Html =>
    report ? html`<q>${report.title}</q>` : Sentence.plain(says),

  /** What needs a person: one sentence with how bad it is, which opens, and what can be done. */
  of: (thing: Thing, place: Place): Html => {
    const { about, words, line, held, said, report } = thing
    const isWaiting = place.looks === 'one line'
    const more = html`${reportedOf(thing)}${howOf(thing)}${said && markedOf(said)}`
    const choices = thing.choices && choicesOf(thing, thing.choices, place)
    return html`<li
      class="thing is-${place.looks.replace(' ', '-')}${report && ' said-by'}"
      id="${ThingCard.nameOf(thing)}"
    >
      <details>
        <summary>
          ${!(place.isAtHome && ThingCard.isPlaced(thing) && !report) && ThingCard.whoOf(thing, place.isAtHome)}
          ${isWaiting && waitsOf(thing)}
          <div class="says">
            <h3>${ThingCard.headOf(thing)}</h3>
            ${about && !report && html`<p class="quiet">${Sentence.plain(about)}</p>`}
            ${isWaiting && waitingOf(thing)}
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
