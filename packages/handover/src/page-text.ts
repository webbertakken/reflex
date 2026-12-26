import type { FirstPage, Part } from './first-page.ts'
import type { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const { text } = Wording

const line = (name: string, says: string | undefined): string[] =>
  says === undefined ? [] : [`  - ${name}: ${says}`]

const words = (wording: Wording | undefined): string | undefined => wording && text(wording)

const thingIn = ({ product, number, mark, says, ...thing }: Thing): string[] => {
  const name = number === undefined ? product : `${product}/${number}`
  const said = thing.said && `"${thing.said.words}" by ${thing.said.by}, ${thing.said.at}`

  return [
    `- ${mark === 'needs a person' ? name : `${name}, ${mark}`}: ${text(says)}`,
    ...line('stands', words(thing.stands)),
    ...line('words', thing.words),
    ...line('kind', thing.kind),
    ...line('counted', words(thing.counted)),
    ...line('lately', words(thing.chart?.says)),
    ...line('said', said),
    ...line('without you', words(thing.withoutYou)),
    ...line('choices', thing.choices?.map((choice) => choice.name).join(' | ')),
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
} as const
