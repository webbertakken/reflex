import { Fact, type FactName, type Wording, type WordingPart } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { toneOf } from './line.ts'
import { versionOf } from './to-the-letter.ts'

/** Where the page says how a fact is counted. */
export const howOf = (fact: FactName): string => `how-${fact.replaceAll(' ', '-')}`

/** Words in which each blank is a box that says what kind of word stood there. */
export const withBlanks = (words: string): Html =>
  html`${words
    .split(/(\[[^\]]+\])/)
    .map((part, at) =>
      at % 2 === 0
        ? part
        : html`<span class="blank"><span class="vh">blank, </span>${part.slice(1, -1)}</span>`,
    )}`

/** What a part of a page is called in an address, as in `only-counted`. */
export const idOf = (name: string): string => name.replaceAll(' ', '-').toLowerCase()

/** Where the facts of a sentence are, as in `/harbour/51`. Null when none of them can be pressed. */
type Whose = string | null

const inHtml = (part: WordingPart, whose: Whose): Html | string => {
  if (part.is === 'can wait') return html`<a href="#${idOf(part.is)}">${part.text}</a>`
  if (part.is === 'name') return Sentence.name(part.text)
  if (part.is === 'verdict') return html`<span class="${toneOf(part.verdict)}">${part.text}</span>`
  if (part.is === 'version') return versionOf(part.text)
  if (part.is === 'words') return withBlanks(part.text)
  if (part.is === 'project')
    return html`<a href="/${part.text}#${idOf(part.part)}">${Sentence.name(part.text)}</a>`
  // What needs somebody leads on where a headline says it, and nowhere else.
  if (whose === null || part.is === 'you') return html`<b>${part.text}</b>`

  return Fact.hasAddress(part.fact)
    ? html`<a class="fact" href="${whose}/${part.at ?? part.fact}">${part.text}</a>`
    : html`<button type="button" class="fact" popovertarget="${howOf(part.fact)}">
        ${part.text}
      </button>`
}

export const Sentence = {
  /** With a large letter at its beginning. */
  capital: (says: string): string => says.slice(0, 1).toUpperCase() + says.slice(1),

  /** With a small one, for in the middle of another. */
  small: (says: string): string => says.slice(0, 1).toLowerCase() + says.slice(1),

  /** What a project is called. */
  name: KnownBy.name,

  /** A sentence of which each number can be pressed. */
  of: (wording: Wording | undefined, whose = ''): Html =>
    html`${wording?.map((part) => inHtml(part, whose))}`,

  /** The same sentence inside of something that is pressed as a whole. */
  plain: (wording: Wording | undefined): Html =>
    html`${wording?.map((part) => inHtml(part, null))}`,
} as const
