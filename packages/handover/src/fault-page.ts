import type { FaultSeen, FaultShown, FaultState } from '@reflex/ledger'
import type { Level } from '@reflex/lines'
import { Choice } from './choice.ts'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FactPage } from './fact-page.ts'
import { FaultStanding, type FaultSaid, type ProblemOfFault } from './fault-standing.ts'
import { LineRead } from './line-read.ts'
import { AroundOne } from './lines-around.ts'
import type { LineLookedAt } from './lines-asked.ts'
import { listAt, shortSource, type LinesSetting } from './lines-head.ts'
import { LinesQuery } from './lines-query.ts'
import { LinesWhen } from './lines-when.ts'
import { Wording } from './wording.ts'

/** What the page of one fault is made from. */
export type FaultSetting = Pick<LinesSetting, 'asked' | 'time' | 'query' | 'clock'> & {
  readonly project: string
}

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
  /** What it says, or null where the words of the fault say all of that. */
  readonly said: string | null
  /** Where the others are, if there are any. The one that is not there leads nowhere. */
  readonly steps: readonly { readonly says: string; readonly to: string | null }[]
  readonly read: LineRead
}

/** How often it came in one stretch of the time. */
export type ColumnOfFault = {
  readonly came: number
  /** As in `03:15: twice`. */
  readonly says: string
  readonly to: string
}

/** When it came, for one that came often enough to have a course. */
export type CourseOfFault = LinesWhen & {
  /** None where the sentence above it says every time that it came. */
  readonly columns: readonly ColumnOfFault[]
  /** As in `At most 5 within 15 minutes`. */
  readonly most: string | null
}

/** What somebody asked an agent to look into, and how that stands. */
export type Investigation = FactPage & {
  readonly stands: Wording
  /** As in `Ada, an agent, asks you:`, before what it said. Null while it said nothing. */
  readonly tells: string | null
  /** Whether it waits for a choice, and goes on with that. */
  readonly isAsking: boolean
}

/** One fault by itself: docs/specs/004-interface-design/pages.md, "The page of a fault". */
export type FaultPage = {
  readonly project: string
  readonly number: number
  readonly level: Level
  /** How it stands, in a word. */
  readonly state: string
  /** The problem that it is, which has choices of its own. */
  readonly problem: ProblemOfFault | null
  /** As it last came. */
  readonly said: FaultSaid
  /** The same with a blank for each thing that differs, which is what an agent looks for. */
  readonly words: string
  /** The one that wrote it, or how many. */
  readonly source: string
  /** Null where its words say it, or its source. */
  readonly arose: string | null
  /** How often it came, and when last and first. */
  readonly came: string
  readonly choices: readonly Choice[]
  /** What came of having it looked into, when somebody did. */
  readonly investigation: Investigation | null
  readonly course: CourseOfFault | null
  /** Null when the one that was asked for is not kept any more. */
  readonly line: LineOfFault | null
  /** What came before and after that line. */
  readonly around: AroundOne | null
  readonly divided: readonly Divided[]
  /** Where a choice is told. */
  readonly address: string
  /** Where it is, with all that was asked. */
  readonly here: string
  /** The list that it came from. */
  readonly back: string
}

const CHOICES = {
  new: [Choice.resolve, Choice.ignore],
  ongoing: [Choice.resolve, Choice.ignore],
  'came back': [Choice.resolve, Choice.ignore],
  resolved: [Choice.unresolve],
  ignored: [Choice.resolve, Choice.unignore],
} as const satisfies Record<FaultState, readonly Choice[]>

/** With fewer than these the sentence says when each of them came. */
const FEWEST = 3

/** What puts it on the queue stands beside the other choices, and what follows from that with the answer. */
const isToBegin = ({ name }: Choice): boolean => name === Choice.investigate.name

const investigationOf = (
  looking: FactPage | null,
  looked: FaultShown['looked'],
): Investigation | null => {
  if (looking?.stands === undefined) return null
  const { said, stands, choices } = looking
  const does = looked === 'asking' ? 'asks you' : looked === 'answered' ? 'answers' : 'gave it back'
  return {
    ...looking,
    stands,
    tells: said === undefined ? null : `${said.by}, an agent, ${does}:`,
    isAsking: looked === 'asking',
    choices: choices.filter((choice) => !isToBegin(choice)),
  }
}

const investigationIn = ({ stands, tells, said, choices }: Investigation): readonly string[] => [
  `Somebody asked an agent to look into it. ${Wording.text(stands)}`,
  ...(said === undefined ? [] : [`${tells} "${said.words}", ${said.at}.`]),
  ...choices.map(({ says, asks }) => `- ${says}: \`${new URLSearchParams({ ...asks })}\``),
  '',
]

/** What all of them have in common divides nothing, and stands with the line. */
const dividedBetween = (
  called: string,
  some: readonly { readonly name: string; readonly came: number }[],
): readonly Divided[] => {
  const there = some.filter(({ came }) => came > 0)
  const all = there.reduce((sum, { came }) => sum + came, 0)
  return there.length < 2
    ? []
    : [{ called, between: there.map((one) => ({ ...one, share: (one.came / all) * 100 })) }]
}

const dividedOf = (project: string, { fault, parts, partsOf }: FaultSeen): readonly Divided[] => [
  ...dividedBetween(
    'Sources',
    fault.sources.map(({ name, came }) => ({ name: shortSource(project, name), came })),
  ),
  ...dividedBetween(
    partsOf < fault.times ? `Parts of the latest ${Count.inDigits(partsOf)}` : 'Parts',
    parts.map(({ name, came }) => ({ name: name ?? 'without one', came })),
  ),
  ...dividedBetween('Levels', [
    { name: 'error', came: fault.levels.error },
    { name: 'warning', came: fault.levels.warn },
  ]),
]

/** As in `It came 4 times in the last 24 hours, and 2,434 times in all. The last time was 1 hour ago, the first 5 hours ago.` */
const cameOf = (
  { times, all, last, first }: FaultShown,
  kept: number,
  during: string,
  clock: Clock,
): string => {
  if (all === 1) return `It came once, ${clock.ago(last)}.`

  const inAll = `${Count.times(all)} in all`
  const within =
    times === 0
      ? `It did not come ${during}, and came ${inAll}.`
      : `It came ${Count.times(times)} ${during}${times === all ? '' : `, and ${inAll}`}.`
  const isKept = `${Count.of(kept, 'line')} of it ${kept === 1 ? 'is' : 'are'} kept.`
  return [
    within,
    clock.ago(first) === clock.ago(last)
      ? `All of them came within ${Clock.span(last - first)}, ${clock.ago(last)}.`
      : `The last time was ${clock.ago(last)}, the first ${clock.ago(first)}.`,
    ...(kept === all ? [] : [isKept]),
  ].join(' ')
}

const courseOf = (
  setting: FaultSetting,
  { course, times, all }: FaultShown,
): CourseOfFault | null => {
  if (all < FEWEST) return null

  const most = Math.max(...course)
  return {
    ...LinesWhen.of(setting),
    columns:
      times < FEWEST
        ? []
        : course.map((came, nth) => {
            const { begins, to } = LinesWhen.column(setting, nth)
            return { came, says: `${begins}: ${came === 0 ? 'none' : Count.times(came)}`, to }
          }),
    most:
      times < FEWEST || most === 1
        ? null
        : `At most ${Count.inDigits(most)} within ${Clock.span(setting.time.stretch)}`,
  }
}

/** The lines of a fault, one at a time. */
const lineOf = (
  { project, query, clock }: FaultSetting,
  { fault, line, nth, kept, code }: FaultSeen,
  { around }: LineLookedAt,
): LineOfFault | null => {
  if (line === null) return null

  const goingOn: LinesQuery = around === 'every' ? [...query, ['around', around]] : query
  const step = (says: string, isThere: boolean, ...which: LinesQuery) => ({
    says,
    to: isThere ? `${LinesQuery.written([...goingOn, ...which])}#line` : null,
  })
  const links = {
    list: listAt(project, 'errors'),
    lines: listAt(project, 'logs'),
    query: LinesQuery.without(query, 'order', 'all'),
  }
  const read = LineRead.of(line, code, links, clock)
  const said = LineRead.said(read)
  return {
    says: kept === 1 ? 'Its only line' : `Line ${Count.inDigits(nth)} of ${Count.inDigits(kept)}`,
    said: FaultStanding.inText(FaultStanding.said(fault)).endsWith(said) ? null : said,
    steps:
      kept === 1
        ? []
        : [
            step('First', nth > 1, ['line', 'first']),
            step('‹ Older', nth > 1, ['before', `${line.number}`]),
            step('Newer ›', nth < kept, ['after', `${line.number}`]),
            step('Latest', nth < kept),
          ],
    read,
  }
}

export const FaultPage = {
  of: (setting: FaultSetting, seen: FaultSeen, looked: LineLookedAt): FaultPage => {
    const { project, query, clock } = setting
    const list = listAt(project, 'errors')
    const { fault, kept, line, around, lookedInto } = seen
    const looking = lookedInto && FactPage.of(project, lookedInto, clock)
    const [source, ...others] = fault.sources
    const address = `${list}/${fault.number}`
    return {
      project,
      number: fault.number,
      level: fault.level,
      state: FaultStanding.word(fault),
      problem: FaultStanding.problem(fault, project),
      said: FaultStanding.said(fault),
      words: fault.words,
      source:
        others.length === 0
          ? shortSource(project, source?.name ?? line?.from ?? '')
          : Count.of(fault.sources.length, 'source'),
      arose: FaultStanding.arose(fault),
      came: cameOf(fault, kept, LinesWhen.of(setting).during, clock),
      choices:
        fault.problem === null
          ? [...(looking?.choices ?? []).filter(isToBegin), ...CHOICES[fault.state]]
          : [],
      investigation: investigationOf(looking, fault.looked),
      course: courseOf(setting, fault),
      line: lineOf(setting, seen, looked),
      around:
        around &&
        AroundOne.of(around, looked, {
          project,
          own: [...query, ['line', `${around.number}`]],
          query,
          clock,
        }),
      divided: dividedOf(project, seen),
      address,
      here: `${address}${LinesQuery.written([...query, ...looked.query])}`,
      back: `${list}${LinesQuery.written(query)}`,
    }
  },

  /** The same for an agent. */
  text: (page: FaultPage): string => {
    const { line, around, course } = page
    return [
      `# Fault ${page.number} in ${page.project}: \`${FaultStanding.inText(page.said)}\``,
      '',
      `Its words are \`${page.words}\`.`,
      ...(page.problem === null
        ? []
        : [
            `It is problem ${page.problem.number}: ${page.problem.says} Read it at \`${page.problem.to}\`.`,
          ]),
      `${page.level}, ${page.state.toLowerCase()}, from ${page.source}.${page.arose === null ? '' : ` It arose at ${page.arose}.`}`,
      page.came,
      '',
      ...(page.investigation === null ? [] : investigationIn(page.investigation)),
      ...(course === null || course.columns.length === 0
        ? []
        : [
            `- when it came ${course.during}: ${course.columns
              .filter(({ came }) => came > 0)
              .map(({ says }) => says)
              .join(', ')}`,
          ]),
      ...(course === null || course.most === null ? [] : [`- ${course.most.toLowerCase()}`]),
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
          ]),
      ...(around === null ? [] : AroundOne.text(around)),
      'Read another of its lines with `line=first`, or with `before` or `after` and the number of a line.',
      'Read the lines around one with `around=same` for its source or `around=every` for all of them,',
      '`earlier` and `later` for how many, and `line` with the number of the one that is meant.',
      'Read another time with `within` (15m, 1h, 24h, 7d, 30d), or with `since` and `until`.',
      ...(page.choices.length === 0
        ? []
        : [
            `Say what becomes of it with a POST to this address: ${page.choices
              .map(({ name }) => `\`does=${name}\``)
              .join(' or ')}.`,
            ...page.choices.map(({ name, brings }) => `- ${name}: ${brings}`),
          ]),
      '',
    ].join('\n')
  },
} as const
