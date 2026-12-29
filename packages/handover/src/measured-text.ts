import { capital } from './handover.ts'
import type { MeasuredAsk } from './measured-ask.ts'
import type { MeasuredLead } from './measured-lead.ts'
import type { MeasuredPage } from './measured-page.ts'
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

const worstOf = ({ worst, known }: MeasuredLead): readonly string[] => {
  const { name, is, budget, was } = worst
  const allowed = budget === null ? '' : `, of ${budget}`
  const before = was === null ? '' : ` It was ${was}.`
  return [
    ...line('furthest over', `${name}: ${is}${allowed}.${before}`),
    ...known.flatMap((one) => line('known', text(one))),
  ]
}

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

/** What is measured as an agent reads it: docs/specs/015-measurements/measurements.md, "For an agent". */
export const MeasuredText = {
  round: roundOf,

  of: (
    { project, says, below, problems, news, groups }: MeasuredPage,
    thingIn: (thing: Thing) => readonly string[],
  ): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...section(
        'Over their budget',
        problems.flatMap((one) => [...thingIn(one.thing), ...worstOf(one)]),
      ),
      ...section(
        'Look',
        news.flatMap(({ mark, says: its, below: more, path, ask }) => [
          `- ${mark}: ${text(its)} ${text(more)}`,
          ...line('at', path),
          ...askIn(ask),
        ]),
      ),
      ...groups.flatMap(({ name, count, rows }) => section(`${name}: ${count}`, rows.map(rowOf))),
      ...(groups.length === 0
        ? []
        : [`All of one: reflex show ${project}/measured/<what stands before its name>`, '']),
    ].join('\n'),

  ofOne: (page: MeasurementPage, thingIn: (thing: Thing) => readonly string[]): string => {
    const { project, says, below, problem, known, range, how, ask, done } = page
    const { rounds, more, line: its, whole, stretches, group } = page
    return [
      `# ${text(says)}`,
      '',
      ...(below.length === 0 ? [] : [text(below), '']),
      ...section('What is known', [
        ...known.map((one) => `- ${text(one)}`),
        ...(range === null ? [] : [`- commits: git log --oneline ${range}`]),
        ...(how === null ? [] : [`- measure again: ${how}`]),
        `- send a round: reflex measured ${project} round.json`,
      ]),
      ...section('What to do', askLines(ask)),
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
