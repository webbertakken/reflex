import { Count } from './count.ts'
import type { HappenedEventPage } from './happened-event-page.ts'
import type { HappenedEverywherePage } from './happened-everywhere-page.ts'
import type { HappenedGroupPage } from './happened-group-page.ts'
import type { HappenedPage } from './happened-page.ts'
import type { HappenedTimingPage } from './happened-timing-page.ts'
import {
  type Changed,
  type ErrorsBeside,
  type HappenedGroup,
  type HappenedHead,
  type HeldAgainst,
  type NamedCount,
} from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import type { ShortNews } from './short-news.ts'
import type { Story } from './stories.ts'
import { line, measuredIn, section } from './text-parts.ts'
import type { TimingTold } from './timings.ts'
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

/** A line for each group, and one for all of which nothing came. */
const groupOf = (group: HappenedGroup): string =>
  [
    `${countOf(group)}.`,
    ...(group.counts === null ? [] : [text(NamesShown.counted(group.counts))]),
  ].join(' ')

const withQuiet = (
  groups: readonly HappenedGroup[],
  rowOf: (group: HappenedGroup) => string,
): string[] => {
  const quiet = groups.filter(({ isQuiet }) => isQuiet).map(({ name }) => name)
  return [
    ...groups.filter(({ isQuiet }) => !isQuiet).map(rowOf),
    ...(quiet.length === 0 ? [] : [`- Not in these days: ${quiet.join(', ')}.`]),
  ]
}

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

const CAME = { 'went wrong': 'went wrong', 'went well': 'went well', 'at once': 'at once' } as const

const storyOf = (story: Story): string[] => {
  const { came, at, says, counts, began } = story
  if (came === 'changed') return changedOf(story)
  return [
    `- ${CAME[came]}: ${text(says)}`,
    ...line('event', at),
    ...line('counted', counts.says),
    ...(began.length === 0 ? [] : [`  - ${text(began)}`]),
  ]
}

const besideOf = (beside: ErrorsBeside | null): readonly string[] =>
  beside === null
    ? []
    : section('Errors beside what people did', [
        countOf({ ...beside.persons, name: 'Things that people did' }),
        `${countOf({ ...beside.errors, name: 'Errors' })}${beside.errors.verdict === null ? '' : `, ${beside.errors.verdict}`}`,
      ])

/** As in `Opening a page: 1.4 s, was 1.9 s, good, better`. */
const timedOf = ({
  name,
  now,
  was,
  rating,
  verdict,
}: Pick<TimingTold, 'name' | 'now' | 'was' | 'rating' | 'verdict'>): string => {
  const said = [now ?? 'too few to tell', was && `was ${was}`, rating, verdict]
  return `- ${name}: ${said.filter((one) => one !== null && one !== '').join(', ')}`
}

const releasesOf = ({
  releases,
  span,
}: Pick<HappenedEventPage, 'releases' | 'span'>): readonly string[] =>
  section(
    'What came out',
    releases.map(({ ago, says }) => `- ${says}: ${Count.of(ago, span === 1 ? 'hour' : 'day')} ago`),
  )

/** What happens in a project as an agent reads it: docs/specs/004-interface-design/pages.md. */
export const HappenedText = {
  of: (page: HappenedPage): string => {
    const { lead, also, timings, beside, fresh, groups, most, wrong, who } = page
    return [
      ...headOf(page, 'In each time'),
      ...section(
        'What there is to tell',
        [...(lead === null ? [] : [lead]), ...also].flatMap(storyOf),
      ),
      ...(fresh === null
        ? []
        : section('What is new', [
            `- ${text(fresh.says)}`,
            ...fresh.events.flatMap(namedOf),
            ...andMore(fresh.more),
          ])),
      ...section('What happens here', withQuiet(groups, groupOf)),
      ...(timings === null
        ? []
        : section('What three of four stayed within', [
            ...timings.first.map(timedOf),
            ...(
              [
                ['others', timings.others],
                ['too few to tell', timings.few],
                ['not in these days', timings.silent],
              ] as const
            ).flatMap(([what, names]) =>
              names.length === 0 ? [] : [`- ${what}: ${names.join(', ')}`],
            ),
          ])),
      ...besideOf(beside),
      ...section('What happens most', most.map(countOf)),
      ...section('What goes wrong most', wrong.map(countOf)),
      ...section('Who did it', who.map(countOf)),
      ...measuredIn(page.project, page.measured),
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
        withQuiet(groups, (group) =>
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
  inShort: (
    project: string,
    news: (ShortNews & { readonly isHeadline: boolean }) | null,
  ): readonly string[] =>
    news === null
      ? []
      : section('What happened', [
          [...(news.isHeadline ? [] : [text(news.says)]), text(news.below)].join(' '),
          ...news.events.flatMap(({ name, at, verdict, counts }) => [
            `- ${verdict === null ? '' : `${verdict}: `}${name}: ${counts.says}`,
            ...line('event', at),
          ]),
          ...line('more', `reflex show ${project}/happened`),
        ]),

  ofEvent: (page: HappenedEventPage): string => {
    const { project, at, timing, changed, swing, ask, beside, who } = page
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
        ...(timing === null ? [] : [`- a range of: ${timing}`]),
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
    const { holds, steps, more, silent } = page
    return [
      ...headOf(page, 'In each time'),
      ...(steps === null
        ? section('What is in it', [
            ...holds.flatMap(namedOf),
            ...andMore(more),
            ...andMore(silent),
          ])
        : section(
            'Step by step',
            steps.flatMap(({ wentOn, ...step }) => [
              ...namedOf(step),
              ...line('from the step before', wentOn ?? undefined),
            ]),
          )),
    ].join('\n')
  },

  ofTiming: ({ timing, says, below, until, times, known, ranges }: HappenedTimingPage): string =>
    [
      `# ${text(says)}`,
      '',
      text(below),
      text(until),
      '',
      ...section(
        'What three of four stayed within',
        times.map((one) => timedOf({ ...one, rating: null, verdict: null })),
      ),
      ...section('What is known', [
        `- timing: ${timing.name}`,
        ...(timing.verdict === null ? [] : [`- ${timing.verdict}: it was ${timing.was} before`]),
        ...known.map((one) => `- ${text(one)}`),
      ]),
      ...section(
        'In which range',
        ranges.map(({ name, now }) => `- ${name}: ${Count.inDigits(now)}`),
      ),
    ].join('\n'),
} as const
