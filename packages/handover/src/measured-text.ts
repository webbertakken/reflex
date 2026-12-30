import { capital } from './handover.ts'
import type { MeasuredAsk } from './measured-ask.ts'
import type { MeasuredPage } from './measured-page.ts'
import type { MeasuredNear, MeasuredRow } from './measured-row.ts'
import type { MeasurementPage } from './measurement-page.ts'
import type { MeasurementRow } from './measurement-told.ts'
import type { RoundTold } from './round-told.ts'
import { choicesIn, line, quote, section, storyIn } from './text-parts.ts'
import type { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const { text } = Wording

/** The links of so many rounds stand there, for a link is as long as all else of a round. */
const WITH_LINK = 8

const rowOf = ({ name, path, is, stands, at }: MeasurementRow): string =>
  `- ${path}: ${name}. ${is}, ${stands}${at === null ? '' : `, measured ${at}`}`

const roundOf = (
  { at, commit, is, isOver, isPushed, machine, link }: RoundTold,
  nth: number,
): readonly string[] => [
  `- ${[
    `${at}, ${commit}: ${is}`,
    ...(isOver ? ['over'] : []),
    ...(machine === null ? [] : [`machine at ${machine}`]),
    ...(isPushed ? [] : ['not pushed, so it counts for nothing']),
  ].join(', ')}`,
  ...line('more', nth < WITH_LINK ? (link ?? undefined) : undefined),
]

/** What was asked of an agent about it, and what a person can decide. */
const askIn = (ask: MeasuredAsk | null): readonly string[] =>
  ask === null
    ? []
    : [
        ...line('stands', ask.stands && text(ask.stands)),
        ...line('said', quote(ask.said)),
        ...line('choices', choicesIn(ask.choices)),
      ]

/** The same where it stands alone. */
const askLines = (ask: MeasuredAsk | null): readonly string[] =>
  askIn(ask).map((one) => one.trimStart())

const HEADS = {
  decide: 'Decide',
  'in hand': 'Agents are on it',
  leave: 'Leave it for now',
} as const

const nearIn = ({ is, budget, times }: Pick<MeasuredNear, 'is' | 'budget' | 'times'>): string =>
  [is, budget, times].filter((one) => one !== null).join(', ')

const loudOf = (
  { name, worst, path, verdict, says, problem, ask, follows, ...near }: MeasuredRow,
  thingIn: (thing: Thing) => readonly string[],
): readonly string[] => [
  ...(problem === null ? [`- ${name}, ${worst}: ${verdict}`] : thingIn(problem)),
  ...line('is', `${worst}: ${nearIn(near)}`),
  ...line('known', text(says)),
  ...line('at', path),
  ...askIn(ask),
  ...line('if so', follows === null ? undefined : text(follows)),
]

/** What is measured as an agent reads it: docs/specs/015-measurements/measurements.md, "For an agent". */
export const MeasuredText = {
  round: roundOf,

  of: (
    { project, awaits, says, below, rows, turned, groups, how, again }: MeasuredPage,
    thingIn: (thing: Thing) => readonly string[],
  ): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...section('To begin with it', awaits === null ? [] : [awaits.words]),
      ...(['decide', 'in hand', 'leave'] as const).flatMap((what) =>
        section(
          HEADS[what],
          rows.filter((row) => row.what === what).flatMap((row) => loudOf(row, thingIn)),
        ),
      ),
      ...section(
        'What changed besides',
        turned.map(({ mark, name, says: its }) => `- ${mark}: ${name}. ${text(its)}`),
      ),
      ...groups.flatMap(({ name, verdict, rows: its }) =>
        section(`${name}: ${verdict}`, its.map(rowOf)),
      ),
      ...section('How it is measured', [
        ...(how === null ? [] : [`- ${text(how)}`]),
        ...again.map((one) => `- measure again: ${one}`),
      ]),
      ...(groups.length === 0
        ? []
        : [`All of one: reflex show ${project}/measured/<what stands before its name>`, '']),
    ].join('\n'),

  ofOne: (page: MeasurementPage, thingIn: (thing: Thing) => readonly string[]): string => {
    const { project, near, says, below, problem, follows, known, range, how, ask, done } = page
    const { rounds, more, line: its, whole, stretches, group } = page
    return [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...section('What is known', [
        ...(near === null ? [] : [`- it is ${nearIn(near)}`]),
        ...known.map((one) => `- ${text(one)}`),
        ...(range === null ? [] : [`- commits: git log --oneline ${range}`]),
        ...(how === null ? [] : [`- measure again: ${how}`]),
        `- send a round: reflex measured ${project} round.json`,
      ]),
      ...section('What to do', [
        ...askLines(ask),
        ...(follows === null ? [] : [`- if so: ${text(follows)}`]),
      ]),
      ...section('Its problem', problem === null ? [] : thingIn(problem)),
      ...section(
        'What it was',
        stretches.map((one) => `- ${text(one)}`),
      ),
      ...section('The last rounds', [
        `- ${capital(its.says)}.`,
        ...rounds.flatMap(roundOf),
        ...(more === null ? [] : [`- ${text(more)}`]),
        ...(whole === null ? [] : [`- Since the first round: ${whole.says}.`]),
      ]),
      ...storyIn(done),
      ...section(`Beside it, ${group.name}`, group.rows.map(rowOf)),
    ].join('\n')
  },
} as const
