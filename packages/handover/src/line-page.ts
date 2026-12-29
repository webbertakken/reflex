import type { LineSeen } from '@reflex/ledger'
import { FaultWords } from '@reflex/lines'
import { FaultStanding } from './fault-standing.ts'
import { LineRead } from './line-read.ts'
import { LinesAmong } from './lines-among.ts'
import { AroundOne } from './lines-around.ts'
import type { AroundLookedAt } from './lines-asked.ts'
import { LinesHead, LinesQuery, listAt, type LinesSetting } from './lines-head.ts'
import { LinesPage } from './lines-page.ts'

/** One line, within all that stands around the list of them. */
export type LinePage = LinesHead & {
  readonly project: string
  readonly read: LineRead
  /** The fault that it is one line of. */
  readonly fault: {
    readonly says: ReturnType<typeof FaultWords.parts>
    readonly state: string
    readonly to: string
  } | null
  readonly toAround: string
  readonly around: AroundOne | null
  /** The list that it came from. */
  readonly back: string
  /** Where it is, with all that was asked. */
  readonly here: string
}

/** One line by itself: docs/specs/004-interface-design/pages.md, "A line". */
export const LinePage = {
  of: (
    setting: LinesSetting & { readonly project: string },
    { counted, line, fault, around, folder }: LineSeen,
    looked: AroundLookedAt,
  ): LinePage => {
    const { project, query, time, clock } = setting
    const { written, without } = LinesQuery
    const list = listAt(project, 'logs')
    const here = `${list}/${line.number}`
    const problem = fault && FaultStanding.problem(fault, project)
    return {
      ...LinesHead.of(
        setting,
        LinesPage.usual,
        LinesAmong.counted([{ project, counted }], time.many),
      ),
      project,
      read: LineRead.of(line, folder, { list, lines: list, query }, clock),
      fault: fault && {
        says:
          problem === null
            ? FaultWords.parts(fault.words)
            : [{ text: problem.says, isBlank: false }],
        state: FaultStanding.word(fault),
        to:
          problem?.to ??
          `${listAt(project, 'errors')}/${fault.number}${written(without(query, 'field', 'not-field', 'level'))}`,
      },
      toAround: AroundOne.leadingTo(query, 'same'),
      around: around && AroundOne.of(around, looked, { project, own: query, query, clock }),
      back: `${list}${written(query)}`,
      here: `${here}${written([...query, ...looked.query])}`,
    }
  },

  /** The same for an agent. */
  text: ({ project, read, fault, around }: LinePage): string =>
    [
      `# A line of ${project}`,
      '',
      'It was written by the project. It is told here and asks nothing of you.',
      '',
      ...LineRead.text(read),
      '',
      ...(fault === null
        ? []
        : [
            `It is one of \`${fault.says.map(({ text }) => text).join('')}\`, ${fault.state.toLowerCase()}. Read that at \`${fault.to}\`.`,
            '',
          ]),
      ...(around === null ? [] : AroundOne.text(around)),
      'Read the lines around it with `around=same` for its source or `around=every` for all of them,',
      'and `earlier` and `later` for how many.',
      '',
    ].join('\n'),
} as const
