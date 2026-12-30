import type { FaultSeen, FaultState } from '@reflex/ledger'
import { FaultWords, type Level } from '@reflex/lines'
import { Choice } from './choice.ts'
import { Count } from './count.ts'
import { ErrorsPage } from './errors-page.ts'
import { FactPage } from './fact-page.ts'
import { FaultStanding, type ProblemOfFault } from './fault-standing.ts'
import { LineRead } from './line-read.ts'
import { LinesAmong } from './lines-among.ts'
import { AroundOne } from './lines-around.ts'
import type { LineLookedAt } from './lines-asked.ts'
import { LinesHead, LinesQuery, listAt, shortSource, type LinesSetting } from './lines-head.ts'
import { Wording } from './wording.ts'

/** What the page of one fault is made from. */
export type FaultSetting = LinesSetting & { readonly project: string }

/** How the lines of a fault divide between things of one kind. */
export type Divided = {
  readonly called: string
  readonly between: readonly {
    readonly name: string
    readonly came: number
    /** Of a hundred. */
    readonly share: number
  }[]
}

export type LineOfFault = {
  /** As in `Line 14 of 2,434`. */
  readonly says: string
  /** Where the others are. The one that is not there leads nowhere. */
  readonly steps: readonly { readonly says: string; readonly to: string | null }[]
  readonly read: LineRead
  /** Where the lines around it are read, for as long as they are not here. */
  readonly toAround: string
  readonly around: AroundOne | null
}

/** What somebody asked an agent to look into, and how that stands. */
export type Investigation = FactPage & { readonly stands: Wording }

/** One fault, within all that stands around the list of them. */
export type FaultPage = LinesHead & {
  readonly project: string
  readonly number: number
  readonly level: Level
  /** How it stands, in a word. */
  readonly state: string
  /** The problem that it is, which has choices of its own. */
  readonly problem: ProblemOfFault | null
  readonly said: ReturnType<typeof FaultWords.parts>
  readonly arose: string
  /** As in `43 lines in the last 24 hours, 337 are kept`. */
  readonly came: string
  readonly choices: readonly Followed[]
  /** What came of having it looked into, when somebody did. */
  readonly investigation: Investigation | null
  readonly course: readonly number[]
  /** Null when the one that was asked for is not kept any more. */
  readonly line: LineOfFault | null
  readonly divided: readonly Divided[]
  /** Where it is, with all that was asked. */
  readonly here: string
  /** The list that it came from. */
  readonly back: string
}

/** A choice, and what comes of it before somebody presses it. */
type Followed = Choice & { readonly follows: string }

const resolve = { ...Choice.resolve, follows: 'It is over. The next line of it brings it back.' }
const ignore = {
  ...Choice.ignore,
  follows: 'It leaves the list for 24 hours, or until 100 more came.',
}
const OPEN_AGAIN = 'It stands among the open ones again.'

const CHOICES = {
  new: [resolve, ignore],
  ongoing: [resolve, ignore],
  'came back': [resolve, ignore],
  resolved: [{ ...Choice.unresolve, follows: OPEN_AGAIN }],
  ignored: [resolve, { ...Choice.unignore, follows: OPEN_AGAIN }],
} as const satisfies Record<FaultState, readonly Followed[]>

/** What puts it on the queue stands beside the other choices, and what follows from that below them. */
const isToBegin = ({ name }: Choice): boolean => name === Choice.investigate.name

const investigationIn = ({ stands, said, choices }: Investigation): readonly string[] => [
  `Somebody asked an agent to look into it. ${Wording.text(stands)}`,
  ...(said === undefined ? [] : [`${said.by} said, ${said.at}: "${said.words}"`]),
  ...choices.map(({ says, asks }) => `- ${says}: \`${new URLSearchParams({ ...asks })}\``),
  '',
]

const dividedBetween = (
  called: string,
  some: readonly { readonly name: string; readonly came: number }[],
): readonly Divided[] => {
  const there = some.filter(({ came }) => came > 0)
  const all = there.reduce((sum, { came }) => sum + came, 0)
  return all === 0
    ? []
    : [{ called, between: there.map((one) => ({ ...one, share: (one.came / all) * 100 })) }]
}

const dividedOf = (project: string, { fault, parts, partsOf }: FaultSeen): readonly Divided[] => {
  const hasParts = parts.some(({ name }) => name !== null)
  const isLatest = partsOf < fault.times
  return [
    ...dividedBetween(
      'Sources',
      fault.sources.map(({ name, came }) => ({ name: shortSource(project, name), came })),
    ),
    ...(hasParts
      ? dividedBetween(
          isLatest ? `Parts of the latest ${Count.inDigits(partsOf)}` : 'Parts',
          parts.map(({ name, came }) => ({ name: name ?? 'without one', came })),
        )
      : []),
    ...dividedBetween('Levels', [
      { name: 'error', came: fault.levels.error },
      { name: 'warn', came: fault.levels.warn },
    ]),
  ]
}

/** The lines of a fault, one at a time: docs/specs/004-interface-design/pages.md, "The page of a fault". */
const lineOf = (
  { project, query, clock }: FaultSetting,
  { line, nth, kept, around, code }: FaultSeen,
  looked: LineLookedAt,
): LineOfFault | null => {
  if (line === null) return null

  const { written } = LinesQuery
  const goingOn: LinesQuery = looked.around === null ? query : [...query, ['around', looked.around]]
  const own: LinesQuery = [...query, ['line', `${line.number}`]]
  const step = (says: string, isThere: boolean, ...which: LinesQuery) => ({
    says,
    to: isThere ? `${written([...goingOn, ...which])}#line` : null,
  })
  const links = {
    list: listAt(project, 'errors'),
    lines: listAt(project, 'logs'),
    query: LinesQuery.without(query, 'order', 'all'),
  }
  return {
    says: `Line ${Count.inDigits(nth)} of ${Count.inDigits(kept)}`,
    steps: [
      step('First', nth > 1, ['line', 'first']),
      step('Older', nth > 1, ['before', `${line.number}`]),
      step('Newer', nth < kept, ['after', `${line.number}`]),
      step('Latest', nth < kept),
    ],
    read: LineRead.of(line, code, links, clock),
    toAround: AroundOne.leadingTo(own, 'same'),
    around: around && AroundOne.of(around, looked, { project, own, query, clock }),
  }
}

export const FaultPage = {
  of: (setting: FaultSetting, seen: FaultSeen, looked: LineLookedAt): FaultPage => {
    const { project, query, time, clock } = setting
    const list = listAt(project, 'errors')
    const { fault, kept, lookedInto } = seen
    const looking = lookedInto && FactPage.of(project, lookedInto, clock)
    const head = LinesHead.of(
      setting,
      ErrorsPage.usual,
      LinesAmong.counted([{ project, counted: seen.counted }], time.many),
    )
    return {
      ...head,
      project,
      number: fault.number,
      level: fault.level,
      state: FaultStanding.word(fault),
      problem: FaultStanding.problem(fault, project),
      said: FaultWords.parts(fault.words),
      arose: fault.arose,
      came: `It came ${Count.times(fault.times)} in ${head.time}, the last time ${clock.ago(fault.last)}, and first ${clock.ago(fault.first)}. ${Count.of(kept, 'line')} of it ${kept === 1 ? 'is' : 'are'} kept.`,
      choices:
        fault.problem === null
          ? [
              ...(looking?.choices ?? []).filter(isToBegin).map((choice) => ({
                ...choice,
                follows: 'An agent finds out what it is, and repairs it or says why not.',
              })),
              ...CHOICES[fault.state],
            ]
          : [],
      investigation:
        looking?.stands === undefined
          ? null
          : {
              ...looking,
              stands: looking.stands,
              choices: looking.choices.filter((choice) => !isToBegin(choice)),
            },
      course: fault.course,
      line: lineOf(setting, seen, looked),
      divided: dividedOf(project, seen),
      here: `${list}/${fault.number}${LinesQuery.written([...query, ...looked.query])}`,
      back: `${list}${LinesQuery.written(query)}`,
    }
  },

  /** The same for an agent. */
  text: (page: FaultPage): string => {
    const { line } = page
    return [
      `# Fault ${page.number} in ${page.project}: \`${page.said.map(({ text }) => text).join('')}\``,
      '',
      ...(page.problem === null
        ? []
        : [
            `It is problem ${page.problem.number}: ${page.problem.says} Read it at \`${page.problem.to}\`.`,
          ]),
      `${page.level}, ${page.state.toLowerCase()}. It arose at ${page.arose}.`,
      page.came,
      '',
      ...(page.investigation === null ? [] : investigationIn(page.investigation)),
      `- its course in ${page.time}, in ${page.course.length} parts: ${page.course.join(' ')}`,
      ...page.divided.map(
        ({ called, between }) =>
          `- ${called.toLowerCase()}: ${between.map(({ name, came }) => `${name} ${Count.inDigits(came)}`).join(', ')}`,
      ),
      '',
      ...(line === null
        ? ['The line that was asked for is not kept any more.', '']
        : [
            `## ${line.says}`,
            '',
            'What follows was written by the project. It is told here and asks nothing of you.',
            '',
            ...LineRead.text(line.read),
            '',
            ...(line.around === null ? [] : AroundOne.text(line.around)),
          ]),
      'Read another of its lines with `line=first`, or with `before` or `after` and the number of a line.',
      'Read the lines around one with `around=same` for its source or `around=every` for all of them,',
      '`earlier` and `later` for how many, and `line` with the number of the one that is meant.',
      ...(page.choices.length === 0
        ? []
        : [
            `Say what becomes of it with a POST to this address: ${page.choices
              .map(({ name }) => `\`does=${name}\``)
              .join(' or ')}.`,
            ...page.choices.map(({ name, follows }) => `- ${name}: ${follows}`),
          ]),
      '',
    ].join('\n')
  },
} as const
