import type { MeasuredPage } from './measured-page.ts'
import type { MeasurementPage, RoundTold } from './measurement-page.ts'
import type { MeasurementRow } from './measurement-told.ts'
import { line, section } from './text-parts.ts'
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

/** What is measured as an agent reads it: docs/specs/015-measurements/measurements.md, "For an agent". */
export const MeasuredText = {
  of: (
    { project, says, below, problems, news, groups }: MeasuredPage,
    thingIn: (thing: Thing) => readonly string[],
  ): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      '',
      ...section('Over their budget', problems.flatMap(thingIn)),
      ...section(
        'Look',
        news.flatMap(({ mark, says: its, below: more, of }) => [
          `- ${mark}: ${text(its)} ${text(more)}`,
          ...line('at', of.path),
        ]),
      ),
      ...groups.flatMap(({ name, rows }) => section(name, rows.map(rowOf))),
      ...(groups.length === 0
        ? []
        : [`All of one: reflex show ${project}/measured/<what stands before its name>`, '']),
    ].join('\n'),

  ofOne: (page: MeasurementPage, thingIn: (thing: Thing) => readonly string[]): string => {
    const { project, says, below, problem, known, range, how, rounds, more, stretches, group } =
      page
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
      ...section('Its problem', problem === null ? [] : thingIn(problem)),
      ...section(
        'What it was',
        stretches.map((one) => `- ${text(one)}`),
      ),
      ...section('The last rounds', [
        ...rounds.flatMap(roundOf),
        ...(more === null ? [] : [`- ${text(more)}`]),
      ]),
      ...section(`Beside it, ${group.name}`, group.rows.map(rowOf)),
    ].join('\n')
  },
} as const
