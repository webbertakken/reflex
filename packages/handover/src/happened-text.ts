import { cameForIn } from './came-for-text.ts'
import { uncapital } from './capital.ts'
import { Count } from './count.ts'
import type { ErrorsOf } from './errors-came.ts'
import { GroupAnswer, type PartOfAnswer } from './group-answer.ts'
import type { HappenedEventPage } from './happened-event-page.ts'
import type { HappenedEverywherePage } from './happened-everywhere-page.ts'
import type { HappenedGroupPage } from './happened-group-page.ts'
import type { HappenedPage } from './happened-page.ts'
import type { HappenedTimingPage } from './happened-timing-page.ts'
import { type Changed, type HappenedHead, type HeldAgainst, type NamedCount } from './happenings.ts'
import { Releases } from './releases.ts'
import type { ShortNews } from './short-news.ts'
import type { Story } from './stories.ts'
import { line, measuredIn, section } from './text-parts.ts'
import type { TimingTold } from './timings.ts'
import { Wording } from './wording.ts'

const { text } = Wording

type Counted = Omit<HeldAgainst, 'partly'> & { readonly name: string }

const aboveOf = ({
  says,
  below,
  until,
}: Pick<HappenedHead, 'says' | 'below' | 'until'>): string[] => [
  `# ${text(says)}`,
  '',
  text(below),
  text(until),
  '',
]

const headOf = (page: Omit<HappenedHead, 'project'>, together: string): string[] => [
  ...aboveOf(page),
  ...section(together, page.times.map(countOf)),
]

const andMore = (more: Wording | null): string[] => (more === null ? [] : [`- ${text(more)}`])

const countOf = ({ name, says }: Counted): string => `- ${name}: ${says}`

const namedOf = (one: NamedCount): string[] => [
  `${countOf(one)}${one.verdict === null ? '' : `, ${one.verdict}`}`,
  ...line('event', one.at ?? undefined),
]

const changedOf = ({
  project,
  verdict,
  at,
  says,
  counts,
  began,
  problems,
  became,
  ask,
}: Changed): string[] => [
  `- ${verdict}: ${text(says)}`,
  ...line('event', at),
  ...line('counted', counts.says),
  `  - ${text(began)}`,
  ...problems.flatMap(({ number, says: its }) =>
    line('began that day', `${project}/${number}, ${text(its)}`),
  ),
  ...line('what became of it', became ?? undefined),
  ...line(
    'to find out why',
    verdict !== 'worse' || ask === null ? undefined : `reflex why ${project}/${ask}`,
  ),
]

const storyOf = (story: Story): string[] => {
  const { project, came, at, says, counts, began, became, ask, problem } = story
  if (problem !== null) return [`- ${project}/${problem}: ${text(says)} ${text(began)}`]
  if (came === 'changed') return changedOf(story)
  return [
    `- ${came}: ${text(says)}`,
    ...line('event', at),
    ...line('counted', counts.says),
    ...(began.length === 0 ? [] : [`  - ${text(began)}`]),
    ...line('what became of it', became ?? undefined),
    ...line('to find out why', ask === null ? undefined : `reflex why ${project}/${ask}`),
  ]
}

const saidOf = (errors: HappenedPage['errors']): readonly string[] =>
  errors === null ? [] : [`- ${text(errors.said)}`]

/** As in `- mona/ferry/3: The timetable is empty. 2 errors on Harbour, repaired by now.` */
const repairedOf = (project: string, { number, now, says, pages }: ErrorsOf): string =>
  `- ${project}/${number}: ${text(says)} ${Count.of(now, 'error')}${pages.length === 0 ? '' : ` on ${pages.join(' and ')}`}, repaired by now.`

/** As in `- GitHub: 72 %`, below the number that it is a part of. */
const partOf = ({ name, path, says, now, verdict }: PartOfAnswer): string =>
  `  - ${name}${path === null ? '' : ` (${path})`}: ${says}${says.endsWith('%') ? `, ${Count.inDigits(now)}` : ''}${verdict === null ? '' : `, ${verdict === 'neither' ? 'changed' : verdict}`}`

/** What a group says to its question, on a line for each of the most frequent things in it. */
const answerOf = (one: GroupAnswer): string[] => [
  [
    `- ${one.name}: ${one.says}${one.of === null ? '' : ` ${one.of}`}.`,
    ...[one.question, one.counts, one.byFew].filter((part) => part !== null),
  ].join(' '),
  ...one.most.map(partOf),
  ...(one.others === 0 ? [] : [`  - and ${Count.of(one.others, 'other')}`]),
]

const answersOf = (answers: readonly GroupAnswer[]): string[] => {
  const quiet = answers.filter(({ isQuiet }) => isQuiet).map(({ name }) => name)
  return [
    ...answers.filter(({ isQuiet }) => !isQuiet).flatMap(answerOf),
    ...(quiet.length === 0 ? [] : [`- Not in these days: ${quiet.join(', ')}.`]),
  ]
}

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
    Releases.areMany(releases)
      ? [`- ${Releases.inShort(releases, span === 1)}`]
      : releases.map(
          ({ ago, says }) => `- ${says}: ${Count.of(ago, span === 1 ? 'hour' : 'day')} ago`,
        ),
  )

/** What happens in a project as an agent reads it: docs/specs/004-interface-design/pages.md. */
export const HappenedText = {
  of: (page: HappenedPage): string => {
    const { lead, wrong, also, timings, errors, fresh, answers, cameFor } = page
    const stories = [...(lead === null ? [] : [lead]), ...wrong, ...also]
    return [
      ...headOf(page, 'In each time'),
      ...section('To begin with it', page.awaits === null ? [] : [page.awaits.words]),
      ...section('What went wrong', [
        ...stories.filter(({ isWrong }) => isWrong).flatMap(storyOf),
        ...saidOf(errors),
        ...(errors?.repaired ?? []).map((one) => repairedOf(page.project, one)),
      ]),
      ...section('What changed', stories.filter(({ isWrong }) => !isWrong).flatMap(storyOf)),
      ...(fresh === null
        ? []
        : section('What is new', [
            `- ${text(fresh.says)}`,
            ...fresh.events.flatMap(namedOf),
            ...andMore(fresh.more),
          ])),
      ...(cameFor === null ? [] : cameForIn(cameFor)),
      ...section('How it is used', answersOf(answers)),
      ...(timings === null
        ? []
        : section('How long it takes three of four', [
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
      ...measuredIn(page.project, page.measured),
    ].join('\n')
  },

  /** The same of all projects. Each event has its whole address, for there is more than one project. */
  everywhere: ({ silent, projects, times, ...page }: HappenedEverywherePage): string =>
    [
      ...aboveOf(page),
      ...silent.flatMap((one) => [text(one), '']),
      ...(times.length < 2
        ? []
        : [`Others: ${times.map(({ span }) => `?days=${span}`).join(', ')}.`, '']),
      ...projects.flatMap(({ project, lead, also, vital, calm, errors, answers }) =>
        section(project, [
          `- ${text(vital.says)}`,
          ...(lead === null && also.length === 0 ? [`- ${text(calm)}`] : []),
          ...[...(lead === null ? [] : [lead]), ...also].flatMap((one) =>
            storyOf({ ...one, at: `${project}/happened/${one.at}` }),
          ),
          ...saidOf(errors),
          ...GroupAnswer.thatCame(answers).map(({ name, says }) => `- ${name}: ${says}`),
        ]),
      ),
    ].join('\n'),

  /** What the page of a project says of it. */
  inShort: (project: string, news: ShortNews | null): readonly string[] =>
    news === null
      ? []
      : section(`What changed ${news.within}`, [
          text(news.says),
          ...news.events.flatMap(({ name, at, verdict, madeOf, now, was, how, since }) => [
            `- ${verdict}: ${name}: ${Count.inDigits(now)}, ${was}, ${uncapital(how)}, ${text(since)}${madeOf === null ? '' : `. ${madeOf}.`}`,
            ...line('event', at ?? undefined),
          ]),
          ...line('more', `reflex show ${project}/happened`),
        ]),

  ofEvent: (page: HappenedEventPage): string => {
    const { project, at, timing, story, shares, swing, ask, beside, who, kinds } = page
    return [
      ...headOf(page, 'In each time'),
      ...section('What is known', [
        `- event: ${at}`,
        ...(story === null
          ? []
          : [
              `- ${story.came === 'changed' ? story.verdict : story.came}${story.when.length === 0 ? '' : `: ${text(story.when)}`}`,
              ...story.problems.map(
                ({ number, says }) => `- began that day: ${project}/${number}, ${text(says)}`,
              ),
            ]),
        ...shares.map(({ group, says }) => `- ${says} of ${group}`),
        ...(timing === null ? [] : [`- a range of: ${timing}`]),
        ...(swing === null ? [] : [`- ${text(swing)}`]),
        ...(ask === null ? [] : [`- why: ${project}/${ask}`]),
      ]),
      ...section(
        'Which kinds',
        (kinds ?? []).flatMap((one) => namedOf(one)),
      ),
      ...section(
        'Who did it',
        who.map(({ name, now, share }) => `- ${name}: ${Count.inDigits(now)}, ${share}`),
      ),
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
            ...holds.flatMap((one) => [...namedOf(one), ...line('of all', one.share ?? undefined)]),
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

  ofTiming: ({
    timing,
    says,
    below,
    until,
    times,
    known,
    ranges,
    shares,
  }: HappenedTimingPage): string =>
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
        'How good they were',
        shares.map(({ rating, says: share }) => `- ${rating}: ${share}`),
      ),
      ...section(
        'In which range',
        ranges.map(({ name, now }) => `- ${name}: ${Count.inDigits(now)}`),
      ),
    ].join('\n'),
} as const
