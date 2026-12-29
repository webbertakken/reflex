import type { HappenedEventPage } from './happened-event-page.ts'
import type { HappenedEverywherePage } from './happened-everywhere-page.ts'
import type { HappenedGroupPage } from './happened-group-page.ts'
import type { HappenedPage } from './happened-page.ts'
import type { Changed, ErrorsBeside, HappenedHead, HeldAgainst, NamedCount } from './happenings.ts'
import type { ShortNews } from './short-news.ts'
import { line, section } from './text-parts.ts'
import { Wording } from './wording.ts'

const { text } = Wording

type Counted = HeldAgainst & { readonly name: string }

const headOf = (
  { says, below, until, times }: Omit<HappenedHead, 'project'>,
  together: string,
): string[] => [
  `# ${text(says)}`,
  '',
  text(below),
  text(until),
  '',
  ...section(together, times.map(countOf)),
]

const andMore = (more: Wording | null): string[] => (more === null ? [] : [`- ${text(more)}`])

const countOf = ({ name, says }: Counted): string => `- ${name}: ${says}`

const namedOf = (one: NamedCount): string[] => [
  `${countOf(one)}${one.verdict === null ? '' : `, ${one.verdict}`}`,
  ...line('event', one.at ?? undefined),
]

const changedOf = ({ project, verdict, at, says, counts, began, problems }: Changed): string[] => [
  `- ${verdict}: ${text(says)}`,
  ...line('event', at),
  ...line('counted', counts.says),
  `  - ${text(began)}`,
  ...problems.flatMap(({ number, says: its }) =>
    line('began that day', `${project}/${number}, ${text(its)}`),
  ),
]

const besideOf = (beside: ErrorsBeside | null): readonly string[] =>
  beside === null
    ? []
    : section('Errors beside what persons did', [
        countOf({ ...beside.persons, name: 'Things that persons did' }),
        `${countOf({ ...beside.errors, name: 'Errors' })}${beside.errors.verdict === null ? '' : `, ${beside.errors.verdict}`}`,
      ])

const releasesOf = ({ releases }: Pick<HappenedEventPage, 'releases'>): readonly string[] =>
  section(
    'What came out',
    releases.map(({ daysAgo, says }) => `- ${says}: ${daysAgo} days ago`),
  )

/** What happens in a project as an agent reads it: docs/specs/004-interface-design/pages.md. */
export const HappenedText = {
  of: (page: HappenedPage): string => {
    const { changed, beside, fresh, groups, most, wrong, who } = page
    return [
      ...headOf(page, 'All together'),
      ...section('What changed', changed.flatMap(changedOf)),
      ...(fresh === null
        ? []
        : section('What is new', [
            `- ${text(fresh.says)}`,
            ...fresh.events.flatMap(namedOf),
            ...andMore(fresh.more),
          ])),
      ...section(
        'What happens here',
        groups.map((group) =>
          [`${countOf(group)}.`, ...(group.counts === null ? [] : [text(group.counts)])].join(' '),
        ),
      ),
      ...besideOf(beside),
      ...section('What happens most', most.map(countOf)),
      ...section('What goes wrong most', wrong.map(countOf)),
      ...section('Who did it', who.map(countOf)),
    ].join('\n')
  },

  /** The same of all projects. Each event has its whole address, for there is more than one project. */
  everywhere: ({
    silent,
    changed,
    groups,
    beside,
    wrong,
    who,
    ...page
  }: HappenedEverywherePage): string =>
    [
      ...headOf(page, 'All together'),
      ...silent.flatMap((one) => [text(one), '']),
      ...section(
        'What changed',
        changed.flatMap((one) => changedOf({ ...one, at: `${one.project}/happened/${one.at}` })),
      ),
      ...section(
        'Every project',
        groups.map((group) =>
          [
            countOf(group),
            group.means,
            ...(group.was === null ? [] : [`${group.changed.length} changed`]),
          ].join(', '),
        ),
      ),
      ...besideOf(beside),
      ...section(
        'What goes wrong most',
        wrong.map((one) => countOf({ ...one, name: `${one.project}, ${one.name}` })),
      ),
      ...section('Who did it', who.map(countOf)),
    ].join('\n'),

  /** What the page of a project says of it. */
  inShort: (project: string, news: ShortNews | null): readonly string[] =>
    news === null
      ? []
      : section('What happened', [
          [text(news.says), text(news.below)].join(' '),
          ...news.events.flatMap(({ name, at, verdict, counts }) => [
            `- ${verdict === null ? '' : `${verdict}: `}${name}: ${counts.says}`,
            ...line('event', at),
          ]),
          ...line('more', `reflex show ${project}/happened`),
        ]),

  ofEvent: (page: HappenedEventPage): string => {
    const { project, at, changed, swing, ask, beside, who } = page
    return [
      ...headOf(page, 'In each time'),
      ...section('What is known', [
        `- event: ${at}`,
        ...(changed === null
          ? []
          : [
              `- ${changed.verdict}: ${text(changed.began)}`,
              ...changed.problems.map(
                ({ number, says }) => `- began that day: ${project}/${number}, ${text(says)}`,
              ),
            ]),
        ...(swing === null ? [] : [`- ${text(swing)}`]),
        ...(ask === null ? [] : [`- why: ${project}/${ask}`]),
      ]),
      ...section('Who did it', who.map(countOf)),
      ...releasesOf(page),
      ...beside.flatMap(({ group, holds, more: others }) =>
        section(group, [...holds.map(countOf), ...andMore(others)]),
      ),
    ].join('\n')
  },

  ofGroup: (page: HappenedGroupPage): string => {
    const { holds, more, silent } = page
    return [
      ...headOf(page, 'In each time'),
      ...section('What is in it', [
        ...holds.flatMap(namedOf),
        ...andMore(more),
        ...andMore(silent),
      ]),
    ].join('\n')
  },
} as const
