import type { Choice } from './choice.ts'
import type { FindPage } from './find-page.ts'
import { InHand, type Said } from './in-hand.ts'
import type { ProblemPage } from './problem-page.ts'
import type { Done } from './story.ts'
import { Wording } from './wording.ts'

/** A fact of a thing, on a line under it. */
export const line = (name: string, says: string | undefined): string[] =>
  says === undefined ? [] : [`  - ${name}: ${says}`]

export const quote = (said: Said | undefined): string | undefined =>
  said && `"${said.words}" by ${said.by}, ${said.at}`

/** Nothing where nothing can be chosen. */
export const choicesIn = (choices: readonly Choice[] | undefined): string | undefined =>
  choices?.length
    ? choices
        .map(({ name, because }) =>
          because === undefined ? name : `${name} (best, for ${because})`,
        )
        .join(' | ')
    : undefined

/** What comes of each choice, on a line of its own. What Later leaves stands there as `without you`. */
export const bringsIn = (choices: readonly Choice[] | undefined): readonly string[] =>
  (choices ?? []).flatMap(({ name, asks, brings }) =>
    asks === null ? [] : line(`if ${name}`, brings),
  )

export const storyIn = (done: readonly Done[]): readonly string[] =>
  section(
    'What was done',
    done.flatMap(({ at, says, said }) => [
      `- ${at}: ${Wording.text(says)}`,
      ...line('said', said && `"${InHand.onOneLine(said)}"`),
    ]),
  )

/** What is measured in a project in one sentence, and where all of it is. */
export const measuredIn = (project: string, measured: Wording | null): readonly string[] =>
  measured === null
    ? []
    : section('What is measured', [
        `- ${Wording.text(measured)}`,
        ...line('more', `reflex show ${project}/measured`),
      ])

/** A part under its own name, or nothing when there is nothing in it. */
export const section = (name: string, lines: readonly string[]): readonly string[] =>
  lines.length === 0 ? [] : [`## ${name}`, '', ...lines, '']

/** A line of what is known, or none where nobody knows it. */
export const known = (name: string, what: string | null | false): readonly string[] =>
  what === null || what === false ? [] : [`- ${name}: ${what}`]

/** Something that was found, by its address. */
export const eventFound = ({ at, name, words: own, says }: FindPage['pages'][number]): string =>
  `- ${at}: ${name}${own === null ? '' : ` (${own})`}, ${Wording.text(says)}.`

/** What somebody could not do, and why its repair proves less than it seems to. */
export const harmIn = ({ felt, doubt }: Pick<ProblemPage, 'felt' | 'doubt'>): readonly string[] => [
  ...known('harm', felt && Wording.text(felt)),
  ...known('doubt', doubt && Wording.text(doubt)),
]
