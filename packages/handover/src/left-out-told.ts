import type { LeftOutAlike, LeftOutLately, News } from '@reflex/ledger'
import { capital } from './capital.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { say, Wording } from './wording.ts'

/** How many kinds are told by themselves. */
const MOST = 8

/** What was left out of the messages of a project, for its makers. */
export type LeftOutTold = {
  readonly says: Wording
  readonly below: Wording
  readonly rows: readonly {
    readonly name: string
    /** How often it came, and who told the last one. */
    readonly often: string
  }[]
  /** How many kinds there are more, or null when all are told. */
  readonly more: Wording | null
}

/** What a project answered, by its name. */
type Told = { readonly project: string; readonly news: News }

const FROM = { browser: 'in a browser', server: 'on a server', machine: 'on a machine' } as const

/** An event tells how many of its words are on a list. */
const eventBeside = (at: string, known: number): string => {
  if (known === 0) return 'An event whose first word is on no list'
  return known === 1
    ? `An event of ${at} whose second word is on no list`
    : `The event ${at} with a type that does not fit its list`
}

const NAMES: Readonly<Record<LeftOutAlike['kind'], (at: string, known: number) => string>> = {
  event: eventBeside,
  step: () => 'An error in a step that is on no list',
  sentence: (at) => `The sentence of an error in ${at}, which counts as an unknown one`,
  page: (at) => `The page of an error in ${at}`,
  platform: (at) => `What an error in ${at} ran on`,
  way: () => 'A repository that came by a way on no list',
}

const things = (all: number): string => `${Count.of(all, 'thing')} ${all === 1 ? 'was' : 'were'}`

/** docs/specs/004-interface-design/parts.md, "Left out". */
export const LeftOutTold = {
  /** On the page of its project. */
  of: (leftOut: LeftOutLately | null, clock: Clock): LeftOutTold | null =>
    leftOut && {
      says: say`${things(leftOut.all)} left out in ${`${leftOut.days}`} days, for a word of each is on no list. The last one came ${clock.ago(leftOut.last)}.`,
      below: say`All else of their messages counts. Reflex keeps no word that it does not know, so look in your code for what the vocabulary lacks, and hand that over again.`,
      rows: leftOut.alike.slice(0, MOST).map((alike) => ({
        name: NAMES[alike.kind](alike.beside.join('/'), alike.beside.length),
        often: `${capital(Count.times(alike.count))}. The last one came ${clock.ago(alike.last)}, of ${alike.version} ${FROM[alike.place]}.`,
      })),
      more: leftOut.alike.length > MOST ? say`And ${`${leftOut.alike.length - MOST}`} more.` : null,
    },

  /** Of all projects, a line for each that has any, which leads to all of it. */
  together: (told: readonly Told[], clock: Clock): readonly Wording[] =>
    told.flatMap(({ project, news: { leftOut } }) =>
      leftOut === null
        ? []
        : [
            say`${things(leftOut.all)} left out at ${{ is: 'project', text: project, part: 'Left out' }} in ${`${leftOut.days}`} days, for its vocabulary lacks a word. The last one came ${clock.ago(leftOut.last)}.`,
          ],
    ),

  /** As an agent reads it. */
  text: (project: string, { says, below, rows, more }: LeftOutTold): readonly string[] => [
    `${Wording.text(says)} ${Wording.text(below)}`,
    '',
    ...rows.map(({ name, often }) => `- ${name}. ${often}`),
    ...(more === null ? [] : [`- ${Wording.text(more)}`]),
    `- to hand it over: reflex vocabulary ${project} <file>`,
  ],
} as const
