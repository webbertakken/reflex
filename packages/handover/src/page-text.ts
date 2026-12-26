import type { Choice } from './choice.ts'
import type { FactPage } from './fact-page.ts'
import type { FirstPage, Part } from './first-page.ts'
import { InHand, type Said } from './in-hand.ts'
import type { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const { text } = Wording

const line = (name: string, says: string | undefined): string[] =>
  says === undefined ? [] : [`  - ${name}: ${says}`]

const words = (wording: Wording | undefined): string | undefined => wording && text(wording)

const quote = (said: Said | undefined): string | undefined =>
  said && `"${said.words}" by ${said.by}, ${said.at}`

const choicesIn = (choices: readonly Choice[] | undefined): string | undefined =>
  choices?.map(({ name }) => name).join(' | ')

const thingIn = ({ product, number, fact, mark, says, ...thing }: Thing): string[] => {
  const within = fact ?? number
  const name = within === undefined ? product : `${product}/${within}`

  return [
    `- ${mark === 'needs a person' ? name : `${name}, ${mark}`}: ${text(says)}`,
    ...line('about', words(thing.about)),
    ...line('stands', words(thing.stands)),
    ...line('words', thing.words),
    ...line('kind', thing.kind),
    ...line('counted', words(thing.counted)),
    ...line('lately', words(thing.chart?.says)),
    ...line('said', quote(thing.said)),
    ...line('without you', words(thing.withoutYou)),
    ...line('choices', choicesIn(thing.choices)),
  ]
}

const partIn = ({ name, things, more }: Part): string[] => [
  `## ${name}`,
  '',
  ...things.flatMap(thingIn),
  ...(more === null ? [] : [`- ${text(more)}`]),
  '',
]

/** The first page as an agent reads it, in Markdown: docs/specs/004-interface-design/parts.md. */
export const PageText = {
  of: ({ headline, below, since, silent, parts, month, usage }: FirstPage): string =>
    [
      `# ${text(headline)}`,
      '',
      text(below),
      text(since),
      ...silent.map(text),
      '',
      ...parts.flatMap(partIn),
      `## Who used it in ${month}`,
      '',
      '| Product | Used by | Came back | Three months in a row |',
      '| --- | --- | --- | --- |',
      ...usage.map(
        ({ product, by, cameBack, threeMonths }) =>
          `| ${[product, ...[by, cameBack, threeMonths].map(text)].join(' | ')} |`,
      ),
      '',
    ].join('\n'),

  /** A fact as an agent reads it. */
  ofFact: ({ address, says, about, how, stands, said, choices }: FactPage): string =>
    [
      `# ${text(says)}`,
      '',
      `- fact: ${address}`,
      `- about: ${text(about)}`,
      `- counted: ${how}`,
      ...(stands ? [`- why: ${text(stands)}`] : []),
      ...(said ? [`- said: ${quote({ ...said, words: InHand.onOneLine(said.words) })}`] : []),
      ...(choices.length === 0 ? [] : [`- choices: ${choicesIn(choices)}`]),
      '',
    ].join('\n'),
} as const
