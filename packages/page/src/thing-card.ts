import { Wording, type Choice, type Thing } from '@reflex/handover'
import { formOf, formsOf, markedOf } from './choices.ts'
import { dots } from './dots.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { markOf } from './mark.ts'
import { numbered } from './numbered.ts'
import { largeRoundsOf, roundsOf } from './rounds-line.ts'
import { Sentence, withBlanks } from './sentence.ts'

/** What a thing is called by within its project: a problem, a fact, or trust in a kind of repair. */
const withinOf = ({ number, fact }: Thing): string => fact ?? String(number ?? 'trust')

const doorOf = (thing: Thing): string => `/${thing.project}/${withinOf(thing)}`

/** What a thing shows for it: its errors, its rounds, or the repairs that held. */
const evidenceOf = ({ chart, line, held }: Thing, away: number): Html | null => {
  if (line !== undefined) return roundsOf(line)
  if (held !== undefined) {
    const marks = Array.from({ length: Math.min(held, 9) }, () => markOf('proven'))
    return html`<span class="held">${marks}${markOf('needs a person')}</span>`
  }
  return chart === undefined ? null : dots(chart, 'small', away)
}

/** Each choice with what comes of it, so that nobody has to press one to learn that. */
const choicesOf = (thing: Thing, choices: readonly Choice[], next: string): Html => {
  const { number, fact } = thing
  const at = number === undefined ? fact && `/${thing.project}/${fact}` : ThingCard.factsOf(thing)
  return html`<div class="choices choose">
    ${choices.map(
      (choice, nth) =>
        html`<div>
          ${formOf(choice, { to: doorOf(thing), first: nth === 0 ? 'first' : '', next })}${
            choice.brings !== undefined && html`<p>${choice.brings}</p>`
          }
        </div>`,
    )}${at !== undefined && html`<a class="more-of" href="${at}">More about it</a>`}
  </div>`
}

export type Place = {
  readonly away: number
  readonly isOpen: boolean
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

  /** What needs a person: one sentence with its evidence, which opens, and under it what can be done. */
  of: (thing: Thing, { away, isOpen, next, isAtHome }: Place): Html => {
    const { mark, says, about, stands, words, counted, chart, line, said, withoutYou } = thing
    const whose = ThingCard.factsOf(thing)
    return html`<li class="thing" id="${ThingCard.nameOf(thing)}">
      <details${isOpen && html` open`}>
        <summary>
          ${!(isAtHome && ThingCard.isPlaced(thing)) && ThingCard.whoOf(thing)}
          <div class="says">
            <h3>${mark === 'failed' && markOf(mark)}${Sentence.plain(says)}</h3>
            ${about && html`<p class="quiet">${Sentence.plain(about)}</p>`}
            ${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
            ${said && markedOf(said)}
          </div>
          <div class="evidence">${evidenceOf(thing, away)}</div>
        </summary>
        <div class="body">
          ${words !== undefined && html`<p class="words">${withBlanks(words)}</p>`}
          ${chart && html`<div class="chart">${dots(chart, 'large', away)}</div>`}
          ${line && html`<div class="chart">${largeRoundsOf(line)}</div>`}
          ${withoutYou && html`<p class="quiet"><b>Without you:</b> ${Sentence.of(withoutYou, whose)}</p>`}
        </div>
      </details>
      ${counted && html`<p class="quiet counted">${Sentence.of(counted, whose)}</p>`}
      ${thing.choices && choicesOf(thing, thing.choices, next)}
    </li>`
  },
} as const
