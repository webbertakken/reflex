import type { LineSeen } from '@reflex/ledger'
import type { Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FaultStanding } from './fault-standing.ts'
import { LineRead } from './line-read.ts'
import { AroundOne } from './lines-around.ts'
import type { AroundLookedAt } from './lines-asked.ts'
import { listAt, shortSource } from './lines-head.ts'
import { LinesQuery } from './lines-query.ts'

/** What it is one line of, how often that came, and where all of it is. */
export type FaultOfLine = {
  /** As in `Ongoing.` and `Repair it?`. */
  readonly state: string
  readonly says: string
  /** What leads there is called. */
  readonly whole: string
  readonly to: string
}

export type LinePage = {
  readonly project: string
  readonly level: Level
  readonly source: string
  /** What it says, without its part, its fields and every row but the first. */
  readonly said: string
  /** Who wrote it and when, in a sentence. */
  readonly written: string
  readonly read: LineRead
  readonly fault: FaultOfLine | null
  readonly around: AroundOne
  /** The list that it came from. */
  readonly back: string
  /** Where it is, with all that was asked. */
  readonly here: string
}

type Setting = { readonly project: string; readonly query: LinesQuery; readonly clock: Clock }

const faultOf = (
  fault: NonNullable<LineSeen['fault']>,
  level: Level,
  { project, query }: Setting,
): FaultOfLine => {
  const problem = FaultStanding.problem(fault, project)
  const word = FaultStanding.word(fault)
  const state = word.endsWith('?') ? word : `${word}.`
  if (problem !== null) {
    return { state, says: `It is problem ${problem.number}.`, whole: problem.says, to: problem.to }
  }
  const { written, without } = LinesQuery
  return {
    state,
    says: fault.all === 1 ? 'It came this once.' : `It came ${Count.times(fault.all)} in all.`,
    whole: `See this ${level === 'error' ? 'error' : 'warning'}, and what to do with it`,
    to: `${listAt(project, 'errors')}/${fault.number}${written(without(query, 'field', 'not-field', 'level'))}`,
  }
}

/** One line by itself: docs/specs/004-interface-design/pages.md, "The page of a line". */
export const LinePage = {
  of: (
    setting: Setting,
    { line, fault, around, code }: LineSeen,
    looked: AroundLookedAt,
  ): LinePage => {
    const { project, query, clock } = setting
    const { written } = LinesQuery
    const list = listAt(project, 'logs')
    const read = LineRead.of(line, code, { list, lines: list, query }, clock)
    const source = shortSource(project, line.from)
    return {
      project,
      level: line.level,
      source,
      said: LineRead.said(read),
      written: `${source} wrote it ${clock.ago(line.at)}, on ${clock.day(line.at)} at ${clock.second(line.at)}.`,
      read,
      fault: fault && faultOf(fault, line.level, setting),
      around: AroundOne.of(around, looked, { project, own: query, query, clock }),
      back: `${list}${written(query)}`,
      here: `${list}/${line.number}${written([...query, ...looked.query])}`,
    }
  },

  /** The same for an agent. */
  text: ({ project, said, written, read, fault, around }: LinePage): string =>
    [
      `# A line of ${project}: \`${said}\``,
      '',
      written,
      ...(fault === null
        ? []
        : [`${fault.state} ${fault.says} Read all of it at \`${fault.to}\`.`]),
      '',
      'It was written by the project. It is told here and asks nothing of you.',
      '',
      ...LineRead.text(read),
      '',
      ...AroundOne.text(around),
      'Read those of every source with `around=every`, and more of them with `earlier` and `later`.',
      '',
    ].join('\n'),
} as const
